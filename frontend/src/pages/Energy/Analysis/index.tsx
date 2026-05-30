import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Row,
  Col,
  Select,
  DatePicker,
  Tabs,
  Table,
  Statistic,
  Typography,
  Space,
  Empty,
  Spin,
  Tag,
  Radio,
} from 'antd';
import {
  BarChartOutlined,
  PieChartOutlined,
  PercentageOutlined,
  CompassOutlined,
  CalendarOutlined,
  ClusterOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import ReactECharts from 'echarts-for-react';
import request from '../../../utils/request';
import dayjs from 'dayjs';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
}

interface OverviewMetrics {
  totalTce: number;
  yearTce: number;
  intensity: number | null;
  yoyTceChange: number | null;
  momTceChange: number | null;
  completeness: number;
  totalProductionValue: number;
}

interface StructureItem {
  energyTypeId: string;
  energyTypeName: string;
  currentTce: number;
  lastYearTce: number;
  currentValue: number;
  lastYearValue: number;
  unit: string;
}

interface RankingItem {
  orgUnitId: string;
  orgUnitName: string;
  totalTce: number;
  totalProductionValue?: number;
}

const EnergyAnalysis: React.FC = () => {
  // 过滤状态
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [period, setPeriod] = useState<dayjs.Dayjs>(dayjs());
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [activeTab, setActiveTab] = useState<string>('1');
  const [siderBroken, setSiderBroken] = useState(false);

  // 1. 查询所有组织
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units/flat'],
    queryFn: async () => {
      const res: any = await request.get('/org-units');
      const flatList: OrgNode[] = [];
      const traverse = (nodes: any[]) => {
        nodes.forEach((n) => {
          flatList.push({ id: n.id, name: n.name, level: n.level, parentId: n.parentId });
          if (n.children && n.children.length > 0) {
            traverse(n.children);
          }
        });
      };
      traverse(res || []);
      return flatList;
    },
  });

  useEffect(() => {
    if (orgUnits.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgUnits[0].id);
    }
  }, [orgUnits, selectedOrgId]);

  const periodStr = periodType === 'MONTHLY' ? period.format('YYYY-MM') : period.format('YYYY');

  // 2. 查询核心汇总指标
  const { data: overview, isLoading: isOverviewLoading } = useQuery<OverviewMetrics>({
    queryKey: ['/energy-analysis/overview', selectedOrgId, periodType, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/overview', {
        params: { orgUnitId: selectedOrgId, periodType, period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 3. 查询能源结构数据 (表格与饼图)
  const { data: structureData = [], isLoading: isStructureLoading } = useQuery<StructureItem[]>({
    queryKey: ['/energy-analysis/structure', selectedOrgId, periodType, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/structure', {
        params: { orgUnitId: selectedOrgId, periodType, period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 4. 查询用能排行数据
  const { data: rankingData = [], isLoading: isRankingLoading } = useQuery<RankingItem[]>({
    queryKey: ['/energy-analysis/ranking', selectedOrgId, periodType, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/ranking', {
        params: { orgUnitId: selectedOrgId, periodType, period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // TAB 1: 饼图配置 (优化配色与视觉厚度)
  const getPieOption = () => {
    const data = structureData.map((item) => ({
      name: item.energyTypeName,
      value: parseFloat(item.currentTce.toFixed(2)),
    })).filter((item) => item.value > 0);

    return {
      title: {
        text: '消费能源结构占比 (折标煤 tce)',
        left: 'center',
        top: 10,
        textStyle: { fontSize: 13, color: '#334155', fontWeight: 600, fontFamily: 'Plus Jakarta Sans' }
      },
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderWidth: 0,
        shadowBlur: 15,
        shadowColor: 'rgba(0, 0, 0, 0.08)',
        borderRadius: 8,
        textStyle: { color: '#334155', fontFamily: 'Inter', fontSize: 12 },
        padding: [10, 14],
        formatter: '{b}: <span style="font-weight: 600; margin-left: 8px;">{c} tce</span> ({d}%)'
      },
      legend: {
        bottom: '5%',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 16,
        textStyle: { color: '#64748B', fontFamily: 'Inter' }
      },
      series: [
        {
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['50%', '48%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2
          },
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
              formatter: '{b}\n{d}%',
              color: '#334155'
            }
          },
          data,
        },
      ],
      color: ['#10B981', '#3B82F6', '#F59E0B', '#06B6D4', '#EC4899'],
    };
  };

  // TAB 2: 同比环比图配置 (优化条柱圆角与色彩渐变)
  const getCompareBarOption = () => {
    const categories = structureData.map((d) => d.energyTypeName);
    const currentData = structureData.map((d) => parseFloat(d.currentTce.toFixed(2)));
    const lastYearData = structureData.map((d) => parseFloat(d.lastYearTce.toFixed(2)));

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'none' },
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderWidth: 0,
        shadowBlur: 15,
        shadowColor: 'rgba(0, 0, 0, 0.08)',
        textStyle: { color: '#334155', fontFamily: 'Inter', fontSize: 12 },
        borderRadius: 8,
        padding: [10, 14],
      },
      legend: {
        data: ['本期能耗', '去年同期'],
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#64748B', fontFamily: 'Inter' }
      },
      grid: { left: '3%', right: '8%', bottom: '12%', top: '8%', containLabel: true },
      xAxis: {
        type: 'value',
        name: 'tce',
        nameTextStyle: { color: '#94A3B8', fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: 'rgba(226, 232, 240, 0.6)' } },
        axisLabel: { color: '#94A3B8', fontFamily: 'Inter' },
        axisLine: { show: false },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'category',
        data: categories,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#64748B', fontFamily: 'Inter' }
      },
      series: [
        {
          name: '本期能耗',
          type: 'bar',
          barWidth: 12,
          itemStyle: {
            borderRadius: [0, 4, 4, 0],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 1, y2: 0,
              colorStops: [
                { offset: 0, color: '#10B981' },
                { offset: 1, color: '#059669' }
              ]
            }
          },
          data: currentData
        },
        {
          name: '去年同期',
          type: 'bar',
          barWidth: 12,
          itemStyle: {
            borderRadius: [0, 4, 4, 0],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 1, y2: 0,
              colorStops: [
                { offset: 0, color: '#3B82F6' },
                { offset: 1, color: '#60A5FA' }
              ]
            }
          },
          data: lastYearData
        },
      ],
    };
  };

  // TAB 3: 万元产值能耗对标排行
  const getIntensityBarOption = () => {
    const items = rankingData.map((r) => {
      const intensity = r.totalProductionValue && r.totalProductionValue > 0
        ? r.totalTce / r.totalProductionValue
        : 0;
      return {
        name: r.orgUnitName,
        value: parseFloat(intensity.toFixed(4)),
        hasProductionData: !!(r.totalProductionValue && r.totalProductionValue > 0),
      };
    }).sort((a, b) => b.value - a.value);

    return {
      title: {
        text: '下级组织万元产值能耗强度对标 (tce/万元)',
        left: 'center',
        top: 10,
        textStyle: { fontSize: 13, color: '#334155', fontWeight: 600, fontFamily: 'Plus Jakarta Sans' }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'none' },
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderWidth: 0,
        shadowBlur: 15,
        shadowColor: 'rgba(0, 0, 0, 0.08)',
        textStyle: { color: '#334155', fontFamily: 'Inter', fontSize: 12 },
        borderRadius: 8,
        padding: [10, 14],
        formatter: (params: any) => {
          const item = items[params[0].dataIndex];
          const suffix = item.hasProductionData ? '' : ' <span style="color:#EF4444; font-weight:600;">(缺产值)</span>';
          return `${params[0].name}: <span style="color:#F59E0B; font-weight: 700; margin-left:4px;">${params[0].value} tce/万元</span>${suffix}`;
        },
      },
      grid: { left: '4%', right: '4%', bottom: '15%', top: '20%', containLabel: true },
      xAxis: {
        type: 'category',
        data: items.map((i) => i.name),
        axisLabel: { interval: 0, rotate: 20, color: '#94A3B8', fontFamily: 'Inter' },
        axisLine: { show: false },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        name: 'tce/万元',
        nameTextStyle: { color: '#94A3B8', fontSize: 11 },
        splitLine: { lineStyle: { type: 'dashed', color: 'rgba(226, 232, 240, 0.6)' } },
        axisLabel: { color: '#94A3B8', fontFamily: 'Inter' },
        axisLine: { show: false },
        axisTick: { show: false }
      },
      series: [
        {
          name: '万元产值能耗',
          type: 'bar',
          barWidth: 16,
          itemStyle: {
            borderRadius: [4, 4, 0, 0],
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: '#F59E0B' },
                { offset: 1, color: '#D97706' }
              ]
            }
          },
          data: items.map((i) => i.value),
          markLine: {
            lineStyle: { color: '#EF4444', type: 'dashed', width: 1.5 },
            data: [{ type: 'average', name: '集团平均水平' }],
            label: {
              formatter: '平均: {c}',
              position: 'end',
              color: '#EF4444',
              backgroundColor: '#fff',
              padding: [2, 4],
              borderRadius: 3,
              borderWidth: 1,
              borderColor: '#FEE2E2',
              fontFamily: 'Inter',
              fontSize: 10
            },
          },
        },
      ],
    };
  };

  return (
    <Layout style={{ height: '100%', background: '#F8FAFC' }}>
      {/* 侧边组织单元导航 */}
      <Sider
        width={270}
        theme="light"
        breakpoint="lg"
        collapsedWidth={0}
        trigger={null}
        onBreakpoint={(broken) => setSiderBroken(broken)}
        className="glass-panel"
        style={{
          padding: '24px 16px',
          background: 'rgba(255, 255, 255, 0.8)',
          marginRight: '20px',
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <Space>
            <ClusterOutlined style={{ color: 'var(--primary-color)', fontSize: 16 }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>范围筛选面板</span>
          </Space>
        </div>

        <Space direction="vertical" style={{ width: '100%' }} size="large">
          <div>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>组织架构单元</Text>
            <Select
              value={selectedOrgId}
              onChange={(val) => setSelectedOrgId(val)}
              style={{ width: '100%' }}
              dropdownStyle={{ borderRadius: 8 }}
              placeholder="请选择组织单元"
              options={orgUnits.map((u) => ({ value: u.id, label: u.name }))}
            />
          </div>

          <div>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>分析周期分类</Text>
            <Radio.Group
              value={periodType}
              onChange={(e) => {
                setPeriodType(e.target.value);
                setPeriod(dayjs());
              }}
              buttonStyle="solid"
              style={{ width: '100%', display: 'flex' }}
            >
              <Radio.Button value="MONTHLY" style={{ flex: 1, textAlign: 'center' }}>月度</Radio.Button>
              <Radio.Button value="YEARLY" style={{ flex: 1, textAlign: 'center' }}>年度</Radio.Button>
            </Radio.Group>
          </div>

          <div>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>数据统计期间</Text>
            {periodType === 'YEARLY' ? (
              <DatePicker
                value={period}
                onChange={(val) => val && setPeriod(val)}
                picker="year"
                style={{ width: '100%' }}
                allowClear={false}
              />
            ) : (
              <DatePicker
                value={period}
                onChange={(val) => val && setPeriod(val)}
                picker="month"
                style={{ width: '100%' }}
                allowClear={false}
              />
            )}
          </div>
        </Space>
      </Sider>

      {/* 主展示区 */}
      <Content style={{ background: 'transparent', overflowY: 'auto' }}>
        <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }} className="animate-fade-in">
          <div>
            <h2 style={{ margin: 0, fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '20px' }}>
              {siderBroken && (<span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}><MenuUnfoldOutlined /></span>)}
              能耗多维统计与分析台账
            </h2>
            <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
              聚合本级与下属各级次组织已确认的能耗实物量，自动换算折标煤及万元产值能耗指标。
            </Text>
          </div>
          <Tag color="success" style={{ borderRadius: 20, padding: '2px 12px', fontSize: 12, border: 'none', background: 'rgba(16, 185, 129, 0.08)', color: '#059669', fontWeight: 500 }}>
            数据已锁定
          </Tag>
        </div>

        {/* 核心指标快览 */}
        <Row gutter={20} style={{ marginBottom: 24 }} className="animate-fade-in-up">
          <Col span={8}>
            <Card
              bordered={false}
              className="glass-card-blue"
              onClick={() => {}}
            >
              <Statistic
                title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>期间综合能耗消费总量</span>}
                value={overview?.totalTce || 0}
                precision={2}
                suffix={<span style={{ fontSize: 13, color: '#64748b', marginLeft: 4 }}>tce</span>}
                valueStyle={{ color: '#1e293b', fontSize: '24px' }}
                className="number-font"
              />
            </Card>
          </Col>

          <Col span={8}>
            <Card
              bordered={false}
              className="glass-card-blue"
              onClick={() => {}}
            >
              <Statistic
                title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>万元产值能耗强度指标</span>}
                value={overview?.intensity || 0}
                precision={4}
                suffix={<span style={{ fontSize: 13, color: '#64748b', marginLeft: 4 }}>tce/万元</span>}
                valueStyle={{ color: '#2563eb', fontSize: '24px' }}
                className="number-font"
              />
            </Card>
          </Col>

          <Col span={8}>
            <Card
              bordered={false}
              className="glass-card-emerald"
              onClick={() => {}}
            >
              <Statistic
                title={<span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>本自然年累计综合能耗</span>}
                value={overview?.yearTce || 0}
                precision={2}
                suffix={<span style={{ fontSize: 13, color: '#64748b', marginLeft: 4 }}>tce</span>}
                valueStyle={{ color: '#334155', fontSize: '24px' }}
                className="number-font"
              />
            </Card>
          </Col>
        </Row>

        {/* 核心内容 Tabs */}
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key)}
          type="card"
          tabBarStyle={{ marginBottom: 20 }}
          style={{
            background: '#fff',
            borderRadius: 8,
          }}
          items={[
            {
              key: '1',
              label: (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px' }}>
                  <PieChartOutlined /> 1. 能耗汇总统计
                </span>
              ),
              children: (
                <Row gutter={32} style={{ padding: '8px 0' }}>
                  <Col span={12}>
                    <Table
                      dataSource={structureData}
                      rowKey="energyTypeId"
                      pagination={false}
                      loading={isStructureLoading}
                      size="middle"
                      style={{
                        border: '1px solid #f0f0f0',
                        borderRadius: 8,
                        overflow: 'hidden'
                      }}
                      columns={[
                        {
                          title: '能源类型',
                          dataIndex: 'energyTypeName',
                          key: 'energyTypeName',
                          render: (text) => <Text style={{ fontWeight: 600, color: '#334155' }}>{text}</Text>
                        },
                        {
                          title: '本期实物消耗量',
                          dataIndex: 'currentValue',
                          key: 'currentValue',
                          render: (val: number, r: StructureItem) => `${val.toLocaleString()} ${r.unit}`,
                        },
                        {
                          title: '折标煤量',
                          dataIndex: 'currentTce',
                          key: 'currentTce',
                          align: 'right',
                          render: (val: number) => (
                            <span style={{
                              background: val > 0 ? '#eff6ff' : '#f8fafc',
                              color: val > 0 ? '#1e40af' : '#94a3b8',
                              padding: '4px 10px',
                              borderRadius: 12,
                              fontWeight: 600,
                              fontSize: 13
                            }}>
                              {val.toFixed(2)} tce
                            </span>
                          ),
                        },
                      ]}
                    />
                  </Col>
                  <Col span={12}>
                    <Card bordered style={{ borderRadius: 10, borderColor: '#f0f0f0' }}>
                      {structureData.some((d) => d.currentTce > 0) ? (
                        <ReactECharts option={getPieOption()} style={{ height: 320 }} />
                      ) : (
                        <Empty description="暂无标煤占比数据" style={{ padding: '60px 0' }} />
                      )}
                    </Card>
                  </Col>
                </Row>
              ),
            },
            {
              key: '2',
              label: (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px' }}>
                  <PercentageOutlined /> 2. 同比环比分析
                </span>
              ),
              children: (
                <Row gutter={32} style={{ padding: '8px 0' }}>
                  <Col span={12}>
                    <Card bordered style={{ borderRadius: 10, borderColor: '#f0f0f0' }}>
                      {structureData.some((d) => d.currentTce > 0 || d.lastYearTce > 0) ? (
                        <ReactECharts option={getCompareBarOption()} style={{ height: 350 }} />
                      ) : (
                        <Empty description="暂无同环比对比数据" style={{ padding: '60px 0' }} />
                      )}
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Table
                      dataSource={structureData}
                      rowKey="energyTypeId"
                      pagination={false}
                      loading={isStructureLoading}
                      size="middle"
                      style={{
                        border: '1px solid #f0f0f0',
                        borderRadius: 8,
                        overflow: 'hidden'
                      }}
                      columns={[
                        {
                          title: '能源类型',
                          dataIndex: 'energyTypeName',
                          key: 'energyTypeName',
                          render: (text) => <Text style={{ fontWeight: 600, color: '#334155' }}>{text}</Text>
                        },
                        {
                          title: '本期能耗 (tce)',
                          dataIndex: 'currentTce',
                          key: 'currentTce',
                          render: (val: number) => val.toFixed(2),
                        },
                        {
                          title: '去年同期 (tce)',
                          dataIndex: 'lastYearTce',
                          key: 'lastYearTce',
                          render: (val: number) => val.toFixed(2),
                        },
                        {
                          title: '同比增幅 (%)',
                          key: 'yoy',
                          align: 'right',
                          render: (_, r: StructureItem) => {
                            if (r.lastYearTce === 0) return '-';
                            const diff = ((r.currentTce - r.lastYearTce) / r.lastYearTce) * 100;
                            return diff >= 0 ? (
                              <Tag color="error" style={{ borderRadius: 12, fontWeight: 500 }}>
                                +{diff.toFixed(1)}%
                              </Tag>
                            ) : (
                              <Tag color="success" style={{ borderRadius: 12, fontWeight: 500 }}>
                                {diff.toFixed(1)}%
                              </Tag>
                            );
                          },
                        },
                      ]}
                    />
                  </Col>
                </Row>
              ),
            },
            {
              key: '3',
              label: (
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px' }}>
                  <CompassOutlined /> 3. 万元产值能耗对标
                </span>
              ),
              children: (
                <Row gutter={32} style={{ padding: '8px 0' }}>
                  <Col span={12}>
                    <Card bordered style={{ borderRadius: 10, borderColor: '#f0f0f0' }}>
                      {rankingData.length > 0 ? (
                        <ReactECharts option={getIntensityBarOption()} style={{ height: 350 }} />
                      ) : (
                        <Empty description="暂无下级万元产值能耗数据" style={{ padding: '60px 0' }} />
                      )}
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Card
                      title={<span style={{ color: '#1e293b', fontWeight: 600 }}>万元产值能耗指标解析</span>}
                      bordered
                      style={{
                        borderRadius: 10,
                        borderColor: '#f0f0f0',
                        background: '#FAFBFD',
                        height: '100%'
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13, color: '#475569' }}>
                        <div>
                          <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>核心算法口径：</Text>
                          <pre style={{
                            background: '#F1F5F9',
                            border: '1px solid #e2e8f0',
                            padding: '10px 14px',
                            borderRadius: 6,
                            color: '#0f172a',
                            fontFamily: 'monospace',
                            margin: 0
                          }}>
                            万元产值能耗强度 = 期间综合消费量 (tce) / 期间审计确认产值 (万元)
                          </pre>
                        </div>
                        <p style={{ margin: 0, lineHeight: 1.6 }}>
                          <b>指标定义解释：</b> 该指标体现了企业生产每万元产品价值所支出的实物能源（转化为吨标准煤）成本。
                          数值越低，代表单位经济产值能耗越少，用能效率越高。
                        </p>
                        <div style={{ background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: 8, padding: '12px 16px' }}>
                          <Text strong style={{ color: '#065f46', display: 'block', marginBottom: 4 }}>💡 节能诊断排查行动建议：</Text>
                          <ul style={{ paddingLeft: 18, color: '#047857', margin: 0 }}>
                            <li>针对能耗强度在集团均线（红虚线）以上的组织，优先派驻节能监察工作小组。</li>
                            <li>排查车间设备运行工况、线损、漏点，提炼低强度标杆部门的工艺节能经验。</li>
                          </ul>
                        </div>
                      </div>
                    </Card>
                  </Col>
                </Row>
              ),
            },
          ]}
        />
      </Content>
    </Layout>
  );
};

export default EnergyAnalysis;
