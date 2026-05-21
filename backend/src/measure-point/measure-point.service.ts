import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMeasurePointDto } from './dto/create-measure-point.dto';
import { UpdateMeasurePointDto } from './dto/update-measure-point.dto';

@Injectable()
export class MeasurePointService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: { orgUnitId?: string; energyTypeId?: string; isActive?: string }) {
    const where: any = {};
    if (query.orgUnitId) {
      where.orgUnitId = query.orgUnitId;
    }
    if (query.energyTypeId) {
      where.energyTypeId = query.energyTypeId;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive === 'true';
    }

    return this.prisma.measurePoint.findMany({
      where,
      include: {
        orgUnit: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        energyType: {
          select: {
            id: true,
            name: true,
            code: true,
            standardUnit: true,
          },
        },
        inputUnit: {
          select: {
            id: true,
            unitCode: true,
            unitName: true,
            toStandardFactor: true,
          },
        },
      },
      orderBy: {
        code: 'asc',
      },
    });
  }

  async findOne(id: string) {
    const measurePoint = await this.prisma.measurePoint.findUnique({
      where: { id },
      include: {
        orgUnit: true,
        energyType: true,
        inputUnit: true,
      },
    });

    if (!measurePoint) {
      throw new NotFoundException(`MeasurePoint with ID ${id} not found`);
    }

    return measurePoint;
  }

  async create(dto: CreateMeasurePointDto) {
    // 1. 验证组织机构是否存在
    const orgUnit = await this.prisma.orgUnit.findUnique({ where: { id: dto.orgUnitId } });
    if (!orgUnit) {
      throw new BadRequestException(`OrgUnit with ID ${dto.orgUnitId} does not exist`);
    }

    // 2. 验证能源介质类型是否存在
    const energyType = await this.prisma.energyType.findUnique({ where: { id: dto.energyTypeId } });
    if (!energyType) {
      throw new BadRequestException(`EnergyType with ID ${dto.energyTypeId} does not exist`);
    }

    // 3. 验证录入单位换算配置是否存在，且关联正确的能源介质
    const unitConversion = await this.prisma.unitConversion.findUnique({ where: { id: dto.inputUnitId } });
    if (!unitConversion) {
      throw new BadRequestException(`UnitConversion with ID ${dto.inputUnitId} does not exist`);
    }
    if (unitConversion.energyTypeId !== dto.energyTypeId) {
      throw new BadRequestException(`UnitConversion does not belong to the selected EnergyType`);
    }

    // 4. 校验唯一约束：同一组织单元下计量点 code 唯一
    const existing = await this.prisma.measurePoint.findUnique({
      where: {
        orgUnitId_code: {
          orgUnitId: dto.orgUnitId,
          code: dto.code,
        },
      },
    });
    if (existing) {
      throw new BadRequestException(`MeasurePoint code "${dto.code}" already exists in this OrgUnit`);
    }

    // 5. 组装数据并创建
    return this.prisma.measurePoint.create({
      data: {
        ...dto,
        installDate: dto.installDate ? new Date(dto.installDate) : null,
      },
    });
  }

  async update(id: string, dto: UpdateMeasurePointDto) {
    const measurePoint = await this.prisma.measurePoint.findUnique({ where: { id } });
    if (!measurePoint) {
      throw new NotFoundException(`MeasurePoint with ID ${id} not found`);
    }

    const orgUnitId = dto.orgUnitId || measurePoint.orgUnitId;
    const energyTypeId = dto.energyTypeId || measurePoint.energyTypeId;
    const inputUnitId = dto.inputUnitId || measurePoint.inputUnitId;
    const code = dto.code || measurePoint.code;

    // 如果修改了组织，校验组织是否存在
    if (dto.orgUnitId) {
      const org = await this.prisma.orgUnit.findUnique({ where: { id: dto.orgUnitId } });
      if (!org) {
        throw new BadRequestException(`OrgUnit with ID ${dto.orgUnitId} does not exist`);
      }
    }

    // 如果修改了能源介质，校验是否存在
    if (dto.energyTypeId) {
      const energy = await this.prisma.energyType.findUnique({ where: { id: dto.energyTypeId } });
      if (!energy) {
        throw new BadRequestException(`EnergyType with ID ${dto.energyTypeId} does not exist`);
      }
    }

    // 如果修改了输入单位，校验其是否匹配能源介质
    if (dto.inputUnitId || dto.energyTypeId) {
      const conversion = await this.prisma.unitConversion.findUnique({ where: { id: inputUnitId } });
      if (!conversion) {
        throw new BadRequestException(`UnitConversion with ID ${inputUnitId} does not exist`);
      }
      if (conversion.energyTypeId !== energyTypeId) {
        throw new BadRequestException(`UnitConversion does not match the selected EnergyType`);
      }
    }

    // 如果修改了组织或编码，校验唯一约束
    if (dto.code || dto.orgUnitId) {
      const existing = await this.prisma.measurePoint.findUnique({
        where: {
          orgUnitId_code: {
            orgUnitId,
            code,
          },
        },
      });
      if (existing && existing.id !== id) {
        throw new BadRequestException(`MeasurePoint code "${code}" already exists in this OrgUnit`);
      }
    }

    return this.prisma.measurePoint.update({
      where: { id },
      data: {
        ...dto,
        installDate: dto.installDate ? new Date(dto.installDate) : undefined,
      },
    });
  }

  async remove(id: string) {
    const measurePoint = await this.prisma.measurePoint.findUnique({ where: { id } });
    if (!measurePoint) {
      throw new NotFoundException(`MeasurePoint with ID ${id} not found`);
    }

    // 校验关联数据：是否有关联的用能数据记录
    const recordsCount = await this.prisma.energyRecord.count({
      where: { measurePointId: id },
    });
    if (recordsCount > 0) {
      throw new BadRequestException('Cannot delete MeasurePoint because it is associated with energy records');
    }

    // 校验关联数据：是否有关联的预警记录
    const alertsCount = await this.prisma.alertRecord.count({
      where: { measurePointId: id },
    });
    if (alertsCount > 0) {
      throw new BadRequestException('Cannot delete MeasurePoint because it is associated with alert records');
    }

    return this.prisma.measurePoint.delete({ where: { id } });
  }
}
