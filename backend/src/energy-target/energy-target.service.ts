import { Injectable, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EnergyTargetService {
  constructor(private readonly prisma: PrismaService) {}

  // 辅助函数：校验组织数据范围权限
  private checkOrgScope(orgUnitId: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      throw new ForbiddenException('无权操作该组织单元的数据');
    }
  }

  // 1. 设置/更新考核目标
  async upsertTarget(data: {
    orgUnitId: string;
    energyTypeId: string;
    periodType: 'MONTHLY' | 'YEARLY';
    period: string;
    targetValue: number;
    targetTce: number;
    userId: string;
    orgScopeIds?: string[];
  }) {
    this.checkOrgScope(data.orgUnitId, data.orgScopeIds);
    return this.prisma.energyTarget.upsert({
      where: {
        orgUnitId_energyTypeId_periodType_period: {
          orgUnitId: data.orgUnitId,
          energyTypeId: data.energyTypeId,
          periodType: data.periodType,
          period: data.period,
        },
      },
      update: {
        targetValue: data.targetValue,
        targetTce: data.targetTce,
        updatedAt: new Date(),
      },
      create: {
        orgUnitId: data.orgUnitId,
        energyTypeId: data.energyTypeId,
        periodType: data.periodType,
        period: data.period,
        targetValue: data.targetValue,
        targetTce: data.targetTce,
        createdBy: data.userId,
      },
    });
  }

  // 2. 联合查询（实际完成率看板数据）
  async getTargetCompletion(query: {
    orgUnitId: string;
    includeChildren: boolean;
    periodType: 'MONTHLY' | 'YEARLY';
    period: string;
    orgScopeIds?: string[];
  }) {
    if (query.orgScopeIds && query.orgScopeIds.length > 0 && !query.orgScopeIds.includes(query.orgUnitId)) {
      return [];
    }

    let targetOrgIds = [query.orgUnitId];

    if (query.includeChildren) {
      const orgUnits = await this.prisma.orgUnit.findMany({
        where: { isActive: true },
        select: { id: true, parentId: true },
      });

      const getAllChildren = (parentId: string): string[] => {
        const children = orgUnits.filter((u) => u.parentId === parentId);
        let ids = children.map((c) => c.id);
        children.forEach((c) => {
          ids = ids.concat(getAllChildren(c.id));
        });
        return ids;
      };

      let childIds = getAllChildren(query.orgUnitId);
      if (query.orgScopeIds && query.orgScopeIds.length > 0) {
        childIds = childIds.filter((id) => query.orgScopeIds!.includes(id));
      }
      targetOrgIds = targetOrgIds.concat(childIds);
    }

    // 1. 获取目标
    const targets = await this.prisma.energyTarget.findMany({
      where: {
        orgUnitId: { in: targetOrgIds },
        periodType: query.periodType,
        period: query.period,
      },
      include: {
        orgUnit: { select: { id: true, name: true, code: true } },
        energyType: { select: { id: true, name: true, standardUnit: true } },
      },
      orderBy: [
        { orgUnit: { sortOrder: 'asc' } },
        { energyType: { sortOrder: 'asc' } }
      ]
    });

    // 2. 获取实际完成情况 (EnergyStats)
    const stats = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: targetOrgIds },
        periodType: query.periodType,
        period: query.period,
      },
    });

    // 3. 组合数据
    const result = targets.map((t) => {
      const stat = stats.find(
        (s) => s.orgUnitId === t.orgUnitId && s.energyTypeId === t.energyTypeId
      );
      
      const actualValue = stat ? stat.totalValue : 0;
      const actualTce = stat ? stat.totalTce : 0;
      
      return {
        id: t.id,
        orgUnit: t.orgUnit,
        energyType: t.energyType,
        periodType: t.periodType,
        period: t.period,
        targetValue: t.targetValue,
        targetTce: t.targetTce,
        actualValue,
        actualTce,
        completionRate: t.targetValue > 0 ? (actualValue / t.targetValue) * 100 : 0,
      };
    });

    return result;
  }
}
