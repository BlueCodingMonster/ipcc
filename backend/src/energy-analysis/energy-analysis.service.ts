import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PeriodType, RecordStatus } from '@prisma/client';

// 辅助日期函数
function getLastYearPeriod(period: string, periodType: PeriodType): string {
  if (periodType === PeriodType.YEARLY) {
    return (parseInt(period) - 1).toString();
  }
  if (periodType === PeriodType.MONTHLY) {
    const [year, month] = period.split('-');
    return `${parseInt(year) - 1}-${month}`;
  }
  if (periodType === PeriodType.DAILY) {
    const d = new Date(period);
    d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().split('T')[0];
  }
  return period;
}

function getPrevPeriod(period: string, periodType: PeriodType): string {
  if (periodType === PeriodType.YEARLY) {
    return (parseInt(period) - 1).toString();
  }
  if (periodType === PeriodType.MONTHLY) {
    const [year, month] = period.split('-').map(Number);
    const d = new Date(year, month - 2, 1);
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    return `${y}-${m}`;
  }
  if (periodType === PeriodType.DAILY) {
    const d = new Date(period);
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }
  return period;
}

function getPeriodsInYear(period: string, periodType: PeriodType): string[] {
  if (periodType === PeriodType.MONTHLY) {
    const [year, month] = period.split('-');
    const currentMonthNum = parseInt(month);
    const periods: string[] = [];
    for (let i = 1; i <= currentMonthNum; i++) {
      periods.push(`${year}-${i.toString().padStart(2, '0')}`);
    }
    return periods;
  }
  if (periodType === PeriodType.DAILY) {
    const [year] = period.split('-');
    const start = new Date(`${year}-01-01`);
    const end = new Date(period);
    const periods: string[] = [];
    while (start <= end) {
      periods.push(start.toISOString().split('T')[0]);
      start.setDate(start.getDate() + 1);
    }
    return periods;
  }
  return [period];
}

@Injectable()
export class EnergyAnalysisService {
  constructor(private readonly prisma: PrismaService) {}

  // 递归获取所有子级组织单元ID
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

  private applyOrgScope(descendantIds: string[], orgScopeIds?: string[]): string[] {
    if (orgScopeIds && orgScopeIds.length > 0) {
      return descendantIds.filter((id) => orgScopeIds.includes(id));
    }
    return descendantIds;
  }

  // 1. 获取核心汇总指标
  async getOverviewMetrics(orgUnitId: string, periodType: PeriodType, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return {
        totalTce: 0, yearTce: 0, intensity: null, yoyTceChange: null,
        momTceChange: null, completeness: 0, totalProductionValue: 0,
      };
    }
    const orgUnitIds = this.applyOrgScope(await this.getDescendantOrgUnitIds(orgUnitId), orgScopeIds);

    // a. 本期总能耗 (tce)
    const statsCurrent = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period,
      },
    });
    const totalTce = statsCurrent.reduce((sum, s) => sum + s.totalTce, 0);

    // b. 本年累计能耗 (tce)
    const ytdPeriods = getPeriodsInYear(period, periodType);
    const statsYtd = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period: { in: ytdPeriods },
      },
    });
    const yearTce = statsYtd.reduce((sum, s) => sum + s.totalTce, 0);

    // c. 同比 (去年同期能耗)
    const lastYearPeriod = getLastYearPeriod(period, periodType);
    const statsYoY = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period: lastYearPeriod,
      },
    });
    const lastYearTce = statsYoY.reduce((sum, s) => sum + s.totalTce, 0);
    const yoyTceChange = lastYearTce > 0 ? ((totalTce - lastYearTce) / lastYearTce) * 100 : null;

    // d. 环比 (上期能耗)
    const prevPeriod = getPrevPeriod(period, periodType);
    const statsMoM = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period: prevPeriod,
      },
    });
    const prevTce = statsMoM.reduce((sum, s) => sum + s.totalTce, 0);
    const momTceChange = prevTce > 0 ? ((totalTce - prevTce) / prevTce) * 100 : null;

    // e. 万元产值能耗 (tce / 万元)
    // 产值仅 CONFIRMED 状态参与计算
    const pValues = await this.prisma.productionValue.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period,
        status: RecordStatus.CONFIRMED,
      },
    });
    const totalProductionValue = pValues.reduce((sum, p) => sum + p.value, 0);
    const intensity = totalProductionValue > 0 ? totalTce / totalProductionValue : null;

    // f. 上报率 (数据完整性)
    const activeMeasurePoints = await this.prisma.measurePoint.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        isActive: true,
      },
      select: { id: true },
    });
    const totalPoints = activeMeasurePoints.length;

    let completeness = 100;
    if (totalPoints > 0) {
      const activePointIds = activeMeasurePoints.map((p) => p.id);
      const reportedRecords = await this.prisma.energyRecord.findMany({
        where: {
          measurePointId: { in: activePointIds },
          periodType,
          period,
          status: RecordStatus.CONFIRMED,
          isVoid: false,
        },
        select: { measurePointId: true },
      });
      const uniqueReportedPoints = new Set(reportedRecords.map((r) => r.measurePointId));
      completeness = (uniqueReportedPoints.size / totalPoints) * 100;
    }

    return {
      totalTce,
      yearTce,
      intensity,
      yoyTceChange,
      momTceChange,
      completeness,
      totalProductionValue,
    };
  }

  // 2. 获取能耗分组趋势数据 (12个月 / 30天 / 5年)
  async getTrendData(orgUnitId: string, periodType: PeriodType, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return [];
    }
    const orgUnitIds = this.applyOrgScope(await this.getDescendantOrgUnitIds(orgUnitId), orgScopeIds);
    const periods: string[] = [];

    if (periodType === PeriodType.MONTHLY) {
      // 过去 12 个月
      const [yearStr, monthStr] = period.split('-');
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      for (let i = 11; i >= 0; i--) {
        const d = new Date(year, month - 1 - i, 1);
        const y = d.getFullYear();
        const m = (d.getMonth() + 1).toString().padStart(2, '0');
        periods.push(`${y}-${m}`);
      }
    } else if (periodType === PeriodType.YEARLY) {
      // 过去 5 年
      const year = parseInt(period);
      for (let i = 4; i >= 0; i--) {
        periods.push((year - i).toString());
      }
    } else if (periodType === PeriodType.DAILY) {
      // 过去 30 天
      const end = new Date(period);
      for (let i = 29; i >= 0; i--) {
        const d = new Date(end);
        d.setDate(end.getDate() - i);
        periods.push(d.toISOString().split('T')[0]);
      }
    }

    const stats = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period: { in: periods },
      },
    });

    const energyTypes = await this.prisma.energyType.findMany({
      where: { isActive: true },
    });

    // 按 period 和 energyType 累加
    const result: any[] = [];
    for (const p of periods) {
      for (const et of energyTypes) {
        const matchingStats = stats.filter(
          (s) => s.period === p && s.energyTypeId === et.id,
        );
        const totalTce = matchingStats.reduce((sum, s) => sum + s.totalTce, 0);
        const totalValue = matchingStats.reduce((sum, s) => sum + s.totalValue, 0);
        result.push({
          period: p,
          energyTypeId: et.id,
          energyTypeName: et.name,
          totalTce,
          totalValue,
          unit: et.standardUnit,
        });
      }
    }

    return result;
  }

  // 3. 获取能源品类结构占比 (当前期 vs 去年同期)
  async getStructureData(orgUnitId: string, periodType: PeriodType, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return [];
    }
    const orgUnitIds = this.applyOrgScope(await this.getDescendantOrgUnitIds(orgUnitId), orgScopeIds);
    const lastYearPeriod = getLastYearPeriod(period, periodType);

    const stats = await this.prisma.energyStats.findMany({
      where: {
        orgUnitId: { in: orgUnitIds },
        periodType,
        period: { in: [period, lastYearPeriod] },
      },
    });

    const energyTypes = await this.prisma.energyType.findMany({
      where: { isActive: true },
    });

    return energyTypes.map((et) => {
      const currentStats = stats.filter(
        (s) => s.period === period && s.energyTypeId === et.id,
      );
      const lastYearStats = stats.filter(
        (s) => s.period === lastYearPeriod && s.energyTypeId === et.id,
      );

      const currentTce = currentStats.reduce((sum, s) => sum + s.totalTce, 0);
      const lastYearTce = lastYearStats.reduce((sum, s) => sum + s.totalTce, 0);
      const currentValue = currentStats.reduce((sum, s) => sum + s.totalValue, 0);
      const lastYearValue = lastYearStats.reduce((sum, s) => sum + s.totalValue, 0);

      return {
        energyTypeId: et.id,
        energyTypeName: et.name,
        currentTce,
        lastYearTce,
        currentValue,
        lastYearValue,
        unit: et.standardUnit,
      };
    });
  }

  // 4. 获取下级组织用能排名
  async getRankingData(orgUnitId: string, periodType: PeriodType, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return [];
    }
    const childUnits = await this.prisma.orgUnit.findMany({
      where: { parentId: orgUnitId, isActive: true },
      select: { id: true, name: true },
    });

    const scopedChildren = orgScopeIds && orgScopeIds.length > 0
      ? childUnits.filter((c) => orgScopeIds.includes(c.id))
      : childUnits;

    const ranking: any[] = [];
    for (const child of scopedChildren) {
      const descendants = this.applyOrgScope(await this.getDescendantOrgUnitIds(child.id), orgScopeIds);
      const [stats, pValues] = await Promise.all([
        this.prisma.energyStats.findMany({
          where: {
            orgUnitId: { in: descendants },
            periodType,
            period,
          },
        }),
        this.prisma.productionValue.findMany({
          where: {
            orgUnitId: { in: descendants },
            periodType,
            period,
            status: RecordStatus.CONFIRMED,
          },
        }),
      ]);
      const totalTce = stats.reduce((sum, s) => sum + s.totalTce, 0);
      const totalProductionValue = pValues.reduce((sum, p) => sum + p.value, 0);
      ranking.push({
        orgUnitId: child.id,
        orgUnitName: child.name,
        totalTce,
        totalProductionValue,
      });
    }

    // 按能耗大小降序排列
    return ranking.sort((a, b) => b.totalTce - a.totalTce);
  }
}
