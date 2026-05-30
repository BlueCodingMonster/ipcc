import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnergyRecordDto } from './dto/create-energy-record.dto';
import { CorrectEnergyRecordDto } from './dto/correct-energy-record.dto';
import { AuditEnergyRecordDto } from './dto/audit-energy-record.dto';
import { PeriodType, RecordStatus, CorrectionAction } from '@prisma/client';
import { AlertService } from '../alert/alert.service';

@Injectable()
export class EnergyRecordService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alertService: AlertService,
  ) {}

  // 辅助函数：校验组织数据范围权限
  private checkOrgScope(orgUnitId: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new ForbiddenException('无权操作该组织单元的数据');
    }
  }

  // 辅助函数：递归获取子级所有组织单元ID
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
    energyTypeId?: string;
    periodType?: PeriodType;
    period?: string;
    status?: RecordStatus;
    includeChildren?: string;
    orgScopeIds?: string[];
  }) {
    const where: any = { isVoid: false };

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

    if (query.energyTypeId) {
      where.energyTypeId = query.energyTypeId;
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

    return this.prisma.energyRecord.findMany({
      where,
      include: {
        measurePoint: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
        orgUnit: {
          select: {
            id: true,
            name: true,
            level: true,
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
      },
      orderBy: {
        period: 'desc',
      },
    });
  }

  async findOne(id: string) {
    const record = await this.prisma.energyRecord.findFirst({
      where: { id, isVoid: false },
      include: {
        measurePoint: true,
        orgUnit: true,
        energyType: true,
        correctionLogs: {
          orderBy: { correctedAt: 'desc' },
        },
      },
    });

    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的能耗记录`);
    }

    return record;
  }

  async create(dto: CreateEnergyRecordDto, userId: string, orgScopeIds?: string[]) {
    // 1. 获取计量点信息及其关联的主数据
    const measurePoint = await this.prisma.measurePoint.findUnique({
      where: { id: dto.measurePointId },
      include: {
        energyType: true,
        inputUnit: true,
      },
    });

    if (!measurePoint) {
      throw new BadRequestException(`未找到ID为 ${dto.measurePointId} 的计量点`);
    }

    this.checkOrgScope(measurePoint.orgUnitId, orgScopeIds);

    if (!measurePoint.isActive) {
      throw new BadRequestException('所选计量点未启用');
    }

    // 2. 校验唯一性约束：同一计量点、周期粒度、具体周期内只能有一条记录
    const existing = await this.prisma.energyRecord.findUnique({
      where: {
        measurePointId_periodType_period: {
          measurePointId: dto.measurePointId,
          periodType: dto.periodType,
          period: dto.period,
        },
      },
    });

    if (existing && !existing.isVoid) {
      throw new BadRequestException(
        `该计量点在周期 (${dto.period}) 内已存在记录，请直接修正现有记录。`,
      );
    }

    // 3. 计算标准值与折标煤量
    // 标准单位值 = 录入值 * 换算系数
    const value = dto.rawValue * measurePoint.inputUnit.toStandardFactor;
    // 折标煤 (tce) = 标准单位值 * 折标煤系数参考值 (kgce/单位) / 1000
    const tceValue = (value * measurePoint.energyType.tceFactorRef) / 1000;

    // 4. 新建记录（如果是覆盖已作废的，可以先删除已作废的，或在此直接upsert）
    if (existing && existing.isVoid) {
      // 若已作废，将其彻底物理删除，便于重新插入
      await this.prisma.energyRecord.delete({ where: { id: existing.id } });
    }

    return this.prisma.energyRecord.create({
      data: {
        measurePointId: dto.measurePointId,
        orgUnitId: measurePoint.orgUnitId,
        energyTypeId: measurePoint.energyTypeId,
        periodType: dto.periodType,
        period: dto.period,
        rawValue: dto.rawValue,
        rawUnit: measurePoint.inputUnit.unitCode,
        value,
        unit: measurePoint.energyType.standardUnit,
        tceValue,
        dataSource: measurePoint.dataSource,
        status: RecordStatus.PENDING, // 默认直接提审
        createdBy: userId,
        remarks: dto.remarks,
      },
    });
  }

  async correct(id: string, dto: CorrectEnergyRecordDto, userId: string, orgScopeIds?: string[]) {
    const record = await this.prisma.energyRecord.findUnique({
      where: { id },
      include: {
        measurePoint: {
          include: {
            energyType: true,
            inputUnit: true,
          },
        },
      },
    });

    if (!record || record.isVoid) {
      throw new NotFoundException(`未找到ID为 ${id} 的能耗记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    // 计算新的标准值和折标煤
    const toStandardFactor = record.measurePoint.inputUnit.toStandardFactor;
    const tceFactorRef = record.measurePoint.energyType.tceFactorRef;
    const newValue = dto.rawValue * toStandardFactor;
    const newTceValue = (newValue * tceFactorRef) / 1000;

    // 保存之前，先看状态，如果之前是已确认状态，之后状态重置为 PENDING，需要更新缓存
    const originalStatus = record.status;

    // 在事务中执行：写入审计日志，更新能耗记录
    const updatedRecord = await this.prisma.$transaction(async (tx) => {
      // 1. 写入修正日志
      await tx.correctionLog.create({
        data: {
          recordId: id,
          action: CorrectionAction.UPDATE,
          originalRawValue: record.rawValue,
          originalValue: record.value,
          newRawValue: dto.rawValue,
          newValue: newValue,
          reason: dto.reason,
          correctedBy: userId,
        },
      });

      // 2. 更新用能记录，重置状态为 PENDING
      return tx.energyRecord.update({
        where: { id },
        data: {
          rawValue: dto.rawValue,
          value: newValue,
          tceValue: newTceValue,
          status: RecordStatus.PENDING,
        },
      });
    });

    // 如果原来是 CONFIRMED，修正之后状态变回 PENDING，需要重算该期 Stats 扣除数值
    if (originalStatus === RecordStatus.CONFIRMED) {
      await this.syncStats(record.orgUnitId, record.energyTypeId, record.periodType, record.period);
    }

    return updatedRecord;
  }

  async audit(id: string, dto: AuditEnergyRecordDto, userId: string, orgScopeIds?: string[]) {
    const record = await this.prisma.energyRecord.findUnique({
      where: { id },
    });

    if (!record || record.isVoid) {
      throw new NotFoundException(`未找到ID为 ${id} 的能耗记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    const updatedRecord = await this.prisma.energyRecord.update({
      where: { id },
      data: {
        status: dto.status,
        confirmedBy: dto.status === RecordStatus.CONFIRMED ? userId : null,
        confirmedAt: dto.status === RecordStatus.CONFIRMED ? new Date() : null,
        remarks: dto.remarks,
      },
    });

    // 如果审核状态发生改变，且关联到 CONFIRMED，重算统计指标
    await this.syncStats(record.orgUnitId, record.energyTypeId, record.periodType, record.period);

    return updatedRecord;
  }

  async voidRecord(id: string, reason: string, userId: string, orgScopeIds?: string[]) {
    const record = await this.prisma.energyRecord.findUnique({
      where: { id },
    });

    if (!record || record.isVoid) {
      throw new NotFoundException(`未找到ID为 ${id} 的能耗记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    const originalStatus = record.status;

    await this.prisma.$transaction(async (tx) => {
      // 写入修正日志为 VOID
      await tx.correctionLog.create({
        data: {
          recordId: id,
          action: CorrectionAction.VOID,
          originalRawValue: record.rawValue,
          originalValue: record.value,
          reason,
          correctedBy: userId,
        },
      });

      // 标记为作废
      await tx.energyRecord.update({
        where: { id },
        data: {
          isVoid: true,
          status: RecordStatus.VOID,
        },
      });
    });

    // 如果原状态是 CONFIRMED，需要重新同步该周期的 Stats
    if (originalStatus === RecordStatus.CONFIRMED) {
      await this.syncStats(record.orgUnitId, record.energyTypeId, record.periodType, record.period);
    }

    return { success: true };
  }

  // 核心函数：同步能耗聚合表缓存数据 (EnergyStats)
  private async syncStats(orgUnitId: string, energyTypeId: string, periodType: PeriodType, period: string) {
    // 1. 查询该周期内所有 CONFIRMED 且非 void 的记录
    const activeRecords = await this.prisma.energyRecord.findMany({
      where: {
        orgUnitId,
        energyTypeId,
        periodType,
        period,
        status: RecordStatus.CONFIRMED,
        isVoid: false,
      },
    });

    const recordCount = activeRecords.length;

    if (recordCount === 0) {
      // 如果没有任何确认的记录了，清除或者将 stats 置零
      await this.prisma.energyStats.deleteMany({
        where: {
          orgUnitId,
          energyTypeId,
          periodType,
          period,
        },
      });
      return;
    }

    const totalValue = activeRecords.reduce((sum, r) => sum + r.value, 0);
    const totalTce = activeRecords.reduce((sum, r) => sum + r.tceValue, 0);

    // 2. 写入或更新 Stats 表
    await this.prisma.energyStats.upsert({
      where: {
        orgUnitId_energyTypeId_periodType_period: {
          orgUnitId,
          energyTypeId,
          periodType,
          period,
        },
      },
      update: {
        totalValue,
        totalTce,
        recordCount,
      },
      create: {
        orgUnitId,
        energyTypeId,
        periodType,
        period,
        totalValue,
        totalTce,
        recordCount,
      },
    });

    // 3. 校验并触发预警规则匹配
    await this.alertService.checkAlerts(orgUnitId, energyTypeId, periodType, period, totalValue);
  }
}
