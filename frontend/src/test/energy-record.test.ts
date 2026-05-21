// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import axios from 'axios';

const BACKEND_URL = 'http://127.0.0.1:3000/api';

describe('Energy Record & Measure Point API integration tests', () => {
  let token = '';
  let headers = {};
  let companyId = '';
  let orgUnitId = '';
  let elecTypeId = '';
  let mwhUnitId = '';
  let measurePointId = '';
  let energyRecordId = '';

  beforeAll(async () => {
    // 1. 登录管理员账户
    const loginRes = await axios.post(`${BACKEND_URL}/auth/login`, {
      username: 'admin',
      password: 'Admin@2026!',
    });
    token = loginRes.data.data.token;
    headers = { Authorization: `Bearer ${token}` };

    // 2. 获取默认企业及组织架构根节点
    const companiesRes = await axios.get(`${BACKEND_URL}/companies`, { headers });
    companyId = companiesRes.data.data.id;

    const orgRes = await axios.get(`${BACKEND_URL}/org-units`, { headers });
    orgUnitId = orgRes.data.data[0].id; // 集团本部 ID

    // 3. 获取能源品类 ELEC 及其 MWH 输入单位
    const energyTypesRes = await axios.get(`${BACKEND_URL}/energy-types`, { headers });
    const elec = energyTypesRes.data.data.find((t: any) => t.code === 'ELEC');
    elecTypeId = elec.id;
    const mwhUnit = elec.unitConversions.find((u: any) => u.unitCode === 'MWH');
    mwhUnitId = mwhUnit.id;
  });

  it('should successfully CRUD a measure point', async () => {
    const code = `MP-TEST-${Date.now()}`;
    const name = '测试用电量表';

    // 1. 创建计量点
    const createRes = await axios.post(
      `${BACKEND_URL}/measure-points`,
      {
        orgUnitId,
        energyTypeId: elecTypeId,
        inputUnitId: mwhUnitId,
        code,
        name,
        isMainMeter: true,
        dataSource: 'MANUAL',
        collectCycle: 'DAILY',
        meterId: 'MET-TEST-123',
        installDate: new Date().toISOString(),
        remarks: '测试创建计量点',
      },
      { headers }
    );

    expect(createRes.data.code).toBe(0);
    measurePointId = createRes.data.data.id;
    expect(measurePointId).toBeDefined();
    expect(createRes.data.data.code).toBe(code);

    // 2. 查询计量点详情
    const detailRes = await axios.get(`${BACKEND_URL}/measure-points/${measurePointId}`, { headers });
    expect(detailRes.data.code).toBe(0);
    expect(detailRes.data.data.name).toBe(name);

    // 3. 修改计量点
    const updateRes = await axios.put(
      `${BACKEND_URL}/measure-points/${measurePointId}`,
      {
        name: '修改后的测试电表',
      },
      { headers }
    );
    expect(updateRes.data.code).toBe(0);
    expect(updateRes.data.data.name).toBe('修改后的测试电表');
  });

  it('should successfully declare, correct, and audit energy records', async () => {
    // 1. 申报能耗：10 MWh
    const declareRes = await axios.post(
      `${BACKEND_URL}/energy-records`,
      {
        measurePointId,
        periodType: 'DAILY',
        period: '2026-05-20',
        rawValue: 10,
        remarks: '申报电量 10 MWh',
      },
      { headers }
    );

    expect(declareRes.data.code).toBe(0);
    energyRecordId = declareRes.data.data.id;
    expect(energyRecordId).toBeDefined();

    // 验证自动转换
    // ELEC standardUnit = kWh, toStandardFactor = 1000
    // ELEC tceFactorRef = 0.1229 kgce/kWh
    // value = 10 * 1000 = 10000 kWh
    // tceValue = 10000 * 0.1229 / 1000 = 1.229 tce
    expect(declareRes.data.data.value).toBe(10000);
    expect(declareRes.data.data.rawUnit).toBe('MWH');
    expect(declareRes.data.data.unit).toBe('kWh');
    expect(declareRes.data.data.tceValue).toBeCloseTo(1.229, 4);
    expect(declareRes.data.data.status).toBe('PENDING');

    // 2. 修正数据：修改为 15 MWh
    const correctRes = await axios.put(
      `${BACKEND_URL}/energy-records/${energyRecordId}/correct`,
      {
        rawValue: 15,
        reason: '抄表误差修正，实际电量应为 15 MWh',
      },
      { headers }
    );

    expect(correctRes.data.code).toBe(0);
    // value = 15000 kWh, tceValue = 1.8435 tce
    expect(correctRes.data.data.value).toBe(15000);
    expect(correctRes.data.data.tceValue).toBeCloseTo(1.8435, 4);
    expect(correctRes.data.data.status).toBe('PENDING');

    // 3. 审核通过能耗数据
    const auditRes = await axios.post(
      `${BACKEND_URL}/energy-records/${energyRecordId}/audit`,
      {
        status: 'CONFIRMED',
        remarks: '审核通过',
      },
      { headers }
    );

    expect(auditRes.data.code).toBe(0);
    expect(auditRes.data.data.status).toBe('CONFIRMED');

    // 4. 验证能耗聚合缓存（EnergyStats）是否已建立
    const statsRes = await axios.get(
      `${BACKEND_URL}/energy-records?orgUnitId=${orgUnitId}&energyTypeId=${elecTypeId}&periodType=DAILY&period=2026-05-20&status=CONFIRMED`,
      { headers }
    );
    expect(statsRes.data.code).toBe(0);
    const confirmedRecord = statsRes.data.data.find((r: any) => r.id === energyRecordId);
    expect(confirmedRecord).toBeDefined();

    // 5. 查看审计日志
    const logRes = await axios.get(`${BACKEND_URL}/energy-records/${energyRecordId}`, { headers });
    expect(logRes.data.code).toBe(0);
    expect(logRes.data.data.correctionLogs).toBeDefined();
    expect(logRes.data.data.correctionLogs.length).toBe(1);
    expect(logRes.data.data.correctionLogs[0].reason).toContain('抄表误差修正');

    // 6. 作废该记录
    const voidRes = await axios.delete(
      `${BACKEND_URL}/energy-records/${energyRecordId}?reason=测试流程作废`,
      { headers }
    );
    expect(voidRes.data.code).toBe(0);

    // 7. 删除计量点前校验：应抛出错误（因为虽作废但仍有记录关联）
    try {
      await axios.delete(`${BACKEND_URL}/measure-points/${measurePointId}`, { headers });
      throw new Error('Should not allow deleting a measure point with records');
    } catch (err: any) {
      expect(err.response.status).toBe(400);
      expect(err.response.data.message).toContain('associated with energy records');
    }
  });
});
