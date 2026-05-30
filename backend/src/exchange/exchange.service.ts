import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DataSource, PeriodType, RecordStatus, CorrectionAction } from '@prisma/client';
import * as ExcelJS from 'exceljs';

interface ImportRow {
  row: number;
  measurePointCode: string;
  period: string;
  energyTypeCode: string;
  value: number;
  unit: string;
  dataSource: string;
  remarks?: string;
}

export interface ImportError {
  row: number;
  field: string;
  message: string;
}

export interface ImportResult {
  totalRows: number;
  successCount: number;
  skipCount: number;
  overwriteCount: number;
  errorCount: number;
  errors: ImportError[];
  zeroValueCount: number;
}

const ENERGY_MONTHLY_COLUMNS = [
  { key: 'measurePointCode', header: '计量点编码', width: 22 },
  { key: 'period', header: '统计年月', width: 12 },
  { key: 'energyTypeCode', header: '能源品类编码', width: 14 },
  { key: 'value', header: '用量', width: 14 },
  { key: 'unit', header: '单位', width: 8 },
  { key: 'dataSource', header: '数据来源', width: 10 },
  { key: 'remarks', header: '备注', width: 20 },
];

const ENERGY_DAILY_COLUMNS = [
  { key: 'measurePointCode', header: '计量点编码', width: 22 },
  { key: 'period', header: '统计日期', width: 14 },
  { key: 'energyTypeCode', header: '能源品类编码', width: 14 },
  { key: 'value', header: '用量', width: 14 },
  { key: 'unit', header: '单位', width: 8 },
  { key: 'dataSource', header: '数据来源', width: 10 },
  { key: 'remarks', header: '备注', width: 20 },
];

@Injectable()
export class ExchangeService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================
  // 模板下载
  // ============================================================

  async generateTemplate(type: string): Promise<{ buffer: Buffer; filename: string }> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sheet1');

    let columns: { key: string; header: string; width: number }[];
    let exampleRows: string[][];
    let filename: string;

    if (type === 'energy-monthly') {
      columns = ENERGY_MONTHLY_COLUMNS;
      exampleRows = [
        ['MP-F01-ELEC-001', '2025-01', 'ELEC', '125000', 'KWH', 'IMPORT', '正常月份'],
        ['MP-F01-GAS-001', '2025-01', 'GAS', '8500', 'CM', 'IMPORT', ''],
        ['MP-F01-WATER-001', '2025-01', 'WATER', '320', 'CM', 'MANUAL', '人工抄表'],
      ];
      filename = 'energy_monthly_template.xlsx';
    } else if (type === 'energy-daily') {
      columns = ENERGY_DAILY_COLUMNS;
      exampleRows = [
        ['MP-F01-ELEC-001', '2025-01-15', 'ELEC', '4500', 'KWH', 'IMPORT', ''],
        ['MP-F01-GAS-001', '2025-01-15', 'GAS', '280', 'CM', 'IMPORT', ''],
        ['MP-F01-WATER-001', '2025-01-15', 'WATER', '10', 'CM', 'MANUAL', ''],
      ];
      filename = 'energy_daily_template.xlsx';
    } else {
      throw new BadRequestException('未知的模板类型');
    }

    // 表头样式
    const headerStyle: Partial<ExcelJS.Style> = {
      font: { bold: true, size: 11 },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      },
    };

    // 写入表头
    const headerRow = sheet.getRow(1);
    columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.header;
      cell.style = headerStyle as ExcelJS.Style;
    });
    headerRow.height = 24;

    // 设置列宽
    columns.forEach((col, i) => {
      sheet.getColumn(i + 1).width = col.width;
    });

    // 写入示例数据
    exampleRows.forEach((rowData, rowIdx) => {
      const row = sheet.getRow(rowIdx + 2);
      rowData.forEach((val, colIdx) => {
        row.getCell(colIdx + 1).value = val;
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return { buffer: buffer as any as Buffer, filename };
  }

  // ============================================================
  // 数据导入
  // ============================================================

  async importEnergyRecords(
    fileBuffer: Buffer,
    conflictStrategy: 'OVERWRITE' | 'SKIP',
    userId: string,
    orgScopeIds?: string[],
  ): Promise<ImportResult> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(fileBuffer as any);

    const sheet = workbook.getWorksheet(1);
    if (!sheet) {
      throw new BadRequestException('Excel 文件中未找到工作表');
    }

    // 解析行（跳过表头）
    const rows: ImportRow[] = [];
    const errors: ImportError[] = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const measurePointCode = String(row.getCell(1).value ?? '').trim();
      const period = String(row.getCell(2).value ?? '').trim();
      const energyTypeCode = String(row.getCell(3).value ?? '').trim();
      const valueStr = String(row.getCell(4).value ?? '').trim();
      const unit = String(row.getCell(5).value ?? '').trim();
      const dataSource = String(row.getCell(6).value ?? '').trim();
      const remarks = String(row.getCell(7).value ?? '').trim() || undefined;

      const value = parseFloat(valueStr);

      // 格式校验
      if (!measurePointCode) {
        errors.push({ row: rowNumber, field: 'measurePointCode', message: '计量点编码不能为空' });
        return;
      }
      if (!period) {
        errors.push({ row: rowNumber, field: 'period', message: '统计期间不能为空' });
        return;
      }
      if (!energyTypeCode) {
        errors.push({ row: rowNumber, field: 'energyTypeCode', message: '能源品类编码不能为空' });
        return;
      }
      if (isNaN(value) || value < 0) {
        errors.push({ row: rowNumber, field: 'value', message: '用量必须为非负数值' });
        return;
      }
      if (!unit) {
        errors.push({ row: rowNumber, field: 'unit', message: '单位不能为空' });
        return;
      }

      rows.push({ row: rowNumber, measurePointCode, period, energyTypeCode, value, unit, dataSource, remarks });
    });

    if (rows.length === 0) {
      return { totalRows: 0, successCount: 0, skipCount: 0, overwriteCount: 0, errorCount: errors.length, errors, zeroValueCount: 0 };
    }

    // 预加载引用数据
    const allMeasurePoints = await this.prisma.measurePoint.findMany({
      where: { isActive: true },
      include: { energyType: true, inputUnit: true },
    });
    const mpMap = new Map(allMeasurePoints.map((mp) => [mp.code, mp]));

    const allEnergyTypes = await this.prisma.energyType.findMany({ where: { isActive: true } });
    const etMap = new Map(allEnergyTypes.map((et) => [et.code, et]));

    // 确定 periodType
    const determinePeriodType = (p: string): PeriodType | null => {
      if (/^\d{4}$/.test(p)) return PeriodType.YEARLY;
      if (/^\d{4}-\d{2}$/.test(p)) return PeriodType.MONTHLY;
      if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return PeriodType.DAILY;
      return null;
    };

    // 批量查询已存在的记录
    const existingKeys = new Set<string>();
    const periodGroups = new Map<PeriodType, string[]>();
    for (const row of rows) {
      const pt = determinePeriodType(row.period);
      if (pt) {
        const periods = periodGroups.get(pt) || [];
        if (!periods.includes(row.period)) periods.push(row.period);
        periodGroups.set(pt, periods);
      }
    }

    for (const [pt, periods] of periodGroups) {
      const existing = await this.prisma.energyRecord.findMany({
        where: {
          periodType: pt,
          period: { in: periods },
          measurePointId: { in: allMeasurePoints.map((m) => m.id) },
          isVoid: false,
        },
        select: { measurePointId: true, periodType: true, period: true },
      });
      for (const rec of existing) {
        existingKeys.add(`${rec.measurePointId}|${rec.periodType}|${rec.period}`);
      }
    }

    // 处理每一行
    let successCount = 0;
    let skipCount = 0;
    let overwriteCount = 0;
    let zeroValueCount = 0;

    for (const row of rows) {
      const mp = mpMap.get(row.measurePointCode);
      if (!mp) {
        errors.push({ row: row.row, field: 'measurePointCode', message: `计量点编码 "${row.measurePointCode}" 不存在或未启用` });
        continue;
      }

      if (orgScopeIds && orgScopeIds.length > 0 && !orgScopeIds.includes(mp.orgUnitId)) {
        errors.push({ row: row.row, field: 'measurePointCode', message: `无权导入该组织单元的能耗数据` });
        continue;
      }

      const et = etMap.get(row.energyTypeCode);
      if (!et) {
        errors.push({ row: row.row, field: 'energyTypeCode', message: `能源品类编码 "${row.energyTypeCode}" 不存在` });
        continue;
      }

      if (mp.energyType.code !== row.energyTypeCode) {
        errors.push({ row: row.row, field: 'energyTypeCode', message: `能源品类与计量点绑定的品类 (${mp.energyType.code}) 不一致` });
        continue;
      }

      const pt = determinePeriodType(row.period);
      if (!pt) {
        errors.push({ row: row.row, field: 'period', message: '统计期间格式错误，应为 YYYY、YYYY-MM 或 YYYY-MM-DD' });
        continue;
      }

      // 检查录入单位是否属于该能源品类的支持单位
      const inputUnit = mp.inputUnit;
      if (!inputUnit || inputUnit.unitCode !== row.unit.toUpperCase()) {
        // Look for any matching unit conversion
        const validUnit = await this.prisma.unitConversion.findFirst({
          where: { energyTypeId: et.id, unitCode: row.unit.toUpperCase(), isActive: true },
        });
        if (!validUnit) {
          errors.push({ row: row.row, field: 'unit', message: `单位 "${row.unit}" 不属于能源品类 "${row.energyTypeCode}" 的支持单位` });
          continue;
        }
      }

      const existingKey = `${mp.id}|${pt}|${row.period}`;
      if (existingKeys.has(existingKey)) {
        if (conflictStrategy === 'SKIP') {
          skipCount++;
          continue;
        }
        // OVERWRITE: delete old record and create new one
        overwriteCount++;
        const oldRecord = await this.prisma.energyRecord.findFirst({
          where: { measurePointId: mp.id, periodType: pt, period: row.period, isVoid: false },
        });

        if (oldRecord) {
          const unitConv = await this.prisma.unitConversion.findFirst({
            where: { energyTypeId: et.id, unitCode: row.unit.toUpperCase(), isActive: true },
          });
          const toStandardFactor = unitConv?.toStandardFactor || 1;

          const standardValue = row.value * toStandardFactor;
          const tceValue = standardValue * et.tceFactorRef;

          // Create correction log for overwrite
          await this.prisma.correctionLog.create({
            data: {
              recordId: oldRecord.id,
              action: CorrectionAction.UPDATE,
              originalRawValue: oldRecord.rawValue,
              originalValue: oldRecord.value,
              newRawValue: row.value,
              newValue: standardValue,
              reason: '文件导入覆盖',
              correctedBy: userId,
            },
          });

          // Update old record
          await this.prisma.energyRecord.update({
            where: { id: oldRecord.id },
            data: {
              rawValue: row.value,
              rawUnit: row.unit.toUpperCase(),
              value: standardValue,
              unit: et.standardUnit,
              tceValue,
              dataSource: DataSource.IMPORT,
              status: RecordStatus.PENDING,
              remarks: row.remarks,
              isVoid: false,
            },
          });
          successCount++;
          continue;
        }
      }

      // New record
      const unitConv = await this.prisma.unitConversion.findFirst({
        where: { energyTypeId: et.id, unitCode: row.unit.toUpperCase(), isActive: true },
      });
      const toStandardFactor = unitConv?.toStandardFactor || 1;

      const standardValue = row.value * toStandardFactor;
      const tceValue = standardValue * et.tceFactorRef;

      await this.prisma.energyRecord.create({
        data: {
          measurePointId: mp.id,
          orgUnitId: mp.orgUnitId,
          energyTypeId: et.id,
          periodType: pt,
          period: row.period,
          rawValue: row.value,
          rawUnit: row.unit.toUpperCase(),
          value: standardValue,
          unit: et.standardUnit,
          tceValue,
          dataSource: DataSource.IMPORT,
          status: RecordStatus.PENDING,
          createdBy: userId,
          remarks: row.remarks,
        },
      });
      successCount++;

      if (row.value === 0) {
        zeroValueCount++;
      }
    }

    return {
      totalRows: rows.length,
      successCount,
      skipCount,
      overwriteCount,
      errorCount: errors.length,
      errors,
      zeroValueCount,
    };
  }

  // ============================================================
  // 数据导出
  // ============================================================

  async exportEnergyRecords(params: {
    orgUnitId?: string;
    energyTypeId?: string;
    periodType?: PeriodType;
    period?: string;
    orgScopeIds?: string[];
  }): Promise<{ buffer: Buffer; filename: string }> {
    const where: any = { isVoid: false };

    if (params.orgScopeIds && params.orgScopeIds.length > 0) {
      if (params.orgUnitId) {
        if (!params.orgScopeIds.includes(params.orgUnitId)) {
          where.orgUnitId = '__none__'; // force empty result
        } else {
          where.orgUnitId = params.orgUnitId;
        }
      } else {
        where.orgUnitId = { in: params.orgScopeIds };
      }
    } else if (params.orgUnitId) {
      where.orgUnitId = params.orgUnitId;
    }

    if (params.energyTypeId) where.energyTypeId = params.energyTypeId;
    if (params.periodType) where.periodType = params.periodType;
    if (params.period) where.period = params.period;

    const records = await this.prisma.energyRecord.findMany({
      where,
      include: {
        measurePoint: { select: { code: true, name: true } },
        energyType: { select: { code: true, name: true } },
        orgUnit: { select: { name: true } },
      },
      orderBy: [{ period: 'desc' }, { measurePoint: { code: 'asc' } }],
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('能耗记录');

    const columns = [
      { header: '计量点编码', key: 'mpCode', width: 22 },
      { header: '计量点名称', key: 'mpName', width: 20 },
      { header: '组织单元', key: 'orgName', width: 16 },
      { header: '能源品类', key: 'etName', width: 12 },
      { header: '周期类型', key: 'periodType', width: 10 },
      { header: '期间', key: 'period', width: 12 },
      { header: '原始值', key: 'rawValue', width: 12 },
      { header: '录入单位', key: 'rawUnit', width: 10 },
      { header: '标准值', key: 'value', width: 12 },
      { header: '标准单位', key: 'unit', width: 10 },
      { header: '折标煤(tce)', key: 'tceValue', width: 14 },
      { header: '数据来源', key: 'dataSource', width: 10 },
      { header: '状态', key: 'status', width: 10 },
      { header: '备注', key: 'remarks', width: 20 },
    ];

    const headerStyle: Partial<ExcelJS.Style> = {
      font: { bold: true, size: 11 },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      },
    };

    const headerRow = sheet.getRow(1);
    columns.forEach((col, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = col.header;
      cell.style = headerStyle as ExcelJS.Style;
    });
    headerRow.height = 24;

    columns.forEach((col, i) => {
      sheet.getColumn(i + 1).width = col.width;
    });

    records.forEach((rec, idx) => {
      const row = sheet.getRow(idx + 2);
      row.getCell(1).value = rec.measurePoint.code;
      row.getCell(2).value = rec.measurePoint.name;
      row.getCell(3).value = rec.orgUnit.name;
      row.getCell(4).value = rec.energyType.name;
      row.getCell(5).value = rec.periodType;
      row.getCell(6).value = rec.period;
      row.getCell(7).value = rec.rawValue;
      row.getCell(8).value = rec.rawUnit;
      row.getCell(9).value = rec.value;
      row.getCell(10).value = rec.unit;
      row.getCell(11).value = rec.tceValue;
      row.getCell(12).value = rec.dataSource;
      row.getCell(13).value = rec.status;
      row.getCell(14).value = rec.remarks || '';
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(buffer),
      filename: `energy_records_${new Date().toISOString().split('T')[0]}.xlsx`,
    };
  }
}
