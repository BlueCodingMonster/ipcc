import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCarbonFactorDto } from './dto/create-carbon-factor.dto';
import { UpdateCarbonFactorDto } from './dto/update-carbon-factor.dto';

@Injectable()
export class CarbonService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllFactors() {
    return this.prisma.carbonFactor.findMany({
      include: { energyType: { select: { id: true, code: true, name: true, standardUnit: true } } },
      orderBy: [{ year: 'desc' }, { energyTypeId: 'asc' }],
    });
  }

  async createFactor(dto: CreateCarbonFactorDto) {
    const energyType = await this.prisma.energyType.findUnique({ where: { id: dto.energyTypeId } });
    if (!energyType) {
      throw new NotFoundException(`能源品类 ${dto.energyTypeId} 不存在`);
    }

    return this.prisma.carbonFactor.create({
      data: dto,
      include: { energyType: { select: { id: true, code: true, name: true, standardUnit: true } } },
    });
  }

  async updateFactor(id: string, dto: UpdateCarbonFactorDto) {
    const factor = await this.prisma.carbonFactor.findUnique({ where: { id } });
    if (!factor) {
      throw new NotFoundException(`排放因子 ${id} 不存在`);
    }

    return this.prisma.carbonFactor.update({
      where: { id },
      data: dto,
      include: { energyType: { select: { id: true, code: true, name: true, standardUnit: true } } },
    });
  }

  async removeFactor(id: string) {
    const factor = await this.prisma.carbonFactor.findUnique({ where: { id } });
    if (!factor) {
      throw new NotFoundException(`排放因子 ${id} 不存在`);
    }

    return this.prisma.carbonFactor.delete({ where: { id } });
  }

  async calculate(
    orgUnitId: string,
    periodType: string,
    period: string,
    includeChildren: boolean = true,
    orgScopeIds?: string[],
  ) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new NotFoundException(`组织单元 ${orgUnitId} 不存在或无权限访问`);
    }

    const orgUnit = await this.prisma.orgUnit.findUnique({ where: { id: orgUnitId } });
    if (!orgUnit) {
      throw new NotFoundException(`组织单元 ${orgUnitId} 不存在`);
    }

    // Build the list of orgUnitIds to query
    let orgUnitIds = [orgUnitId];
    if (includeChildren) {
      const descendants = await this.getDescendantIds(orgUnitId);
      orgUnitIds = [orgUnitId, ...descendants];
    }
    if (orgScopeIds && orgScopeIds.length > 0) {
      orgUnitIds = orgUnitIds.filter((id) => orgScopeIds.includes(id));
    }

    // Extract year from period
    const year = periodType === 'YEARLY' ? period : period.slice(0, 4);

    // Query aggregated energy stats
    const stats = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType: periodType as any,
        period,
      },
    });

    if (stats.length === 0) {
      return { items: [], totalCO2: 0, orgUnit: orgUnit.name, period, periodType };
    }

    // Query related data separately (EnergyStats has no relation fields)
    const energyTypeIds = [...new Set(stats.map((s) => s.energyTypeId))];
    const statOrgUnitIds = [...new Set(stats.map((s) => s.orgUnitId))];

    const [energyTypes, statOrgUnits, factors] = await Promise.all([
      this.prisma.energyType.findMany({
        where: { id: { in: energyTypeIds } },
        select: { id: true, code: true, name: true, standardUnit: true },
      }),
      this.prisma.orgUnit.findMany({
        where: { id: { in: statOrgUnitIds } },
        select: { id: true, name: true },
      }),
      this.prisma.carbonFactor.findMany({
        where: {
          energyTypeId: { in: energyTypeIds },
          year,
          isActive: true,
        },
      }),
    ]);

    const energyTypeMap = new Map(energyTypes.map((e) => [e.id, e]));
    const orgUnitMap = new Map(statOrgUnits.map((o) => [o.id, o]));

    // Build a lookup: key = energyTypeId + region
    const factorMap = new Map<string, (typeof factors)[0]>();
    for (const f of factors) {
      const key = f.region ? `${f.energyTypeId}:${f.region}` : `${f.energyTypeId}:ANY`;
      factorMap.set(key, f);
    }

    // Calculate CO2 for each stat
    const items = stats.map((s) => {
      const regionKey = `${s.energyTypeId}:${orgUnit.region || 'ANY'}`;
      const anyKey = `${s.energyTypeId}:ANY`;
      const factor = factorMap.get(regionKey) || factorMap.get(anyKey);

      const co2 = factor ? s.totalValue * factor.factorValue : 0;
      const tCO2 = co2 / 1000; // Convert kgCO2 to tCO2

      const et = energyTypeMap.get(s.energyTypeId);
      const ou = orgUnitMap.get(s.orgUnitId);

      return {
        orgUnitName: ou?.name ?? s.orgUnitId,
        energyType: et ?? { id: s.energyTypeId, code: '', name: s.energyTypeId, standardUnit: '' },
        totalValue: s.totalValue,
        standardUnit: et?.standardUnit ?? '',
        emissionFactor: factor?.factorValue ?? null,
        factorUnit: factor?.factorUnit ?? null,
        factorSource: factor?.source ?? null,
        co2Kg: co2,
        co2Ton: tCO2,
        hasFactor: !!factor,
      };
    });

    const totalCO2 = items.reduce((sum, i) => sum + i.co2Ton, 0);

    return {
      items,
      totalCO2: Math.round(totalCO2 * 100) / 100,
      orgUnit: orgUnit.name,
      period,
      periodType,
    };
  }

  private async getDescendantIds(orgUnitId: string): Promise<string[]> {
    const allUnits = await this.prisma.orgUnit.findMany({ select: { id: true, parentId: true } });
    const result: string[] = [];

    const collect = (parentId: string) => {
      const children = allUnits.filter((u) => u.parentId === parentId);
      for (const child of children) {
        result.push(child.id);
        collect(child.id);
      }
    };

    collect(orgUnitId);
    return result;
  }
}
