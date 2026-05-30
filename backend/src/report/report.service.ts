import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PeriodType, RecordStatus } from '@prisma/client';
import * as ExcelJS from 'exceljs';

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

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

  // Load reference maps for joining
  private async loadRefs() {
    const [orgUnits, energyTypes] = await Promise.all([
      this.prisma.orgUnit.findMany({ select: { id: true, name: true } }),
      this.prisma.energyType.findMany({ where: { isActive: true } }),
    ]);
    const orgNameMap = new Map(orgUnits.map((o) => [o.id, o.name]));
    const etMap = new Map(energyTypes.map((e) => [e.id, e]));
    return { orgNameMap, etMap };
  }

  private applyOrgScope(descendantIds: string[], orgScopeIds?: string[]): string[] {
    if (orgScopeIds && orgScopeIds.length > 0) {
      return descendantIds.filter((id) => orgScopeIds.includes(id));
    }
    return descendantIds;
  }

  // 月度能耗报表
  async getMonthlyReport(orgUnitId: string, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return { period, totalTce: 0, totalProductionValue: 0, intensity: null, byType: [], byOrg: [] };
    }
    const orgUnitIds = this.applyOrgScope(await this.getDescendantOrgUnitIds(orgUnitId), orgScopeIds);
    const { orgNameMap, etMap } = await this.loadRefs();

    const [year, month] = period.split('-');
    const lastYearPeriod = `${parseInt(year) - 1}-${month}`;

    const [currentStats, lastYearStats, productionValues, targets] = await Promise.all([
      this.prisma.energyStats.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.MONTHLY, period },
      }),
      this.prisma.energyStats.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.MONTHLY, period: lastYearPeriod },
      }),
      this.prisma.productionValue.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.MONTHLY, period, status: RecordStatus.CONFIRMED },
      }),
      this.prisma.energyTarget.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.MONTHLY, period },
      }),
    ]);

    const totalProductionValue = productionValues.reduce((sum, p) => sum + p.value, 0);
    const totalTce = currentStats.reduce((sum, s) => sum + s.totalTce, 0);
    const intensity = totalProductionValue > 0 ? totalTce / totalProductionValue : null;

    // 按能源品类汇总 (join via etMap)
    const byType: Record<string, any> = {};
    for (const s of currentStats) {
      const et = etMap.get(s.energyTypeId);
      const code = et?.code || s.energyTypeId;
      if (!byType[code]) byType[code] = { energyTypeName: et?.name || code, currentTce: 0, lastYearTce: 0, unit: et?.standardUnit || '' };
      byType[code].currentTce += s.totalTce;
    }
    for (const s of lastYearStats) {
      const et = etMap.get(s.energyTypeId);
      const code = et?.code || s.energyTypeId;
      if (byType[code]) byType[code].lastYearTce += s.totalTce;
    }

    // 按组织汇总
    const byOrg: Record<string, any> = {};
    for (const s of currentStats) {
      const orgName = orgNameMap.get(s.orgUnitId) || s.orgUnitId;
      if (!byOrg[orgName]) byOrg[orgName] = { tce: 0, productionValue: 0, targetTce: 0 };
      byOrg[orgName].tce += s.totalTce;
    }
    for (const p of productionValues) {
      const orgName = orgNameMap.get(p.orgUnitId) || p.orgUnitId;
      if (byOrg[orgName]) byOrg[orgName].productionValue += p.value;
    }
    for (const t of targets) {
      const orgName = orgNameMap.get(t.orgUnitId) || t.orgUnitId;
      if (byOrg[orgName]) byOrg[orgName].targetTce += t.targetTce;
    }

    return {
      period,
      totalTce,
      totalProductionValue,
      intensity,
      byType: Object.entries(byType).map(([code, v]) => ({
        energyTypeCode: code,
        ...v,
        yoyChange: v.lastYearTce > 0 ? ((v.currentTce - v.lastYearTce) / v.lastYearTce) * 100 : null,
      })),
      byOrg: Object.entries(byOrg).map(([name, v]) => ({
        orgName: name,
        ...(v as any),
        intensity: (v as any).productionValue > 0 ? (v as any).tce / (v as any).productionValue : null,
        targetCompletion: (v as any).targetTce > 0 ? ((v as any).tce / (v as any).targetTce) * 100 : null,
      })),
    };
  }

  // 年度能耗报表
  async getAnnualReport(orgUnitId: string, period: string, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return { period, totalTce: 0, lastYearTce: 0, yoyChange: null, totalProductionValue: 0, intensity: null, monthlyTrend: [], byType: [] };
    }
    const orgUnitIds = this.applyOrgScope(await this.getDescendantOrgUnitIds(orgUnitId), orgScopeIds);
    const { etMap } = await this.loadRefs();
    const lastYearPeriod = (parseInt(period) - 1).toString();

    const months: string[] = [];
    for (let i = 1; i <= 12; i++) {
      months.push(`${period}-${i.toString().padStart(2, '0')}`);
    }

    const [currentStats, lastYearStats, productionValues, monthlyStats] = await Promise.all([
      this.prisma.energyStats.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.YEARLY, period },
      }),
      this.prisma.energyStats.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.YEARLY, period: lastYearPeriod },
      }),
      this.prisma.productionValue.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.YEARLY, period, status: RecordStatus.CONFIRMED },
      }),
      this.prisma.energyStats.findMany({
        where: { orgUnitId: { in: orgUnitIds }, periodType: PeriodType.MONTHLY, period: { in: months } },
      }),
    ]);

    const totalProductionValue = productionValues.reduce((sum, p) => sum + p.value, 0);
    const totalTce = currentStats.reduce((sum, s) => sum + s.totalTce, 0);
    const lastYearTce = lastYearStats.reduce((sum, s) => sum + s.totalTce, 0);
    const intensity = totalProductionValue > 0 ? totalTce / totalProductionValue : null;

    const monthlyTrend = months.map((m) => {
      const monthStats = monthlyStats.filter((s) => s.period === m);
      return { period: m, tce: monthStats.reduce((sum, s) => sum + s.totalTce, 0) };
    });

    const byType: Record<string, any> = {};
    for (const s of currentStats) {
      const et = etMap.get(s.energyTypeId);
      const code = et?.code || s.energyTypeId;
      if (!byType[code]) byType[code] = { energyTypeName: et?.name || code, tce: 0, unit: et?.standardUnit || '' };
      byType[code].tce += s.totalTce;
    }

    return {
      period,
      totalTce,
      lastYearTce,
      yoyChange: lastYearTce > 0 ? ((totalTce - lastYearTce) / lastYearTce) * 100 : null,
      totalProductionValue,
      intensity,
      monthlyTrend,
      byType: Object.entries(byType).map(([code, v]) => ({ energyTypeCode: code, ...v })),
    };
  }

  // 能效对标
  async getBenchmark(orgUnitId: string, period: string, periodType: PeriodType, orgScopeIds?: string[]) {
    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return [];
    }

    const parentUnit = await this.prisma.orgUnit.findUnique({ where: { id: orgUnitId }, select: { parentId: true } });
    const peerId = parentUnit?.parentId || orgUnitId;

    let peers = await this.prisma.orgUnit.findMany({
      where: { parentId: peerId, isActive: true },
      select: { id: true, name: true },
    });

    if (orgScopeIds && orgScopeIds.length > 0) {
      peers = peers.filter((p) => orgScopeIds.includes(p.id));
    }

    const ranking: any[] = [];
    for (const peer of peers) {
      const descendants = await this.getDescendantOrgUnitIds(peer.id);

      const [stats, pValues, targets] = await Promise.all([
        this.prisma.energyStats.findMany({
          where: { orgUnitId: { in: descendants }, periodType, period },
        }),
        this.prisma.productionValue.findMany({
          where: { orgUnitId: { in: descendants }, periodType, period, status: RecordStatus.CONFIRMED },
        }),
        this.prisma.energyTarget.findMany({
          where: { orgUnitId: { in: descendants }, periodType, period },
        }),
      ]);

      const totalTce = stats.reduce((sum, s) => sum + s.totalTce, 0);
      const totalProductionValue = pValues.reduce((sum, p) => sum + p.value, 0);
      const totalTargetTce = targets.reduce((sum, t) => sum + t.targetTce, 0);

      ranking.push({
        orgUnitId: peer.id,
        orgUnitName: peer.name,
        totalTce,
        totalProductionValue,
        intensity: totalProductionValue > 0 ? totalTce / totalProductionValue : null,
        targetCompletion: totalTargetTce > 0 ? (totalTce / totalTargetTce) * 100 : null,
      });
    }

    return ranking.sort((a, b) => (a.intensity ?? 0) - (b.intensity ?? 0));
  }

  // 自定义报表
  async getCustomReport(params: {
    orgUnitId: string;
    periodType: PeriodType;
    periodStart: string;
    periodEnd: string;
    energyTypeId?: string;
    includeChildren?: boolean;
    orgScopeIds?: string[];
  }) {
    const { orgUnitId, periodType, periodStart, periodEnd, energyTypeId, includeChildren, orgScopeIds } = params;

    if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(orgUnitId)) {
      return [];
    }

    let orgUnitIds = includeChildren ? await this.getDescendantOrgUnitIds(orgUnitId) : [orgUnitId];
    if (orgScopeIds && orgScopeIds.length > 0) {
      orgUnitIds = orgUnitIds.filter((id) => orgScopeIds.includes(id));
    }
    const { orgNameMap, etMap } = await this.loadRefs();

    const where: any = {
      orgUnitId: { in: orgUnitIds },
      periodType,
      period: { gte: periodStart, lte: periodEnd },
    };
    if (energyTypeId) where.energyTypeId = energyTypeId;

    const stats = await this.prisma.energyStats.findMany({
      where,
      orderBy: { period: 'asc' },
    });

    // Sort by period+energyType in memory since no relation available
    stats.sort((a, b) => a.period.localeCompare(b.period) || a.energyTypeId.localeCompare(b.energyTypeId));

    return stats.map((s) => {
      const et = etMap.get(s.energyTypeId);
      return {
        period: s.period,
        orgUnitName: orgNameMap.get(s.orgUnitId) || s.orgUnitId,
        energyTypeName: et?.name || s.energyTypeId,
        totalValue: s.totalValue,
        totalTce: s.totalTce,
        recordCount: s.recordCount,
        unit: et?.standardUnit || '',
      };
    });
  }

  // 生成 Excel
  async exportReportToExcel(reportData: any, reportType: string): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sheet1');

    const headerStyle: Partial<ExcelJS.Style> = {
      font: { bold: true, size: 11 },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } },
    };

    if (reportType === 'monthly') {
      sheet.addRow(['月度能耗报表']);
      sheet.addRow(['期间', reportData.period]);
      sheet.addRow(['总能耗(tce)', reportData.totalTce?.toFixed(4)]);
      sheet.addRow(['总产值(万元)', reportData.totalProductionValue?.toFixed(2)]);
      sheet.addRow(['万元产值能耗', reportData.intensity?.toFixed(6)]);
      sheet.addRow([]);
      sheet.addRow(['能源品类汇总']);
      const hRow = sheet.addRow(['品类编码', '品类名称', '本期tce', '去年同期tce', '同比变化(%)', '单位']);
      hRow.eachCell((cell) => { cell.style = headerStyle as ExcelJS.Style; });
      for (const item of reportData.byType || []) {
        sheet.addRow([item.energyTypeCode, item.energyTypeName, item.currentTce?.toFixed(4), item.lastYearTce?.toFixed(4), item.yoyChange?.toFixed(2), item.unit]);
      }
    } else if (reportType === 'annual') {
      sheet.addRow(['年度能耗报表']);
      sheet.addRow(['年度', reportData.period]);
      sheet.addRow(['总能耗(tce)', reportData.totalTce?.toFixed(4)]);
      sheet.addRow(['去年总能耗(tce)', reportData.lastYearTce?.toFixed(4)]);
      sheet.addRow(['同比变化(%)', reportData.yoyChange?.toFixed(2)]);
      sheet.addRow(['万元产值能耗', reportData.intensity?.toFixed(6)]);
      sheet.addRow([]);
      sheet.addRow(['月度趋势']);
      const hRow = sheet.addRow(['月份', '能耗(tce)']);
      hRow.eachCell((cell) => { cell.style = headerStyle as ExcelJS.Style; });
      for (const item of reportData.monthlyTrend || []) {
        sheet.addRow([item.period, item.tce?.toFixed(4)]);
      }
    } else if (reportType === 'benchmark') {
      sheet.addRow(['能效对标']);
      const hRow = sheet.addRow(['组织名称', '总能耗(tce)', '产值(万元)', '万元产值能耗', '目标完成率(%)']);
      hRow.eachCell((cell) => { cell.style = headerStyle as ExcelJS.Style; });
      for (const item of reportData) {
        sheet.addRow([item.orgUnitName, item.totalTce?.toFixed(4), item.totalProductionValue?.toFixed(2), item.intensity?.toFixed(6), item.targetCompletion?.toFixed(2)]);
      }
    } else if (reportType === 'custom') {
      sheet.addRow(['自定义报表']);
      const hRow = sheet.addRow(['期间', '组织', '能源品类', '标准值', '折标煤(tce)', '记录数', '单位']);
      hRow.eachCell((cell) => { cell.style = headerStyle as ExcelJS.Style; });
      for (const item of reportData) {
        sheet.addRow([item.period, item.orgUnitName, item.energyTypeName, item.totalValue?.toFixed(4), item.totalTce?.toFixed(4), item.recordCount, item.unit]);
      }
    }

    const buf = await workbook.xlsx.writeBuffer();
    return buf as any as Buffer;
  }
}
