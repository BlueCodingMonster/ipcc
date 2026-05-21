import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductionValueDto } from './dto/create-production-value.dto';
import { UpdateProductionValueDto } from './dto/update-production-value.dto';
import { AuditProductionValueDto } from './dto/audit-production-value.dto';
import { PeriodType, RecordStatus } from '@prisma/client';

@Injectable()
export class ProductionValueService {
  constructor(private readonly prisma: PrismaService) {}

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
  }) {
    const where: any = {};

    if (query.orgUnitId) {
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
      throw new NotFoundException(`ProductionValue with ID ${id} not found`);
    }

    return record;
  }

  async create(dto: CreateProductionValueDto, userId: string) {
    // 校验周期类型只能是 MONTHLY 或 YEARLY
    if (dto.periodType !== PeriodType.MONTHLY && dto.periodType !== PeriodType.YEARLY) {
      throw new BadRequestException('Production value periodType must be MONTHLY or YEARLY');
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
        `Production value record for period (${dto.period}) already exists. Please update the existing record.`,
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

  async update(id: string, dto: UpdateProductionValueDto) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`ProductionValue with ID ${id} not found`);
    }

    // 修改产值数据时，重置状态为 PENDING 重新提审
    return this.prisma.productionValue.update({
      where: { id },
      data: {
        ...dto,
        status: RecordStatus.PENDING,
      },
    });
  }

  async audit(id: string, dto: AuditProductionValueDto) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`ProductionValue with ID ${id} not found`);
    }

    return this.prisma.productionValue.update({
      where: { id },
      data: {
        status: dto.status,
        remarks: dto.remarks ? dto.remarks : record.remarks,
      },
    });
  }

  async remove(id: string) {
    const record = await this.prisma.productionValue.findUnique({
      where: { id },
    });

    if (!record) {
      throw new NotFoundException(`ProductionValue with ID ${id} not found`);
    }

    await this.prisma.productionValue.delete({
      where: { id },
    });

    return { success: true };
  }
}
