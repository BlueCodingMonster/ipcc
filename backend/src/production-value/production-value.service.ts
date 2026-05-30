import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductionValueDto } from './dto/create-production-value.dto';
import { UpdateProductionValueDto } from './dto/update-production-value.dto';
import { AuditProductionValueDto } from './dto/audit-production-value.dto';
import { PeriodType, RecordStatus } from '@prisma/client';

@Injectable()
export class ProductionValueService {
  constructor(private readonly prisma: PrismaService) {}

  // 辅助函数：校验组织数据范围权限
  private checkOrgScope(orgUnitId: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new ForbiddenException('无权操作该组织单元的数据');
    }
  }

  // 辅助函数：递归获取所有子级组织单元ID
  private async getDescendantOrgUnitIds(orgUnitId: string): Promise<string[]> {
    const allUnits = await this.prisma.orgUnit.findMany({
      select: { id: true, parentId: true },
    });

    const getChildren = (id: string): string[] => {
      const children = allUnits.filter((u) => u.parentId === id);
      return [id, ...children.flatMap((c) => getChildren(c.id))];
    };

    return getChildren(orgUnitId);
  }

  async findAll(query: {
    orgUnitId?: string;
    periodType?: PeriodType;
    period?: string;
    status?: RecordStatus;
    includeChildren?: string;
    orgScopeIds?: string[];
  }) {
    const where: any = {};

    if (query.orgScopeIds && query.orgScopeIds.length > 0) {
      if (query.orgUnitId) {
        if (!query.orgScopeIds.includes(query.orgUnitId)) {
          return [];
        }
        if (query.includeChildren === 'true') {
          const descendantIds = await this.getDescendantOrgUnitIds(query.orgUnitId);
          where.orgUnitId = { in: descendantIds.filter((id) => query.orgScopeIds!.includes(id)) };
        } else {
          where.orgUnitId = query.orgUnitId;
        }
      } else {
        where.orgUnitId = { in: query.orgScopeIds };
      }
    } else if (query.orgUnitId) {
      if (query.includeChildren === 'true') {
        const orgUnitIds = await this.getDescendantOrgUnitIds(query.orgUnitId);
        where.orgUnitId = { in: orgUnitIds };
      } else {
        where.orgUnitId = query.orgUnitId;
      }
    }

    if (query.periodType) {
      where.periodType = query.periodType;
    }

    if (query.period) {
      where.period = query.period;
    }

    if (query.status) {
      where.status = query.status;
    }

    return this.prisma.productionValue.findMany({
      where,
      include: {
        orgUnit: {
          select: {
            id: true,
            name: true,
            level: true,
          },
        },
      },
      orderBy: {
        period: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
      include: {
        orgUnit: true,
      },
    });

    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的产值记录`);
    }

    return record;
  }

  async create(dto: CreateProductionValueDto, userId: string, orgScopeIds?: string[]) {
    this.checkOrgScope(dto.orgUnitId, orgScopeIds);
    // 校验周期类型只能是 MONTHLY 或 YEARLY
    if (dto.periodType !== PeriodType.MONTHLY && dto.periodType !== PeriodType.YEARLY) {
      throw new BadRequestException('产值记录的周期类型必须为月度或年度');
    }

    // 校验唯一性
    const existing = await this.prisma.productionValue.findUnique({
      where: {
        orgUnitId_periodType_period: {
          orgUnitId: dto.orgUnitId,
          periodType: dto.periodType,
          period: dto.period,
        },
      },
    });

    if (existing) {
      throw new BadRequestException(
        `在周期 (${dto.period}) 内已存在产值记录，请直接更新现有记录。`,
      );
    }

    return this.prisma.productionValue.create({
      data: {
        orgUnitId: dto.orgUnitId,
        periodType: dto.periodType,
        period: dto.period,
        value: dto.value,
        productType: dto.productType,
        remarks: dto.remarks,
        status: RecordStatus.PENDING, // 默认直接提交审核
        createdBy: userId,
      },
    });
  }

  async update(id: string, dto: UpdateProductionValueDto, orgScopeIds?: string[]) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的产值记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    // 修改产值数据时，重置状态为 PENDING 重新提审
    return this.prisma.productionValue.update({
      where: { id },
      data: {
        ...dto,
        status: RecordStatus.PENDING,
      },
    });
  }

  async audit(id: string, dto: AuditProductionValueDto, orgScopeIds?: string[]) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的产值记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    return this.prisma.productionValue.update({
      where: { id },
      data: {
        status: dto.status,
        remarks: dto.remarks ? dto.remarks : record.remarks,
      },
    });
  }

  async remove(id: string, orgScopeIds?: string[]) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的产值记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    await this.prisma.productionValue.delete({
      where: { id },
    });

    return { success: true };
  }
}
