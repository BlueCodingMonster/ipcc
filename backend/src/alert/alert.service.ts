import { BadRequestException, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';
import { HandleAlertRecordDto } from './dto/handle-alert-record.dto';
import { AlertLevel, AlertStatus, PeriodType } from '@prisma/client';

@Injectable()
export class AlertService {
  constructor(private readonly prisma: PrismaService) {}

  // 辅助函数：校验组织数据范围权限
  private checkOrgScope(orgUnitId: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new ForbiddenException('无权操作该组织单元的数据');
    }
  }

  // 递归获取子组织单元 ID 列表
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

  // === 预警规则 (AlertRule) 业务逻辑 ===

  async upsertRule(dto: CreateAlertRuleDto, userId: string, orgScopeIds?: string[]) {
    this.checkOrgScope(dto.orgUnitId, orgScopeIds);
    const thresholdIncrease = dto.thresholdIncrease !== undefined ? dto.thresholdIncrease : 3.0;
    const thresholdDecrease = dto.thresholdDecrease !== undefined ? dto.thresholdDecrease : 0.2;
    const isActive = dto.isActive !== undefined ? dto.isActive : true;

    // 检查联合唯一约束，采用 upsert
    return this.prisma.alertRule.upsert({
      where: {
        orgUnitId_energyTypeId: {
          orgUnitId: dto.orgUnitId,
          energyTypeId: dto.energyTypeId,
        },
      },
      update: {
        thresholdIncrease,
        thresholdDecrease,
        isActive,
      },
      create: {
        orgUnitId: dto.orgUnitId,
        energyTypeId: dto.energyTypeId,
        thresholdIncrease,
        thresholdDecrease,
        isActive,
        createdBy: userId,
      },
    });
  }

  async updateRule(id: string, dto: UpdateAlertRuleDto, orgScopeIds?: string[]) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!rule) {
      throw new NotFoundException(`未找到ID为 ${id} 的预警规则`);
    }

    this.checkOrgScope(rule.orgUnitId, orgScopeIds);

    return this.prisma.alertRule.update({
      where: { id },
      data: dto,
    });
  }

  async findAllRules(query: { orgUnitId?: string; orgScopeIds?: string[] }) {
    const where: any = {};

    if (query.orgScopeIds && query.orgScopeIds.length > 0) {
      if (query.orgUnitId) {
        if (!query.orgScopeIds.includes(query.orgUnitId)) {
          return [];
        }
        where.orgUnitId = query.orgUnitId;
      } else {
        where.orgUnitId = { in: query.orgScopeIds };
      }
    } else if (query.orgUnitId) {
      where.orgUnitId = query.orgUnitId;
    }

    return this.prisma.alertRule.findMany({
      where,
      include: {
        orgUnit: { select: { id: true, name: true } },
        energyType: { select: { id: true, name: true, code: true, standardUnit: true } },
      },
    });
  }

  async removeRule(id: string, orgScopeIds?: string[]) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!rule) {
      throw new NotFoundException(`未找到ID为 ${id} 的预警规则`);
    }

    this.checkOrgScope(rule.orgUnitId, orgScopeIds);

    // 先删除级联的告警记录或解除关联，Prisma 模型中 alertRecords 关联了 alertRules
    // 我们先删除关联的 alertRecords，或者让数据库做级联
    await this.prisma.alertRecord.deleteMany({
      where: { ruleId: id },
    });

    await this.prisma.alertRule.delete({
      where: { id },
    });

    return { success: true };
  }

  // === 预警消息 (AlertRecord) 业务逻辑 ===

  async findAllRecords(query: {
    orgUnitId?: string;
    status?: AlertStatus;
    level?: AlertLevel;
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

    if (query.status) {
      where.status = query.status;
    }

    if (query.level) {
      where.level = query.level;
    }

    return this.prisma.alertRecord.findMany({
      where,
      include: {
        orgUnit: { select: { id: true, name: true } },
        measurePoint: { select: { id: true, name: true } },
        rule: {
          include: {
            energyType: { select: { id: true, name: true, standardUnit: true } },
          },
        },
      },
      orderBy: {
        triggeredAt: 'desc',
      },
    });
  }

  async handleRecord(id: string, dto: HandleAlertRecordDto, userId: string, orgScopeIds?: string[]) {
    const record = await this.prisma.alertRecord.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException(`未找到ID为 ${id} 的预警记录`);
    }

    this.checkOrgScope(record.orgUnitId, orgScopeIds);

    return this.prisma.alertRecord.update({
      where: { id },
      data: {
        status: dto.status,
        handleNote: dto.handleNote,
        handledBy: userId,
        handledAt: new Date(),
      },
    });
  }

  // === 核心预警匹配算法触发逻辑 ===

  async checkAlerts(
    orgUnitId: string,
    energyTypeId: string,
    periodType: PeriodType,
    period: string,
    currentValue: number,
  ) {
    // 1. 查询是否存在对应且启用的预警规则
    const rule = await this.prisma.alertRule.findUnique({
      where: {
        orgUnitId_energyTypeId: {
          orgUnitId,
          energyTypeId,
        },
      },
    });

    if (!rule || !rule.isActive) {
      return; // 没有配置规则或规则未启用，直接忽略
    }

    // 2. 获取同等粒度的历史数据平均值（取当前周期之前的所有周期）
    const historyStats = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId,
        energyTypeId,
        periodType,
        period: {
          lt: period, // 严格小于当前期间
        },
      },
      select: {
        totalValue: true,
      },
    });

    if (historyStats.length === 0) {
      return; // 缺少历史比对数据，跳过告警匹配
    }

    const sum = historyStats.reduce((acc, stat) => acc + stat.totalValue, 0);
    const average = sum / historyStats.length;

    if (average <= 0) {
      return; // 历史均值异常，不比对
    }

    let level: AlertLevel | null = null;
    let description = '';

    // 3. 突增校验 (CRITICAL)
    if (rule.thresholdIncrease > 0 && currentValue > average * rule.thresholdIncrease) {
      level = AlertLevel.CRITICAL;
      description = `[周期: ${period}] 能耗发生异常突增：当前能耗为 ${currentValue.toFixed(2)}，历史均值 ${average.toFixed(2)}，已超 ${rule.thresholdIncrease} 倍设定阈值。`;
    }
    // 4. 突降校验 (WARNING)
    else if (rule.thresholdDecrease > 0 && currentValue < average * rule.thresholdDecrease) {
      level = AlertLevel.WARNING;
      description = `[周期: ${period}] 能耗发生异常突降：当前能耗为 ${currentValue.toFixed(2)}，历史均值 ${average.toFixed(2)}，已低于 ${rule.thresholdDecrease} 比例阈值。`;
    }

    if (!level) {
      return; // 没有触发阈值
    }

    // 5. 校验去重
    const periodIdentifier = `[周期: ${period}]`;
    const existingRecord = await this.prisma.alertRecord.findFirst({
      where: {
        ruleId: rule.id,
        orgUnitId,
        description: {
          contains: periodIdentifier,
        },
      },
    });

    if (existingRecord) {
      // 若已存在，则更新值与描述，并将关闭的告警重新打开（如果持续异常的话）
      await this.prisma.alertRecord.update({
        where: { id: existingRecord.id },
        data: {
          level,
          description,
          status: existingRecord.status === 'CLOSED' ? 'OPEN' : existingRecord.status,
        },
      });
    } else {
      // 否则创建新的预警记录
      await this.prisma.alertRecord.create({
        data: {
          ruleId: rule.id,
          orgUnitId,
          level,
          description,
          status: AlertStatus.OPEN,
        },
      });
    }
  }
}
