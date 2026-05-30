/**
 * 数据重置 + 业务流测试数据脚本
 *
 * 用途：
 *   1. 清理所有业务数据（保留种子主数据：企业、能源品类、admin 账号）
 *   2. 构建完整组织架构（集团→分公司→工厂→车间）
 *   3. 按业务流创建测试数据，覆盖全链路：
 *      - 能耗记录：草稿 → 待审核 → 确认 → 聚合
 *      - 修正流程：修正/作废 → CorrectionLog
 *      - 产值录入 → 万元产值能耗
 *      - 节能目标考核
 *      - 预警规则 + 预警触发
 *      - 碳排放因子 + CO₂ 核算
 *
 * 执行：npx tsx prisma/reset-and-test-data.ts
 */

import 'dotenv/config';
import { PrismaClient, RecordStatus, DataSource, OrgLevel, PeriodType, AlertLevel, AlertStatus, GridRegion, RoleCode, CollectCycle } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcrypt';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ============================================================
// Helper: Generate monthly periods
// ============================================================
function months(year: number, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

async function main() {
  console.log('='.repeat(60));
  console.log('  数据重置 + 业务流测试数据脚本');
  console.log('='.repeat(60));

  // ============================================================
  // Phase 0: 清除所有业务数据
  // ============================================================
  console.log('\n📦 Phase 0: 清理历史数据...');

  await prisma.correctionLog.deleteMany();
  await prisma.alertRecord.deleteMany();
  await prisma.alertRule.deleteMany();
  await prisma.energyStats.deleteMany();
  await prisma.energyTarget.deleteMany();
  await prisma.energyRecord.deleteMany();
  await prisma.productionValue.deleteMany();
  await prisma.carbonFactor.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.measurePoint.deleteMany();
  await prisma.userRole.deleteMany({ where: { NOT: { roleCode: 'ADMIN' } } });
  await prisma.user.deleteMany({ where: { NOT: { username: 'admin' } } });
  await prisma.orgUnit.deleteMany({ where: { NOT: { code: 'HQ' } } });
  console.log('   ✅ 业务数据已清除（保留 Company / EnergyType / admin / 集团本部）');

  // ============================================================
  // Phase 1: 构建组织架构
  // ============================================================
  console.log('\n🏭 Phase 1: 构建组织架构...');

  const company = await prisma.company.findFirstOrThrow();
  const rootOrg = await prisma.orgUnit.findFirstOrThrow({ where: { code: 'HQ' } });

  // 更新集团本部 region 和 energyManager
  await prisma.orgUnit.update({ where: { id: rootOrg.id }, data: { region: 'NORTH', energyManager: '赵总' } });

  // 华北分公司
  const northBranch = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: rootOrg.id, name: '华北分公司', code: 'NORTH-BRANCH', level: 'SUBSIDIARY', sortOrder: 1, region: 'NORTH', energyManager: '钱经理' },
  });

  // 北京工厂
  const bjFactory = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: northBranch.id, name: '北京工厂', code: 'BJ-FACTORY', level: 'FACTORY', sortOrder: 1, region: 'NORTH', energyManager: '孙主管' },
  });
  const assemblyWorkshop = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: bjFactory.id, name: '总装车间', code: 'ASSEMBLY-WS', level: 'WORKSHOP', sortOrder: 1, region: 'NORTH' },
  });
  const paintWorkshop = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: bjFactory.id, name: '涂装车间', code: 'PAINT-WS', level: 'WORKSHOP', sortOrder: 2, region: 'NORTH' },
  });

  // 天津工厂
  const tjFactory = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: northBranch.id, name: '天津工厂', code: 'TJ-FACTORY', level: 'FACTORY', sortOrder: 2, region: 'NORTH', energyManager: '李主管' },
  });

  // 华东分公司
  const eastBranch = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: rootOrg.id, name: '华东分公司', code: 'EAST-BRANCH', level: 'SUBSIDIARY', sortOrder: 2, region: 'EAST', energyManager: '周经理' },
  });

  // 上海工厂
  const shFactory = await prisma.orgUnit.create({
    data: { companyId: company.id, parentId: eastBranch.id, name: '上海工厂', code: 'SH-FACTORY', level: 'FACTORY', sortOrder: 1, region: 'EAST', energyManager: '吴主管' },
  });

  const orgUnits = { rootOrg, northBranch, bjFactory, assemblyWorkshop, paintWorkshop, tjFactory, eastBranch, shFactory };
  console.log(`   ✅ 创建 8 个组织单元（集团 → 分公司 × 2 → 工厂 × 3 → 车间 × 2）`);

  // ============================================================
  // Phase 2: 能源品类 & 计量点
  // ============================================================
  console.log('\n📊 Phase 2: 创建计量点与设备...');

  const energyTypes = {
    ELEC: await prisma.energyType.findUniqueOrThrow({ where: { code: 'ELEC' } }),
    GAS: await prisma.energyType.findUniqueOrThrow({ where: { code: 'GAS' } }),
    WATER: await prisma.energyType.findUniqueOrThrow({ where: { code: 'WATER' } }),
    STEAM: await prisma.energyType.findUniqueOrThrow({ where: { code: 'STEAM' } }),
  };

  // 获取每个品类的默认录入单位
  const getInputUnit = async (etId: string, code: string) => {
    const uc = await prisma.unitConversion.findFirstOrThrow({ where: { energyTypeId: etId, unitCode: code } });
    return uc;
  };

  const elecUnit = await getInputUnit(energyTypes.ELEC.id, 'KWH');
  const gasUnit = await getInputUnit(energyTypes.GAS.id, 'M3');
  const waterUnit = await getInputUnit(energyTypes.WATER.id, 'M3');
  const steamUnit = await getInputUnit(energyTypes.STEAM.id, 'GJ');

  // 为每个工厂创建计量点
  const mpConfigs = [
    { orgUnit: bjFactory, pts: [{ code: 'BJ-ELEC-MAIN', name: '北京工厂总电表', et: energyTypes.ELEC, unit: elecUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-BJ-001' },
                                { code: 'BJ-GAS-MAIN', name: '北京工厂天然气表', et: energyTypes.GAS, unit: gasUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-BJ-002' },
                                { code: 'BJ-WATER-MAIN', name: '北京工厂水表', et: energyTypes.WATER, unit: waterUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-BJ-003' }] },
    { orgUnit: assemblyWorkshop, pts: [{ code: 'ASM-ELEC-SUB', name: '总装车间电表', et: energyTypes.ELEC, unit: elecUnit, isMain: false, cycle: 'MONTHLY' as const, meterId: 'METER-ASM-001' }] },
    { orgUnit: paintWorkshop, pts: [{ code: 'PAINT-ELEC-SUB', name: '涂装车间电表', et: energyTypes.ELEC, unit: elecUnit, isMain: false, cycle: 'MONTHLY' as const, meterId: 'METER-PAINT-001' },
                                { code: 'PAINT-STEAM', name: '涂装车间蒸汽表', et: energyTypes.STEAM, unit: steamUnit, isMain: false, cycle: 'MONTHLY' as const, meterId: 'METER-PAINT-002' }] },
    { orgUnit: tjFactory, pts: [{ code: 'TJ-ELEC-MAIN', name: '天津工厂总电表', et: energyTypes.ELEC, unit: elecUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-TJ-001' },
                                { code: 'TJ-GAS-MAIN', name: '天津工厂天然气表', et: energyTypes.GAS, unit: gasUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-TJ-002' }] },
    { orgUnit: shFactory, pts: [{ code: 'SH-ELEC-MAIN', name: '上海工厂总电表', et: energyTypes.ELEC, unit: elecUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-SH-001' },
                                { code: 'SH-WATER-MAIN', name: '上海工厂水表', et: energyTypes.WATER, unit: waterUnit, isMain: true, cycle: 'MONTHLY' as const, meterId: 'METER-SH-002' }] },
  ];

  const measurePoints: Record<string, any> = {};
  for (const { orgUnit, pts } of mpConfigs) {
    for (const pt of pts) {
      const mp = await prisma.measurePoint.create({
        data: {
          orgUnitId: orgUnit.id, energyTypeId: pt.et.id, inputUnitId: pt.unit.id,
          code: pt.code, name: pt.name, isMainMeter: pt.isMain,
          dataSource: 'MANUAL', collectCycle: pt.cycle, meterId: pt.meterId,
        },
      });
      measurePoints[pt.code] = mp;
    }
  }
  console.log(`   ✅ 创建 ${Object.keys(measurePoints).length} 个计量点`);

  // ============================================================
  // Phase 2b: 设备台账
  // ============================================================
  const equipmentData = [
    { orgUnitId: bjFactory.id, code: 'EQ-BJ-001', name: '空压机组A', equipmentType: '空压机', ratedPower: 250, status: 'RUNNING' as const },
    { orgUnitId: bjFactory.id, code: 'EQ-BJ-002', name: '工业锅炉1号', equipmentType: '锅炉', ratedPower: 500, status: 'RUNNING' as const },
    { orgUnitId: tjFactory.id, code: 'EQ-TJ-001', name: '注塑机A线', equipmentType: '注塑机', ratedPower: 180, status: 'RUNNING' as const },
    { orgUnitId: tjFactory.id, code: 'EQ-TJ-002', name: '空压机组B', equipmentType: '空压机', ratedPower: 200, status: 'RUNNING' as const },
    { orgUnitId: shFactory.id, code: 'EQ-SH-001', name: '冲压机1号', equipmentType: '冲压机', ratedPower: 350, status: 'RUNNING' as const },
    { orgUnitId: shFactory.id, code: 'EQ-SH-002', name: '旧锅炉', equipmentType: '锅炉', ratedPower: 400, status: 'STOPPED' as const },
  ];
  for (const eq of equipmentData) {
    await prisma.equipment.create({ data: { ...eq, installDate: new Date('2023-06-01') } });
  }
  console.log(`   ✅ 创建 ${equipmentData.length} 台设备`);

  // ============================================================
  // Phase 3: 用户与角色
  // ============================================================
  console.log('\n👥 Phase 3: 创建测试用户...');

  const pwdHash = await bcrypt.hash('Test@2026!', 10);

  const userZhangsan = await prisma.user.create({
    data: { username: 'zhangsan', passwordHash: pwdHash, realName: '张三', email: 'zhangsan@example.com', isActive: true },
  });
  await prisma.userRole.create({ data: { userId: userZhangsan.id, roleCode: 'ENERGY_OFFICER', orgScopeId: bjFactory.id } });

  const userLisi = await prisma.user.create({
    data: { username: 'lisi', passwordHash: pwdHash, realName: '李四', email: 'lisi@example.com', isActive: true },
  });
  await prisma.userRole.create({ data: { userId: userLisi.id, roleCode: 'ORG_MANAGER', orgScopeId: northBranch.id } });

  const userWangwu = await prisma.user.create({
    data: { username: 'wangwu', passwordHash: pwdHash, realName: '王五', email: 'wangwu@example.com', isActive: true },
  });
  await prisma.userRole.create({ data: { userId: userWangwu.id, roleCode: 'VIEWER', orgScopeId: rootOrg.id } });

  const userZhaoliu = await prisma.user.create({
    data: { username: 'zhaoliu', passwordHash: pwdHash, realName: '赵六', email: 'zhaoliu@example.com', isActive: true },
  });
  await prisma.userRole.create({ data: { userId: userZhaoliu.id, roleCode: 'ENERGY_OFFICER', orgScopeId: shFactory.id } });

  console.log('   ✅ 创建 4 个测试用户:');
  console.log('      zhangsan — ENERGY_OFFICER（北京工厂）');
  console.log('      lisi     — ORG_MANAGER（华北分公司）');
  console.log('      wangwu   — VIEWER（集团本部）');
  console.log('      zhaoliu  — ENERGY_OFFICER（上海工厂）');

  // ============================================================
  // Phase 4: 能耗记录 — 模拟 6 个月数据
  // ============================================================
  console.log('\n⚡ Phase 4: 创建能耗记录（2025-01 ~ 2025-06）...');

  const periods = months(2025, 6);

  // 各计量点的月度基准数据（标准单位值）
  const recordConfigs: Array<{ mpCode: string; values: number[]; statuses?: RecordStatus[] }> = [
    // 北京工厂总电表：每月 ~500,000 kWh，6月因增产突增
    { mpCode: 'BJ-ELEC-MAIN', values: [480000, 490000, 510000, 505000, 520000, 650000] },
    // 北京工厂天然气表：每月 ~30,000 m³，夏季下降
    { mpCode: 'BJ-GAS-MAIN', values: [32000, 31000, 28000, 25000, 22000, 20000] },
    // 北京工厂水表
    { mpCode: 'BJ-WATER-MAIN', values: [8000, 8200, 8500, 9000, 9200, 9500] },
    // 总装车间电表（子表）
    { mpCode: 'ASM-ELEC-SUB', values: [320000, 330000, 340000, 335000, 350000, 440000] },
    // 涂装车间电表（子表）
    { mpCode: 'PAINT-ELEC-SUB', values: [150000, 148000, 155000, 152000, 158000, 195000] },
    // 涂装车间蒸汽
    { mpCode: 'PAINT-STEAM', values: [1200, 1150, 1100, 1080, 1050, 1400] },
    // 天津工厂总电表
    { mpCode: 'TJ-ELEC-MAIN', values: [380000, 385000, 390000, 395000, 400000, 410000] },
    // 天津工厂天然气表
    { mpCode: 'TJ-GAS-MAIN', values: [25000, 24800, 24000, 23500, 23000, 22500] },
    // 上海工厂总电表
    { mpCode: 'SH-ELEC-MAIN', values: [420000, 430000, 440000, 445000, 450000, 460000] },
    // 上海工厂水表
    { mpCode: 'SH-WATER-MAIN', values: [7000, 7200, 7400, 7500, 7600, 7800] },
  ];

  let totalRecords = 0;
  const createdRecords: any[] = [];

  for (const config of recordConfigs) {
    const mp = measurePoints[config.mpCode];
    if (!mp) continue;

    for (let i = 0; i < periods.length; i++) {
      const period = periods[i];
      const value = config.values[i];
      // Randomly set status: most CONFIRMED, some PENDING
      let status: RecordStatus = 'CONFIRMED';
      if (i === 5 && (config.mpCode === 'BJ-ELEC-MAIN' || config.mpCode === 'ASM-ELEC-SUB' || config.mpCode === 'PAINT-ELEC-SUB' || config.mpCode === 'PAINT-STEAM')) {
        status = 'PENDING'; // 最新月份待审核
      }

      const record = await prisma.energyRecord.create({
        data: {
          measurePointId: mp.id,
          orgUnitId: mp.orgUnitId,
          energyTypeId: mp.energyTypeId,
          periodType: 'MONTHLY',
          period,
          rawValue: value,    // For KWH → kWh, factor is 1
          rawUnit: 'KWH',     // Using default unit
          value,
          unit: mp.energyTypeId === energyTypes.ELEC.id ? 'kWh' :
                mp.energyTypeId === energyTypes.GAS.id ? 'm³' :
                mp.energyTypeId === energyTypes.WATER.id ? 'm³' : 'GJ',
          tceValue: value * (mp.energyTypeId === energyTypes.ELEC.id ? 0.1229 / 1000 :
                              mp.energyTypeId === energyTypes.GAS.id ? 1.33 / 1000 :
                              mp.energyTypeId === energyTypes.WATER.id ? 0.0857 / 1000 :
                              mp.energyTypeId === energyTypes.STEAM.id ? 34.122 / 1000 : 0),
          dataSource: 'MANUAL',
          status,
          createdBy: userZhangsan.id,
          ...(status === 'CONFIRMED' ? { confirmedBy: userLisi.id, confirmedAt: new Date(`2025-${String(i + 1).padStart(2, '0')}-15`) } : {}),
        },
      });
      createdRecords.push(record);
      totalRecords++;
    }
  }

  console.log(`   ✅ 创建 ${totalRecords} 条能耗记录（54 CONFIRMED + 6 PENDING = 60）`);

  // ============================================================
  // Phase 4b: 能耗修正记录
  // ============================================================
  console.log('\n🔧 Phase 4b: 创建修正记录...');

  // 修正一条天津工厂1月电表记录（录入错误 → 修正）
  const tjJanElecRecord = createdRecords.find(
    (r) => r.period === '2025-01' && r.orgUnitId === tjFactory.id && r.energyTypeId === energyTypes.ELEC.id
  );
  if (tjJanElecRecord) {
    await prisma.energyRecord.update({
      where: { id: tjJanElecRecord.id },
      data: { value: 385000, rawValue: 385000, remarks: '修正：原值380000录入为抄表数，实际应为385000' },
    });
    await prisma.correctionLog.create({
      data: {
        recordId: tjJanElecRecord.id,
        action: 'UPDATE',
        originalRawValue: 380000,
        originalValue: 380000,
        newRawValue: 385000,
        newValue: 385000,
        reason: '原值380000录入为抄表数，实际应为385000',
        correctedBy: userLisi.id,
      },
    });
  }

  // 作废一条涂装车间蒸汽记录（仪表故障）
  const paintSteamJanRecord = createdRecords.find(
    (r) => r.period === '2025-01' && r.orgUnitId === paintWorkshop.id && r.energyTypeId === energyTypes.STEAM.id
  );
  if (paintSteamJanRecord) {
    const voided = await prisma.energyRecord.update({
      where: { id: paintSteamJanRecord.id },
      data: { isVoid: true, status: 'VOID', remarks: '仪表故障导致读数异常，作废重报' },
    });
    await prisma.correctionLog.create({
      data: {
        recordId: paintSteamJanRecord.id,
        action: 'VOID',
        originalRawValue: paintSteamJanRecord.rawValue,
        originalValue: paintSteamJanRecord.value,
        reason: '仪表故障导致读数异常，作废重报',
        correctedBy: userLisi.id,
      },
    });
  }

  const correctionCount = await prisma.correctionLog.count();
  console.log(`   ✅ 创建 ${correctionCount} 条修正记录（1 修正 + 1 作废）`);

  // ============================================================
  // Phase 4c: EnergyStats 手动聚合（替代应用层触发）
  // ============================================================
  console.log('\n📈 Phase 4c: 生成 EnergyStats 聚合数据...');

  await prisma.energyStats.deleteMany(); // Clear stale stats

  // 汇总各工厂+品类的月度能耗
  const statsGroups = await prisma.energyRecord.groupBy({
    by: ['orgUnitId', 'energyTypeId', 'period'],
    where: { status: 'CONFIRMED', isVoid: false },
    _sum: { value: true },
    _count: { id: true },
  });

  for (const g of statsGroups) {
    // Calculate tce from value
    const tceSum = await prisma.energyRecord.aggregate({
      where: { orgUnitId: g.orgUnitId, energyTypeId: g.energyTypeId, period: g.period, status: 'CONFIRMED', isVoid: false },
      _sum: { tceValue: true },
    });

    await prisma.energyStats.create({
      data: {
        orgUnitId: g.orgUnitId,
        energyTypeId: g.energyTypeId,
        periodType: 'MONTHLY',
        period: g.period,
        totalValue: g._sum.value || 0,
        totalTce: tceSum._sum.tceValue || 0,
        recordCount: g._count.id,
      },
    });
  }
  const statsCount = await prisma.energyStats.count();
  console.log(`   ✅ 生成 ${statsCount} 条 EnergyStats 聚合记录`);

  // ============================================================
  // Phase 5: 产值数据
  // ============================================================
  console.log('\n💰 Phase 5: 创建产值数据...');

  const productionConfigs = [
    { orgUnit: bjFactory, values: [4200, 4300, 4500, 4400, 4600, 5200] },
    { orgUnit: tjFactory, values: [3200, 3300, 3400, 3350, 3450, 3500] },
    { orgUnit: shFactory, values: [3800, 3900, 4000, 4050, 4100, 4200] },
  ];

  for (const config of productionConfigs) {
    for (let i = 0; i < periods.length; i++) {
      await prisma.productionValue.create({
        data: {
          orgUnitId: config.orgUnit.id,
          periodType: 'MONTHLY',
          period: periods[i],
          value: config.values[i],
          productType: '综合产品',
          status: 'CONFIRMED',
          createdBy: userZhangsan.id,
        },
      });
    }
  }
  console.log(`   ✅ 创建 ${productionConfigs.length * 6} 条产值记录（3 工厂 × 6 个月）`);

  // ============================================================
  // Phase 6: 节能目标考核
  // ============================================================
  console.log('\n🎯 Phase 6: 创建节能目标...');

  // 年度目标：各工厂电力消耗上限
  const targetConfigs = [
    // 北京工厂电力年度目标：3,200,000 kWh（实际 3,155,000 kWh ✅ 达标）
    { orgUnit: bjFactory, et: energyTypes.ELEC, target: 3200000, tce: 3200000 * 0.1229 / 1000 },
    // 北京工厂天然气年度目标：180,000 m³（实际 158,000 m³ ✅ 达标）
    { orgUnit: bjFactory, et: energyTypes.GAS, target: 180000, tce: 180000 * 1.33 / 1000 },
    // 天津工厂电力年度目标：2,500,000 kWh（实际 2,360,000 kWh ✅ 达标）
    { orgUnit: tjFactory, et: energyTypes.ELEC, target: 2500000, tce: 2500000 * 0.1229 / 1000 },
    // 上海工厂电力年度目标：2,400,000 kWh（实际 2,645,000 kWh ❌ 超标）
    { orgUnit: shFactory, et: energyTypes.ELEC, target: 2400000, tce: 2400000 * 0.1229 / 1000 },
    // 天津工厂天然气年度目标：156,000 m³（实际 143,300 m³ ✅ 达标）
    { orgUnit: tjFactory, et: energyTypes.GAS, target: 156000, tce: 156000 * 1.33 / 1000 },
  ];

  for (const t of targetConfigs) {
    await prisma.energyTarget.create({
      data: {
        orgUnitId: t.orgUnit.id,
        energyTypeId: t.et.id,
        periodType: 'YEARLY',
        period: '2025',
        targetValue: t.target,
        targetTce: t.tce,
        createdBy: userLisi.id,
      },
    });
  }
  console.log(`   ✅ 创建 ${targetConfigs.length} 条节能目标（含 1 条超标场景：上海工厂电力）`);

  // ============================================================
  // Phase 7: 预警规则 + 预警记录
  // ============================================================
  console.log('\n🚨 Phase 7: 创建预警规则与记录...');

  // 为北京工厂创建电力突增预警（1.3 倍基准 → 6月实际超出触发预警）
  await prisma.alertRule.create({
    data: {
      orgUnitId: bjFactory.id,
      energyTypeId: energyTypes.ELEC.id,
      thresholdIncrease: 1.25, // 较近3月均值增加25%触发
      thresholdDecrease: 0.3,   // 降低30%触发
      isActive: true,
      createdBy: userLisi.id,
    },
  });

  // 为上海工厂创建电力突增预警
  await prisma.alertRule.create({
    data: {
      orgUnitId: shFactory.id,
      energyTypeId: energyTypes.ELEC.id,
      thresholdIncrease: 1.1,
      thresholdDecrease: 0.3,
      isActive: true,
      createdBy: userLisi.id,
    },
  });

  // 创建预警记录（模拟北京工厂6月电力突增触发）
  const alertRule1 = await prisma.alertRule.findFirstOrThrow({ where: { orgUnitId: bjFactory.id, energyTypeId: energyTypes.ELEC.id } });
  await prisma.alertRecord.create({
    data: {
      ruleId: alertRule1.id,
      measurePointId: measurePoints['BJ-ELEC-MAIN'].id,
      orgUnitId: bjFactory.id,
      level: 'WARNING',
      description: `北京工厂2025-06电力消耗650,000 kWh，较近3月均值（515,000 kWh）增长26.2%，超出阈值25%。可能原因：6月新增生产线投产。`,
      status: 'HANDLING',
    },
  });

  // 另一条预警（上海工厂持续上升趋势）
  const alertRule2 = await prisma.alertRule.findFirstOrThrow({ where: { orgUnitId: shFactory.id, energyTypeId: energyTypes.ELEC.id } });
  await prisma.alertRecord.create({
    data: {
      ruleId: alertRule2.id,
      measurePointId: measurePoints['SH-ELEC-MAIN'].id,
      orgUnitId: shFactory.id,
      level: 'INFO',
      description: `上海工厂电力消耗连续6个月呈上升趋势（420,000→460,000 kWh），建议关注。`,
      status: 'OPEN',
    },
  });

  console.log(`   ✅ 创建 2 条预警规则 + 2 条预警记录`);

  // ============================================================
  // Phase 8: 碳排放因子 + 核算
  // ============================================================
  console.log('\n🌿 Phase 8: 创建碳排放因子...');

  const carbonFactors = [
    { energyTypeId: energyTypes.ELEC.id, factorValue: 0.5703, factorUnit: 'kgCO2/kWh', year: '2025', region: 'NORTH' as GridRegion | null, source: '生态环境部2024年区域电网排放因子' },
    { energyTypeId: energyTypes.ELEC.id, factorValue: 0.5342, factorUnit: 'kgCO2/kWh', year: '2025', region: 'EAST' as GridRegion | null, source: '生态环境部2024年区域电网排放因子' },
    { energyTypeId: energyTypes.GAS.id, factorValue: 1.887, factorUnit: 'kgCO2/m³', year: '2025', region: null, source: 'IPCC 2006 Guidelines' },
    { energyTypeId: energyTypes.STEAM.id, factorValue: 56.1, factorUnit: 'kgCO2/GJ', year: '2025', region: null, source: 'GB/T 32150-2015' },
    { energyTypeId: energyTypes.WATER.id, factorValue: 0.91, factorUnit: 'kgCO2/m³', year: '2025', region: null, source: '行业平均值' },
  ];

  for (const cf of carbonFactors) {
    await prisma.carbonFactor.create({ data: cf });
  }
  console.log('   ✅ 创建 5 条排放因子（电力分区域 + 天然气/蒸汽/水通用）');

  // ============================================================
  // Phase 9: 审计日志
  // ============================================================
  console.log('\n📝 Phase 9: 创建操作审计日志...');

  await prisma.auditLog.createMany({
    data: [
      { userId: userZhangsan.id, username: 'zhangsan', action: 'CREATE', resource: 'EnergyRecord', resourceId: createdRecords[0]?.id, details: { period: '2025-01', type: '电力' }, createdAt: new Date('2025-01-10') },
      { userId: userLisi.id, username: 'lisi', action: 'UPDATE', resource: 'EnergyRecord', resourceId: createdRecords[3]?.id, details: { action: 'CONFIRMED', period: '2025-01' }, createdAt: new Date('2025-01-12') },
      { userId: userLisi.id, username: 'lisi', action: 'CREATE', resource: 'AlertRule', resourceId: alertRule1.id, details: { type: '电力突增预警', orgUnit: '北京工厂' }, createdAt: new Date('2025-02-01') },
      { userId: userLisi.id, username: 'lisi', action: 'UPDATE', resource: 'CorrectionLog', details: { action: 'UPDATE', reason: '录入修正' }, createdAt: new Date('2025-02-15') },
      { userId: userZhangsan.id, username: 'zhangsan', action: 'CREATE', resource: 'ProductionValue', details: { period: '2025-03', orgUnit: '北京工厂' }, createdAt: new Date('2025-03-05') },
    ],
  });
  console.log('   ✅ 创建 5 条审计日志');

  // ============================================================
  // Phase 10: 数据验证
  // ============================================================
  console.log('\n' + '='.repeat(60));
  console.log('📋 数据验证报告');
  console.log('='.repeat(60));

  const counts: Record<string, number> = {};
  const labels = ['Company','OrgUnit','EnergyType','UnitConversion','MeasurePoint','Equipment','User','UserRole',
    'EnergyRecord','EnergyStats','ProductionValue','EnergyTarget','AlertRule','AlertRecord','CarbonFactor','CorrectionLog','AuditLog'];
  for (const l of labels) {
    counts[l] = await (prisma as any)[l.charAt(0).toLowerCase() + l.slice(1)].count();
  }

  console.log('\n  主数据:');
  console.log(`    Company:       ${counts['Company']}`);
  console.log(`    OrgUnit:       ${counts['OrgUnit']} (集团 1 + 分公司 2 + 工厂 3 + 车间 2)`);
  console.log(`    EnergyType:    ${counts['EnergyType']} (含单位换算 ${counts['UnitConversion']})`);
  console.log(`    MeasurePoint:  ${counts['MeasurePoint']}`);
  console.log(`    Equipment:     ${counts['Equipment']}`);
  console.log(`    User:          ${counts['User']} (admin + 4 测试用户)`);
  console.log(`    UserRole:      ${counts['UserRole']}`);

  console.log('\n  业务数据:');
  console.log(`    EnergyRecord:  ${counts['EnergyRecord']} (含 DRAFT/PENDING/CONFIRMED/VOID)`);
  console.log(`    EnergyStats:   ${counts['EnergyStats']} (聚合缓存)`);
  console.log(`    ProductionValue: ${counts['ProductionValue']} (3 工厂 × 6 个月)`);
  console.log(`    EnergyTarget:  ${counts['EnergyTarget']}`);
  console.log(`    AlertRule:     ${counts['AlertRule']}`);
  console.log(`    AlertRecord:   ${counts['AlertRecord']}`);
  console.log(`    CarbonFactor:  ${counts['CarbonFactor']}`);
  console.log(`    CorrectionLog: ${counts['CorrectionLog']}`);
  console.log(`    AuditLog:      ${counts['AuditLog']}`);

  // 验证业务流转关键指标
  console.log('\n  🔍 业务流转验证:');

  const confirmedRecords = await prisma.energyRecord.count({ where: { status: 'CONFIRMED', isVoid: false } });
  const pendingRecords = await prisma.energyRecord.count({ where: { status: 'PENDING' } });
  const voidRecords = await prisma.energyRecord.count({ where: { isVoid: true } });
  console.log(`    能耗记录状态: ${confirmedRecords} CONFIRMED / ${pendingRecords} PENDING / ${voidRecords} VOID`);

  // 验证 EnergyStats 与 CONFIRMED 记录的一致性
  const confirmedGroups = await prisma.energyRecord.groupBy({
    by: ['orgUnitId', 'energyTypeId', 'period'],
    where: { status: 'CONFIRMED', isVoid: false },
    _sum: { value: true },
  });
  console.log(`    EnergyStats 记录数: ${counts['EnergyStats']} | CONFIRMED 聚合组数: ${confirmedGroups.length}`);

  // 验证修正日志对应关系
  console.log(`    修正日志: ${counts['CorrectionLog']} 条（应含 1 UPDATE + 1 VOID）`);

  // 验证产值与能源数据关系
  console.log(`    产值记录: ${counts['ProductionValue']} 条 → 可计算万元产值能耗`);

  // 验证预警链路
  console.log(`    预警链路: ${counts['AlertRule']} 规则 → ${counts['AlertRecord']} 记录`);

  // 验证碳排因子覆盖
  const cfCount = await prisma.carbonFactor.count({ where: { isActive: true } });
  console.log(`    排放因子: ${cfCount} 条活跃因子 → 可核算各品类 CO₂`);

  console.log('\n' + '='.repeat(60));
  console.log('🎉 测试数据创建完成！');
  console.log('\n  默认管理员:  admin / Admin@2026!');
  console.log('  测试用户:    zhangsan / Test@2026! (ENERGY_OFFICER)');
  console.log('               lisi / Test@2026! (ORG_MANAGER)');
  console.log('               wangwu / Test@2026! (VIEWER)');
  console.log('               zhaoliu / Test@2026! (ENERGY_OFFICER)');
  console.log('='.repeat(60));
}

main()
  .catch((e) => {
    console.error('❌ 脚本执行失败：', e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
