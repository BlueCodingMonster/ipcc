import React, { useState } from 'react';
import {
  Layout, Card, Tree, Table, Button, Select, DatePicker, Space, Typography, Tag, Spin, Empty, Row, Col, Statistic, Switch, Alert,
} from 'antd';
import { SearchOutlined, DashboardOutlined, MenuUnfoldOutlined, MenuFoldOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import request from '../../../utils/request';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
  children?: OrgNode[];
}

interface CalcItem {
  orgUnitName: string;
  energyType: { id: string; code: string; name: string; standardUnit: string };
  totalValue: number;
  standardUnit: string;
  emissionFactor: number | null;
  factorUnit: string | null;
  factorSource: string | null;
  co2Kg: number;
  co2Ton: number;
  hasFactor: boolean;
}

interface CalcResult {
  items: CalcItem[];
  totalCO2: number;
  orgUnit: string;
  period: string;
  periodType: string;
}

const CarbonAccounting: React.FC = () => {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [period, setPeriod] = useState<dayjs.Dayjs>(dayjs());
  const [includeChildren, setIncludeChildren] = useState(true);
  const [siderBroken, setSiderBroken] = useState(false);
  const [searchTrigger, setSearchTrigger] = useState(0);

  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  const treeData = orgUnits;

  const periodStr = periodType === 'YEARLY' ? period.format('YYYY') : period.format('YYYY-MM');

  const { data: calcResult, isLoading, isFetching } = useQuery<CalcResult>({
    queryKey: ['carbonCalculate', selectedOrgId, periodType, periodStr, includeChildren, searchTrigger],
    queryFn: async () => {
      const params: any = {
        orgUnitId: selectedOrgId,
        periodType,
        period: periodStr,
        includeChildren: includeChildren ? 'true' : 'false',
      };
      return (await request.get('/carbon/calculate', { params })) as any;
    },
    enabled: !!selectedOrgId && searchTrigger > 0,
  });

  const handleCalculate = () => {
    if (!selectedOrgId) return;
    setSearchTrigger((n) => n + 1);
  };

  const handleTreeSelect = (keys: React.Key[]) => {
    if (keys.length > 0) {
      setSelectedOrgId(keys[0] as string);
      const found = findTreeOrg(treeData, keys[0] as string);
      setSelectedOrgName(found?.name || '');
    } else {
      setSelectedOrgId(null);
      setSelectedOrgName('');
    }
  };

  const columns = [
    { title: '组织单元', dataIndex: 'orgUnitName', width: 140 },
    { title: '能源品类', dataIndex: ['energyType', 'name'], width: 100 },
    { title: '消耗量', dataIndex: 'totalValue', width: 120, render: (v: number) => v.toFixed(2) },
    { title: '单位', dataIndex: 'standardUnit', width: 80 },
    {
      title: '排放因子', dataIndex: 'emissionFactor', width: 120,
      render: (v: number | null) => v != null ? v.toFixed(4) : '-',
    },
    { title: '因子单位', dataIndex: 'factorUnit', width: 100, render: (v: string | null) => v || '-' },
    { title: '因子来源', dataIndex: 'factorSource', width: 120, render: (v: string | null) => v || '-' },
    {
      title: 'CO₂ (kg)', dataIndex: 'co2Kg', width: 120,
      render: (v: number) => v.toFixed(2),
    },
    {
      title: 'CO₂ (t)', dataIndex: 'co2Ton', width: 120,
      render: (v: number) => v.toFixed(4),
    },
    {
      title: '状态', dataIndex: 'hasFactor', width: 80,
      render: (v: boolean) => v ? <Tag color="green">有因子</Tag> : <Tag color="orange">缺因子</Tag>,
    },
  ];

  const totalCO2 = calcResult?.totalCO2 ?? 0;
  const missingFactorCount = calcResult?.items.filter((item) => !item.hasFactor).length ?? 0;

  return (
    <Layout style={{ minHeight: '100%', background: 'transparent' }}>
      <Sider
        width={260}
        theme="light"
        breakpoint="lg"
        collapsedWidth={0}
        onBreakpoint={(broken) => setSiderBroken(broken)}
        trigger={null}
        className="glass-panel"
        style={{ padding: '24px 16px', marginRight: '20px' }}
      >
        <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
          {siderBroken && (
            <Button type="text" icon={<MenuUnfoldOutlined />} onClick={() => setSiderBroken(false)} style={{ marginRight: 8 }} />
          )}
          <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>组织架构核算边界</span>
        </div>
        <div style={{ overflow: 'auto' }}>
          {treeData.length > 0 ? (
            <Tree
              treeData={treeData as any}
              fieldNames={{ title: 'name', key: 'id', children: 'children' }}
              onSelect={handleTreeSelect}
              defaultExpandAll
              style={{ background: 'transparent' }}
            />
          ) : (
            <Empty description="暂无组织数据" />
          )}
        </div>
      </Sider>
      <Content style={{ background: 'transparent', overflow: 'auto' }}>
        <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }} className="animate-fade-in">
          {siderBroken && <Button icon={<MenuFoldOutlined />} onClick={() => setSiderBroken(false)} />}
          <div style={{
            width: 32,
            height: 32,
            borderRadius: '8px',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(59, 130, 246, 0.1) 100%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}>
            <DashboardOutlined style={{ fontSize: '16px', color: '#10B981' }} />
          </div>
          <span style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            碳排放核算工作台
          </span>
          {selectedOrgName && <Tag color="success" style={{ borderRadius: '12px', border: 'none', background: 'rgba(16, 185, 129, 0.08)', color: '#059669', fontWeight: 600 }}>{selectedOrgName}</Tag>}
        </div>

        <Card style={{ marginBottom: 24 }} className="glass-panel animate-fade-in">
          <Space wrap size="middle">
            <Space>
              <Text strong style={{ color: '#475569' }}>周期类型:</Text>
              <Select value={periodType} onChange={(v) => { setPeriodType(v); setPeriod(dayjs()); }} style={{ width: 100 }}>
                <Select.Option value="MONTHLY">月度</Select.Option>
                <Select.Option value="YEARLY">年度</Select.Option>
              </Select>
            </Space>
            <Space>
              <Text strong style={{ color: '#475569' }}>周期:</Text>
              <DatePicker
                picker={periodType === 'YEARLY' ? 'year' : 'month'}
                value={period}
                onChange={(d) => setPeriod(d || dayjs())}
              />
            </Space>
            <Space>
              <Text strong style={{ color: '#475569' }}>含子组织:</Text>
              <Switch checked={includeChildren} onChange={setIncludeChildren} />
            </Space>
            <Button type="primary" icon={<SearchOutlined />} onClick={handleCalculate} loading={isFetching} style={{ height: '40px' }}>
              核算
            </Button>
          </Space>
        </Card>

        {searchTrigger > 0 && (
          <div className="animate-fade-in-up">
            {calcResult && (
              <Row gutter={16} style={{ marginBottom: 24 }}>
                <Col xs={12} sm={6}>
                  <Card bordered={false} className="glass-card-emerald">
                    <Statistic
                      title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>总碳排放</span>}
                      value={totalCO2}
                      precision={4}
                      valueStyle={{ color: '#EF4444', fontSize: '22px' }}
                      className="number-font"
                      suffix={<span style={{ fontSize: '12px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>tCO₂</span>}
                    />
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card bordered={false} className="glass-card-blue">
                    <Statistic
                      title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>核算条目</span>}
                      value={calcResult.items.length}
                      valueStyle={{ color: '#0F172A', fontSize: '22px' }}
                      className="number-font"
                      suffix={<span style={{ fontSize: '12px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>条</span>}
                    />
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card bordered={false} className="glass-card-emerald">
                    <Statistic
                      title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>缺因子条目</span>}
                      value={missingFactorCount}
                      valueStyle={{ color: missingFactorCount > 0 ? '#F59E0B' : '#10B981', fontSize: '22px' }}
                      className="number-font"
                      suffix={<span style={{ fontSize: '12px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>条</span>}
                    />
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card bordered={false} className="glass-card-blue">
                    <Statistic
                      title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>核算主体单元</span>}
                      value={orgUnits.find(u => u.id === selectedOrgId)?.name || calcResult.orgUnit}
                      formatter={(val) => <span style={{ fontSize: '16px', fontWeight: 700, color: '#334155' }}>{val}</span>}
                    />
                  </Card>
                </Col>
              </Row>
            )}

            {missingFactorCount > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 24, background: 'rgba(245, 158, 11, 0.04)', borderColor: 'rgba(245, 158, 11, 0.15)', borderRadius: '8px' }}
                message={`系统提示：有 ${missingFactorCount} 条数据缺少排放因子，请前往"排放因子管理"页面补充对应能源介质和年份的因子数值以计算正确结果。`}
              />
            )}

            <Card className="glass-panel" bordered={false}>
              <Spin spinning={isLoading}>
                {calcResult && calcResult.items.length === 0 ? (
                  <Empty description="该周期内此组织边界下无可用能耗数据，无法开展碳核算。" />
                ) : (
                  <Table
                    rowKey={(r, i) => `${r.orgUnitName}-${r.energyType.id}-${i}`}
                    columns={columns}
                    dataSource={calcResult?.items || []}
                    loading={isLoading}
                    scroll={{ x: 'max-content' }}
                    summary={() => {
                      if (!calcResult?.items.length) return null;
                      return (
                        <Table.Summary.Row>
                          <Table.Summary.Cell index={0} colSpan={7}>
                            <Text strong>全范围核算合计</Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={1}>
                            <Text strong style={{ color: '#0F172A' }}>{calcResult.items.reduce((s, i) => s + i.co2Kg, 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={2}>
                            <Text strong style={{ color: '#EF4444' }}>{totalCO2.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</Text>
                          </Table.Summary.Cell>
                          <Table.Summary.Cell index={3} />
                        </Table.Summary.Row>
                      );
                    }}
                  />
                )}
              </Spin>
            </Card>
          </div>
        )}

        {searchTrigger === 0 && (
          <Card className="glass-panel" bordered={false}>
            <Empty description="请在左侧组织架构树选择节点，并点击上方核算按钮生成企业温室气体排放报告" style={{ padding: '40px 0' }} />
          </Card>
        )}
      </Content>
    </Layout>
  );
};

function findTreeOrg(nodes: OrgNode[], id: string): OrgNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children) {
      const found = findTreeOrg(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

export default CarbonAccounting;
