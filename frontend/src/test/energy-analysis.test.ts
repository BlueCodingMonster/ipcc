// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import axios from 'axios';

const BACKEND_URL = 'http://127.0.0.1:3000/api';

describe('Production Value & Energy Analysis API integration tests', () => {
  let token = '';
  let headers = {};
  let orgUnitId = '';
  let productionValueId = '';

  beforeAll(async () => {
    // 1. 登录管理员账户
    const loginRes = await axios.post(`${BACKEND_URL}/auth/login`, {
      username: 'admin',
      password: 'Admin@2026!',
    });
    token = loginRes.data.data.token;
    headers = { Authorization: `Bearer ${token}` };

    // 2. 获取默认组织架构根节点
    const orgRes = await axios.get(`${BACKEND_URL}/org-units`, { headers });
    orgUnitId = orgRes.data.data[0].id; // 集团根节点 ID

    // 3. 清理可能已存在的冲突测试数据 (2026-05)
    const listRes = await axios.get(
      `${BACKEND_URL}/production-values?orgUnitId=${orgUnitId}&periodType=MONTHLY`,
      { headers }
    );
    if (listRes.data.code === 0 && Array.isArray(listRes.data.data)) {
      const existing = listRes.data.data.find((p: any) => p.period === '2026-05');
      if (existing) {
        await axios.delete(`${BACKEND_URL}/production-values/${existing.id}`, { headers });
      }
    }
  });

  it('should successfully CRUD and audit production values', async () => {
    // 1. 新增产值数据 (120万元)
    const createRes = await axios.post(
      `${BACKEND_URL}/production-values`,
      {
        orgUnitId,
        periodType: 'MONTHLY',
        period: '2026-05',
        value: 120.0,
        productType: '测试新能源电池',
        remarks: '测试申报万元产值',
      },
      { headers }
    );

    expect(createRes.data.code).toBe(0);
    productionValueId = createRes.data.data.id;
    expect(productionValueId).toBeDefined();
    expect(createRes.data.data.value).toBe(120.0);
    expect(createRes.data.data.status).toBe('PENDING');

    // 2. 查询列表验证
    const listRes = await axios.get(
      `${BACKEND_URL}/production-values?orgUnitId=${orgUnitId}&periodType=MONTHLY`,
      { headers }
    );
    expect(listRes.data.code).toBe(0);
    const found = listRes.data.data.find((p: any) => p.id === productionValueId);
    expect(found).toBeDefined();

    // 3. 修改产值
    const updateRes = await axios.put(
      `${BACKEND_URL}/production-values/${productionValueId}`,
      {
        value: 150.0,
      },
      { headers }
    );
    expect(updateRes.data.code).toBe(0);
    expect(updateRes.data.data.value).toBe(150.0);
    expect(updateRes.data.data.status).toBe('PENDING'); // 编辑后重新变为待审核

    // 4. 审核产值
    const auditRes = await axios.post(
      `${BACKEND_URL}/production-values/${productionValueId}/audit`,
      {
        status: 'CONFIRMED',
        remarks: '同意发布产值数据',
      },
      { headers }
    );
    expect(auditRes.data.code).toBe(0);
    expect(auditRes.data.data.status).toBe('CONFIRMED');
  });

  it('should return statistical aggregates for energy-analysis endpoints', async () => {
    // 1. 测试 overview 汇总指标
    const overviewRes = await axios.get(
      `${BACKEND_URL}/energy-analysis/overview?orgUnitId=${orgUnitId}&periodType=MONTHLY&period=2026-05`,
      { headers }
    );
    expect(overviewRes.data.code).toBe(0);
    const metrics = overviewRes.data.data;
    expect(metrics).toHaveProperty('totalTce');
    expect(metrics).toHaveProperty('yearTce');
    expect(metrics).toHaveProperty('intensity');
    expect(metrics).toHaveProperty('completeness');
    expect(metrics.totalProductionValue).toBe(150.0); // 应该匹配审核过的 150.0 万元产值

    // 2. 测试 trend 趋势分析接口
    const trendRes = await axios.get(
      `${BACKEND_URL}/energy-analysis/trend?orgUnitId=${orgUnitId}&periodType=MONTHLY&period=2026-05`,
      { headers }
    );
    expect(trendRes.data.code).toBe(0);
    expect(Array.isArray(trendRes.data.data)).toBe(true);

    // 3. 测试 structure 占比结构接口
    const structureRes = await axios.get(
      `${BACKEND_URL}/energy-analysis/structure?orgUnitId=${orgUnitId}&periodType=MONTHLY&period=2026-05`,
      { headers }
    );
    expect(structureRes.data.code).toBe(0);
    expect(Array.isArray(structureRes.data.data)).toBe(true);

    // 4. 测试 ranking 排行接口
    const rankingRes = await axios.get(
      `${BACKEND_URL}/energy-analysis/ranking?orgUnitId=${orgUnitId}&periodType=MONTHLY&period=2026-05`,
      { headers }
    );
    expect(rankingRes.data.code).toBe(0);
    expect(Array.isArray(rankingRes.data.data)).toBe(true);
  });

  it('should clean up test data', async () => {
    // 删除新增的产值记录
    const deleteRes = await axios.delete(`${BACKEND_URL}/production-values/${productionValueId}`, { headers });
    expect(deleteRes.data.code).toBe(0);
  });
});
