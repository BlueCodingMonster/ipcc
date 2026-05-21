// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import axios from 'axios';

const BACKEND_URL = 'http://127.0.0.1:3000/api';

describe('Alert Rules & Records End-to-End Flow integration tests', () => {
  let token = '';
  let headers = {};
  let orgUnitId = '';
  let elecTypeId = '';
  let kwhUnitId = '';
  let measurePointId = '';
  let ruleId = '';
  let alertRecordId = '';

  beforeAll(async () => {
    // 1. 登录管理员账户
    const loginRes = await axios.post(`${BACKEND_URL}/auth/login`, {
      username: 'admin',
      password: 'Admin@2026!',
    });
    token = loginRes.data.data.token;
    headers = { Authorization: `Bearer ${token}` };

    // 2. 获取组织架构根节点
    const orgRes = await axios.get(`${BACKEND_URL}/org-units`, { headers });
    orgUnitId = orgRes.data.data[0].id; // 集团本部 ID

    // 3. 获取能源品类 ELEC
    const energyTypesRes = await axios.get(`${BACKEND_URL}/energy-types`, { headers });
    const elec = energyTypesRes.data.data.find((t: any) => t.code === 'ELEC');
    elecTypeId = elec.id;
    
    // 获取 kWh 单位 ID（通常是 standardUnitId，若为 electricity，一般 inputUnitId 可以用 kW/kWh 等，这里直接找 kWh 的单位）
    const kwhUnit = elec.unitConversions.find((u: any) => u.unitCode === 'KWH') || elec.unitConversions[0];
    kwhUnitId = kwhUnit.id;

    // 4. 清理旧有的该组织和能耗品类的规则，确保幂等
    const existingRulesRes = await axios.get(`${BACKEND_URL}/alert-rules?orgUnitId=${orgUnitId}`, { headers });
    const matchRule = existingRulesRes.data.data.find((r: any) => r.energyTypeId === elecTypeId);
    if (matchRule) {
      await axios.delete(`${BACKEND_URL}/alert-rules/${matchRule.id}`, { headers });
    }
  });

  afterAll(async () => {
    // 清理创建的规则和计量点
    if (ruleId) {
      try {
        await axios.delete(`${BACKEND_URL}/alert-rules/${ruleId}`, { headers });
      } catch (e) {
        // 忽略删除失败
      }
    }
    if (measurePointId) {
      try {
        await axios.delete(`${BACKEND_URL}/measure-points/${measurePointId}`, { headers });
      } catch (e) {
        // 忽略删除失败
      }
    }
  });

  it('should create an alert rule successfully', async () => {
    const createRes = await axios.post(
      `${BACKEND_URL}/alert-rules`,
      {
        orgUnitId,
        energyTypeId: elecTypeId,
        thresholdIncrease: 2.0, // 突增 2 倍以上告警
        thresholdDecrease: 0.5, // 突降低于 50% 告警
        isActive: true,
      },
      { headers }
    );

    expect(createRes.data.code).toBe(0);
    ruleId = createRes.data.data.id;
    expect(ruleId).toBeDefined();
    expect(createRes.data.data.thresholdIncrease).toBe(2.0);
    expect(createRes.data.data.isActive).toBe(true);
  });

  it('should trigger warning when energy record exceeds threshold', async () => {
    // 1. 创建监测用计量点
    const code = `MP-ALERT-TEST-${Date.now()}`;
    const mpRes = await axios.post(
      `${BACKEND_URL}/measure-points`,
      {
        orgUnitId,
        energyTypeId: elecTypeId,
        inputUnitId: kwhUnitId,
        code,
        name: '预警测试计量表',
        isMainMeter: true,
        dataSource: 'MANUAL',
        collectCycle: 'MONTHLY',
        meterId: 'MET-ALERT-123',
        installDate: new Date().toISOString(),
        remarks: '预警测试电表',
      },
      { headers }
    );
    expect(mpRes.data.code).toBe(0);
    measurePointId = mpRes.data.data.id;

    // 2. 模拟申报上月 (2026-04) 历史正常数据：100 kWh
    const histRecordRes = await axios.post(
      `${BACKEND_URL}/energy-records`,
      {
        measurePointId,
        periodType: 'MONTHLY',
        period: '2026-04',
        rawValue: 100,
        remarks: '历史基准数据 100 kWh',
      },
      { headers }
    );
    expect(histRecordRes.data.code).toBe(0);
    const histRecordId = histRecordRes.data.data.id;

    // 3. 审核通过上月数据，使其进入 EnergyStats
    const histAuditRes = await axios.post(
      `${BACKEND_URL}/energy-records/${histRecordId}/audit`,
      {
        status: 'CONFIRMED',
        remarks: '审核通过历史基准数据',
      },
      { headers }
    );
    expect(histAuditRes.data.code).toBe(0);

    // 4. 模拟申报本月 (2026-05) 异常突增数据：300 kWh (历史均值是 100 kWh，300 kWh 已经是 3 倍，触发了设定的 2.0 倍阈值)
    const anomalyRecordRes = await axios.post(
      `${BACKEND_URL}/energy-records`,
      {
        measurePointId,
        periodType: 'MONTHLY',
        period: '2026-05',
        rawValue: 300,
        remarks: '异常突增数据 300 kWh',
      },
      { headers }
    );
    expect(anomalyRecordRes.data.code).toBe(0);
    const anomalyRecordId = anomalyRecordRes.data.data.id;

    // 5. 审核通过本月数据，自动触发预警计算
    const anomalyAuditRes = await axios.post(
      `${BACKEND_URL}/energy-records/${anomalyRecordId}/audit`,
      {
        status: 'CONFIRMED',
        remarks: '审核通过异常数据，触发预警规则',
      },
      { headers }
    );
    expect(anomalyAuditRes.data.code).toBe(0);

    // 6. 获取预警消息记录并校验是否生成了告警消息
    const recordsRes = await axios.get(
      `${BACKEND_URL}/alert-records?orgUnitId=${orgUnitId}&status=OPEN`,
      { headers }
    );
    expect(recordsRes.data.code).toBe(0);
    const alerts = recordsRes.data.data;
    
    // 验证确实产生了一条匹配我们配置的规则的 CRITICAL 级别告警
    const matchedAlert = alerts.find((a: any) => a.ruleId === ruleId);
    expect(matchedAlert).toBeDefined();
    expect(matchedAlert.level).toBe('CRITICAL');
    expect(matchedAlert.status).toBe('OPEN');
    expect(matchedAlert.description).toContain('能耗发生异常突增');

    alertRecordId = matchedAlert.id;
  });

  it('should successfully handle and resolve alert record', async () => {
    // 1. 处理并将告警状态标记为 CLOSED，并写入排查日志
    const handleRes = await axios.post(
      `${BACKEND_URL}/alert-records/${alertRecordId}/handle`,
      {
        status: 'CLOSED',
        handleNote: '经核实，为本月新设产线投产测试导致能耗上升，数据属实，现关闭报警。',
      },
      { headers }
    );

    expect(handleRes.data.code).toBe(0);
    expect(handleRes.data.data.status).toBe('CLOSED');
    expect(handleRes.data.data.handleNote).toContain('投产测试导致能耗上升');

    // 2. 重新拉取记录，确认状态已经是已关闭
    const detailRecordsRes = await axios.get(
      `${BACKEND_URL}/alert-records?orgUnitId=${orgUnitId}`,
      { headers }
    );
    const updatedAlert = detailRecordsRes.data.data.find((a: any) => a.id === alertRecordId);
    expect(updatedAlert).toBeDefined();
    expect(updatedAlert.status).toBe('CLOSED');
    expect(updatedAlert.handledBy).toBeDefined();
  });
});
