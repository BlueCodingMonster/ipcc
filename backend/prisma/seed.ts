/**
 * 数据库种子脚本
 * 用途：初始化系统主数据，包括能源品类、单位换算、初始管理员账号
 * 执行：npx prisma db seed
 */

import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcrypt';

// Prisma 7 要求显式传入数据库适配器
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 开始写入种子数据...');

  // ============================================================
  // 1. 能源品类 + 单位换算配置
  // 来源：GB/T 2589《综合能耗计算通则》
  // ============================================================

  // --- 电力 ---
  const elec = await prisma.energyType.upsert({
    where: { code: 'ELEC' },
    update: {},
    create: {
      code: 'ELEC',
      name: '电力',
      standardUnit: 'kWh',
      tceFactorRef: 0.1229, // kgce/kWh
      isActive: true,
      sortOrder: 1,
    },
  });
  await upsertUnit(elec.id, 'KWH', 'kWh（千瓦时）', 1, false, '电力基本单位');
  await upsertUnit(elec.id, 'MWH', 'MWh（兆瓦时）', 1000, false, '1 MWh = 1000 kWh');
  await upsertUnit(elec.id, 'GWH', 'GWh（吉瓦时）', 1000000, false, '1 GWh = 1,000,000 kWh');

  // --- 天然气 ---
  const gas = await prisma.energyType.upsert({
    where: { code: 'GAS' },
    update: {},
    create: {
      code: 'GAS',
      name: '天然气',
      standardUnit: 'm³',
      tceFactorRef: 1.3300, // kgce/m³
      isActive: true,
      sortOrder: 2,
    },
  });
  await upsertUnit(gas.id, 'M3', 'm³（标方）', 1, false, '天然气基本单位');
  await upsertUnit(gas.id, 'KNM3', 'kNm³（千标方）', 1000, false, '1 kNm³ = 1000 m³');

  // --- 自来水 ---
  const water = await prisma.energyType.upsert({
    where: { code: 'WATER' },
    update: {},
    create: {
      code: 'WATER',
      name: '自来水',
      standardUnit: 'm³',
      tceFactorRef: 0.0857, // kgce/m³
      isActive: true,
      sortOrder: 3,
    },
  });
  await upsertUnit(water.id, 'M3', 'm³（立方米）', 1, false, '水基本单位');
  await upsertUnit(water.id, 'L', 'L（升）', 0.001, false, '1 L = 0.001 m³');

  // --- 蒸汽 ---
  const steam = await prisma.energyType.upsert({
    where: { code: 'STEAM' },
    update: {},
    create: {
      code: 'STEAM',
      name: '蒸汽',
      standardUnit: 'GJ',
      tceFactorRef: 34.1220, // kgce/GJ
      isActive: true,
      sortOrder: 4,
    },
  });
  await upsertUnit(steam.id, 'GJ', 'GJ（吉焦）', 1, false, '蒸汽基本单位');
  await upsertUnit(steam.id, 'MJ', 'MJ（兆焦）', 0.001, false, '1 MJ = 0.001 GJ');
  // 吨蒸汽系数因蒸汽压力不同而异，标记为允许企业自定义
  await upsertUnit(steam.id, 'T_STEAM', 't（吨蒸汽）', 2.62, true, '参考值，企业按实测蒸汽压力调整');

  // --- 原煤 ---
  const coal = await prisma.energyType.upsert({
    where: { code: 'COAL' },
    update: {},
    create: {
      code: 'COAL',
      name: '原煤',
      standardUnit: 't',
      tceFactorRef: 714.29, // kgce/t
      isActive: true,
      sortOrder: 5,
    },
  });
  await upsertUnit(coal.id, 'T', 't（吨）', 1, false, '原煤基本单位');
  await upsertUnit(coal.id, 'KG', 'kg（千克）', 0.001, false, '1 kg = 0.001 t');

  // --- 柴油 ---
  const diesel = await prisma.energyType.upsert({
    where: { code: 'DIESEL' },
    update: {},
    create: {
      code: 'DIESEL',
      name: '柴油',
      standardUnit: 'L',
      tceFactorRef: 1.4571, // kgce/L（0号柴油参考值）
      isActive: true,
      sortOrder: 6,
    },
  });
  await upsertUnit(diesel.id, 'L', 'L（升）', 1, false, '柴油基本单位');
  // kg换算因柴油密度不同允许自定义
  await upsertUnit(diesel.id, 'KG', 'kg（千克）', 1.19, true, '参考密度 0.84 kg/L，企业可按实测调整');

  console.log('✅ 能源品类及单位换算写入完成');

  // ============================================================
  // 2. 初始管理员账号
  // 生产环境请立即修改密码！
  // ============================================================
  const passwordHash = await bcrypt.hash('Admin@2026!', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash,
      realName: '系统管理员',
      email: 'admin@example.com',
      isActive: true,
    },
  });

  console.log(`✅ 管理员账号已创建：${admin.username}`);
  console.log('⚠️  请在首次登录后立即修改默认密码！');

  // ============================================================
  // 3. 示例企业（用于开发联调）
  // ============================================================
  const demoCompany = await prisma.company.upsert({
    where: { unifiedCode: '91110000000000000X' },
    update: {},
    create: {
      name: '示例能源科技集团有限公司',
      shortName: '示例集团',
      industryCode: 'C26',
      industryName: '电气机械和器材制造业',
      unifiedCode: '91110000000000000X',
      contact: '张三',
      address: '北京市朝阳区示例路1号',
      gridRegion: 'NORTH',
      isActive: true,
    },
  });

  // 根节点组织单元（集团本部）
  const rootOrg = await prisma.orgUnit.upsert({
    where: {
      companyId_code: { companyId: demoCompany.id, code: 'HQ' },
    },
    update: {},
    create: {
      companyId: demoCompany.id,
      parentId: null,
      name: '集团本部',
      code: 'HQ',
      level: 'GROUP',
      isActive: true,
      sortOrder: 0,
    },
  });

  // 管理员 UserRole（以集团本部为数据范围）
  await prisma.userRole.upsert({
    where: {
      userId_roleCode_orgScopeId: {
        userId: admin.id,
        roleCode: 'ADMIN',
        orgScopeId: rootOrg.id,
      },
    },
    update: {},
    create: {
      userId: admin.id,
      roleCode: 'ADMIN',
      orgScopeId: rootOrg.id,
    },
  });

  console.log(`✅ 示例企业及根组织已创建：${demoCompany.name}`);
  console.log('🎉 种子数据写入完成！');
}

/**
 * 辅助函数：upsert 单位换算配置
 */
async function upsertUnit(
  energyTypeId: string,
  unitCode: string,
  unitName: string,
  toStandardFactor: number,
  isCustomFactor: boolean,
  description: string,
) {
  return prisma.unitConversion.upsert({
    where: { energyTypeId_unitCode: { energyTypeId, unitCode } },
    update: {},
    create: {
      energyTypeId,
      unitCode,
      unitName,
      toStandardFactor,
      isCustomFactor,
      description,
      isActive: true,
    },
  });
}

main()
  .catch((e) => {
    console.error('❌ 种子数据写入失败：', e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
