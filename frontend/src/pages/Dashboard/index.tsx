import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Select,
  DatePicker,
  Typography,
  Space,
  Progress,
  List,
  Tag,
  Empty,
  Spin,
} from 'antd';
import {
  ArrowUpOutlined,
  ArrowDownOutlined,
  DashboardOutlined,
  AlertOutlined,
  ThunderboltOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import request from '../../utils/request';
import EcoSkeleton from '../../components/EcoSkeleton';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/zh-cn';

dayjs.extend(relativeTime);
dayjs.locale('zh-cn');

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

interface TrendItem {
  period: string;
  energyTypeId: string;
  energyTypeName: string;
  totalTce: number;
  totalValue: number;
  unit: string;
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
}

interface AlertRecordItem {
  id: string;
  description: string;
  level: string;
  triggeredAt: string;
  status: string;
  orgUnit: { id: string; name: string };
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [period, setPeriod] = useState<dayjs.Dayjs>(dayjs());

  // 1. 查询所有组织单元（平面列表用于下拉选择）
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units/flat'],
    queryFn: async () => {
      const res: any = await request.get('/org-units');
      // 扁平化处理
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

  // 初始选中第一个组织节点（通常是集团/总公司）
  useEffect(() => {
    if (orgUnits.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgUnits[0].id);
    }
  }, [orgUnits, selectedOrgId]);

  const periodStr = period.format('YYYY-MM');

  // 2. 查询核心汇总指标
  const { data: overview, isLoading: isOverviewLoading } = useQuery<OverviewMetrics>({
    queryKey: ['/energy-analysis/overview', selectedOrgId, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/overview', {
        params: { orgUnitId: selectedOrgId, periodType: 'MONTHLY', period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 3. 查询趋势数据
  const { data: trendData = [], isLoading: isTrendLoading } = useQuery<TrendItem[]>({
    queryKey: ['/energy-analysis/trend', selectedOrgId, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/trend', {
        params: { orgUnitId: selectedOrgId, periodType: 'MONTHLY', period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 4. 查询能源结构数据
  const { data: structureData = [], isLoading: isStructureLoading } = useQuery<StructureItem[]>({
    queryKey: ['/energy-analysis/structure', selectedOrgId, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/structure', {
        params: { orgUnitId: selectedOrgId, periodType: 'MONTHLY', period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 5. 查询用能排行数据
  const { data: rankingData = [], isLoading: isRankingLoading } = useQuery<RankingItem[]>({
    queryKey: ['/energy-analysis/ranking', selectedOrgId, periodStr],
    queryFn: async () => {
      return (await request.get('/energy-analysis/ranking', {
        params: { orgUnitId: selectedOrgId, periodType: 'MONTHLY', period: periodStr },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 6. 查询实时告警记录
  const { data: alertRecords = [] } = useQuery<AlertRecordItem[]>({
    queryKey: ['/alert-records/dashboard', selectedOrgId],
    queryFn: async () => {
      return (await request.get('/alert-records', {
        params: { orgUnitId: selectedOrgId, status: 'OPEN', limit: 5, includeChildren: 'true' },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // Trend Chart 配置
  const getTrendChartOption = () => {
    const periods = Array.from(new Set(trendData.map((item) => item.period))).sort();
    const typeNames = Array.from(new Set(trendData.map((item) => item.energyTypeName)));

    const series = typeNames.map((typeName) => {
      const dataForType = periods.map((p) => {
        const match = trendData.find((d) => d.period === p && d.energyTypeName === typeName);
        return match ? parseFloat(match.totalTce.toFixed(2)) : 0;
      });
      return {
        name: typeName,
        type: 'bar',
        stack: 'total',
        emphasis: { focus: 'series' },
        data: dataForType,
        barWidth: 16,
      };
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'none' },
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderWidth: 0,
        shadowBlur: 15,
        shadowColor: 'rgba(0, 0, 0, 0.08)',
        borderRadius: 8,
        textStyle: { color: '#334155', fontFamily: 'Inter' },
        formatter: (params: any) => {
          let html = `<div style="font-weight: 600; margin-bottom: 6px; font-size: 13px;">${params[0].axisValueLabel} 综合能耗</div>`;
          let total = 0;
          params.forEach((p: any) => {
            html += `<div style="margin-top: 4px; display: flex; align-items: center; justify-content: space-between; gap: 20px; font-size: 12px;">
              <span>
                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:${p.color};margin-right:6px;"></span>
                ${p.seriesName}
              </span>
              <span style="font-weight: 600;">${p.value} tce</span>
            </div>`;
            total += p.value;
          });
          html += `<div style="margin-top: 8px; border-top: 1px solid #E2E8F0; padding-top: 6px; display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 700; color: #0F172A;">
            <span>合计</span>
            <span>${total.toFixed(2)} tce</span>
          </div>`;
          return html;
        },
      },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#64748B', fontFamily: 'Inter' },
      },
      grid: { left: '2%', right: '2%', bottom: '12%', top: '8%', containLabel: true },
      xAxis: [
        {
          type: 'category',
          data: periods,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: '#94A3B8', fontFamily: 'Inter', margin: 10 },
        },
      ],
      yAxis: [
        {
          type: 'value',
          name: 'tce',
          nameTextStyle: { color: '#94A3B8', fontSize: 11, align: 'right' },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { type: 'dashed', color: 'rgba(226, 232, 240, 0.6)' } },
          axisLabel: { color: '#94A3B8', fontFamily: 'Inter' },
        },
      ],
      series,
      color: ['#10B981', '#3B82F6', '#F59E0B', '#06B6D4', '#EC4899'],
    };
  };

  // Structure Chart 配置
  const getStructureChartOption = () => {
    const data = structureData.map((item) => ({
      name: item.energyTypeName,
      value: parseFloat(item.currentTce.toFixed(2)),
    })).filter((item) => item.value > 0);

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderWidth: 0,
        shadowBlur: 15,
        shadowColor: 'rgba(0, 0, 0, 0.08)',
        borderRadius: 8,
        textStyle: { color: '#334155', fontFamily: 'Inter' },
        formatter: '{b}: <span style="font-weight: 600; margin-left: 8px;">{c} tce</span> ({d}%)',
      },
      legend: {
        orient: 'horizontal',
        bottom: 0,
        left: 'center',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: '#64748B', fontFamily: 'Inter' },
      },
      series: [
        {
          name: '能源消费结构',
          type: 'pie',
          radius: ['50%', '72%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: { show: false },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
              formatter: '{b}\n{d}%',
              color: '#334155',
            },
          },
          labelLine: { show: false },
          data,
        },
      ],
      color: ['#10B981', '#3B82F6', '#F59E0B', '#06B6D4', '#EC4899'],
    };
  };

  return (
    <div style={{ padding: '0 4px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 头部筛选区域 */}
      <div
        className="glass-panel animate-fade-in"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 24px',
          background: 'rgba(255, 255, 255, 0.8)',
        }}
      >
        <Space size="middle">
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
            企业能碳综合监控看板
          </span>
        </Space>
        <Space size="middle">
          <Select
            value={selectedOrgId}
            onChange={(val) => setSelectedOrgId(val)}
            style={{ width: 200 }}
            placeholder="请选择组织单元"
            options={orgUnits.map((u) => ({ value: u.id, label: u.name }))}
            dropdownStyle={{ borderRadius: '8px' }}
          />
          <DatePicker
            value={period}
            onChange={(val) => val && setPeriod(val)}
            picker="month"
            format="YYYY-MM"
            allowClear={false}
          />
        </Space>
      </div>

      {/* 核心指标卡行 */}
      <Row gutter={[16, 16]} className="animate-fade-in-up">
        <Col xs={24} sm={12} md={6}>
          <Card
            bordered={false}
            hoverable
            className="glass-card-emerald"
            onClick={() => navigate('/energy/analysis')}
          >
            {isOverviewLoading ? (
              <EcoSkeleton.Card height={92} />
            ) : (
              <>
                <Statistic
                  title={<span style={{ color: '#64748B', fontWeight: 500, fontSize: '13px' }}>本月综合能耗</span>}
                  value={overview?.totalTce || 0}
                  precision={2}
                  valueStyle={{ color: '#0F172A', fontSize: '24px' }}
                  className="number-font"
                  suffix={<span style={{ fontSize: '13px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>tce</span>}
                />
                <div style={{ marginTop: 12, fontSize: 12, color: '#64748B', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>
                    同比{' '}
                    {overview?.yoyTceChange !== null && overview?.yoyTceChange !== undefined ? (
                      overview.yoyTceChange >= 0 ? (
                        <span style={{ color: '#EF4444', fontWeight: 600 }}>
                          <ArrowUpOutlined /> {overview.yoyTceChange.toFixed(1)}%
                        </span>
                      ) : (
                        <span style={{ color: '#10B981', fontWeight: 600 }}>
                          <ArrowDownOutlined /> {Math.abs(overview.yoyTceChange).toFixed(1)}%
                        </span>
                      )
                    ) : (
                      '-'
                    )}
                  </span>
                  <span style={{ color: '#E2E8F0' }}>|</span>
                  <span>
                    环比{' '}
                    {overview?.momTceChange !== null && overview?.momTceChange !== undefined ? (
                      overview.momTceChange >= 0 ? (
                        <span style={{ color: '#EF4444', fontWeight: 600 }}>
                          <ArrowUpOutlined /> {overview.momTceChange.toFixed(1)}%
                        </span>
                      ) : (
                        <span style={{ color: '#10B981', fontWeight: 600 }}>
                          <ArrowDownOutlined /> {Math.abs(overview.momTceChange).toFixed(1)}%
                        </span>
                      )
                    ) : (
                      '-'
                    )}
                  </span>
                </div>
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card
            bordered={false}
            hoverable
            className="glass-card-blue"
            onClick={() => navigate('/energy/analysis')}
          >
            {isOverviewLoading ? (
              <EcoSkeleton.Card height={92} />
            ) : (
              <>
                <Statistic
                  title={<span style={{ color: '#64748B', fontWeight: 500, fontSize: '13px' }}>万元产值综合能耗</span>}
                  value={overview?.intensity || 0}
                  precision={4}
                  valueStyle={{ color: '#3B82F6', fontSize: '24px' }}
                  className="number-font"
                  suffix={<span style={{ fontSize: '12px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>tce/万元</span>}
                />
                <div style={{ marginTop: 12, fontSize: 12, color: '#64748B' }}>
                  核算产值:{' '}
                  <span style={{ color: '#334155', fontWeight: 600 }}>
                    {overview?.totalProductionValue ? `${overview.totalProductionValue.toFixed(1)} 万元` : '未录入'}
                  </span>
                </div>
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card
            bordered={false}
            hoverable
            className="glass-card-blue"
            onClick={() => navigate('/energy/analysis')}
          >
            {isOverviewLoading ? (
              <EcoSkeleton.Card height={92} />
            ) : (
              <>
                <Statistic
                  title={<span style={{ color: '#64748B', fontWeight: 500, fontSize: '13px' }}>本年累计综合能耗</span>}
                  value={overview?.yearTce || 0}
                  precision={2}
                  valueStyle={{ color: '#334155', fontSize: '24px' }}
                  className="number-font"
                  suffix={<span style={{ fontSize: '13px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>tce</span>}
                />
                <div style={{ marginTop: 12, fontSize: 12, color: '#94A3B8' }}>
                  当前自然年1月起累计能耗总量
                </div>
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card
            bordered={false}
            hoverable
            className="glass-card-emerald"
            onClick={() => navigate('/energy/analysis')}
          >
            {isOverviewLoading ? (
              <EcoSkeleton.Card height={92} />
            ) : (
              <>
                <Statistic
                  title={<span style={{ color: '#64748B', fontWeight: 500, fontSize: '13px' }}>数据上报完整率</span>}
                  value={overview?.completeness || 0}
                  precision={1}
                  valueStyle={{ color: '#10B981', fontSize: '24px' }}
                  className="number-font"
                  suffix={<span style={{ fontSize: '13px', fontWeight: 500, color: '#94A3B8', marginLeft: '4px' }}>%</span>}
                />
                <div style={{ marginTop: 16 }}>
                  <Progress
                    percent={overview?.completeness || 0}
                    showInfo={false}
                    strokeColor={{
                      '0%': '#10B981',
                      '100%': '#3B82F6',
                    }}
                    size="small"
                    style={{ margin: 0 }}
                  />
                </div>
              </>
            )}
          </Card>
        </Col>
      </Row>

      {/* 图表行 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card
            title={
              <Space>
                <BarChartOutlined style={{ color: '#10B981' }} />
                <span style={{ fontSize: '14px', fontWeight: 600 }}>综合能耗消费量分组趋势 (过去12个月)</span>
              </Space>
            }
            bordered={false}
            className="glass-panel"
          >
            {isTrendLoading ? (
              <EcoSkeleton.Chart height={320} />
            ) : trendData.length > 0 ? (
              <ReactECharts option={getTrendChartOption()} style={{ height: 320 }} />
            ) : (
              <Empty description="暂无历史趋势数据" style={{ height: 320, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={
              <Space>
                <ThunderboltOutlined style={{ color: '#10B981' }} />
                <span style={{ fontSize: '14px', fontWeight: 600 }}>本月消费能源品类结构</span>
              </Space>
            }
            bordered={false}
            className="glass-panel"
          >
            {isStructureLoading ? (
              <EcoSkeleton.Chart height={320} />
            ) : structureData.some((d) => d.currentTce > 0) ? (
              <ReactECharts option={getStructureChartOption()} style={{ height: 320 }} />
            ) : (
              <Empty description="暂无当前期间结构占比" style={{ height: 320, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} />
            )}
          </Card>
        </Col>
      </Row>

      {/* 下属组织排行与预警日志 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            title={
              <span style={{ fontSize: '14px', fontWeight: 600 }}>下属子公司/厂级能耗排行</span>
            }
            bordered={false}
            className="glass-panel"
            style={{ height: '100%' }}
          >
            {isRankingLoading ? (
              <EcoSkeleton.Table rows={5} />
            ) : rankingData.length > 0 ? (
              <List
                dataSource={rankingData}
                renderItem={(item, index) => {
                  const maxTce = rankingData[0]?.totalTce || 1;
                  const percent = Math.min(100, Math.round((item.totalTce / maxTce) * 100));
                  const isTopThree = index < 3;
                  return (
                    <List.Item
                      style={{ borderBottom: '1px solid var(--border-color)', padding: '12px 0', cursor: 'pointer' }}
                      onClick={() => navigate(`/energy/analysis?orgUnitId=${item.orgUnitId}`)}
                    >
                      <div style={{ width: '100%' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{
                              width: '20px',
                              height: '20px',
                              borderRadius: '50%',
                              display: 'flex',
                              justifyContent: 'center',
                              alignItems: 'center',
                              fontSize: '11px',
                              fontWeight: 800,
                              background: isTopThree ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)' : '#E2E8F0',
                              color: isTopThree ? '#fff' : '#64748B',
                              boxShadow: isTopThree ? '0 2px 8px rgba(16, 185, 129, 0.2)' : 'none',
                            }} className="number-font">
                              {index + 1}
                            </span>
                            <span style={{ fontWeight: 500, color: '#334155', fontSize: '13px' }}>{item.orgUnitName}</span>
                          </div>
                          <span className="number-font" style={{ color: '#0F172A', fontSize: '13px' }}>
                            {item.totalTce.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tce
                          </span>
                        </div>
                        <Progress
                          percent={percent}
                          showInfo={false}
                          strokeColor={isTopThree ? { '0%': '#10B981', '100%': '#3B82F6' } : '#CBD5E1'}
                          size="small"
                          style={{ margin: 0 }}
                        />
                      </div>
                    </List.Item>
                  );
                }}
              />
            ) : (
              <Empty description="无子级用能数据对比" style={{ margin: '40px 0' }} />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title={
              <Space>
                <AlertOutlined style={{ color: '#EF4444' }} />
                <span style={{ fontSize: '14px', fontWeight: 600 }}>实时能源消耗异常预警</span>
                <span className="state-dot-active" style={{ marginLeft: 4 }} />
              </Space>
            }
            bordered={false}
            className="glass-panel"
            style={{ height: '100%' }}
          >
            <List
              dataSource={alertRecords}
              locale={{ emptyText: '暂无实时告警记录' }}
              renderItem={(item) => (
                <List.Item
                  style={{ borderBottom: '1px solid var(--border-color)', padding: '14px 0', cursor: 'pointer' }}
                  onClick={() => navigate('/alert/list')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start' }}>
                    <Space direction="vertical" size={4}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155', lineHeight: 1.4 }}>
                        {item.description.length > 50 ? item.description.slice(0, 50) + '...' : item.description}
                      </span>
                      <Space size="middle">
                        <Tag color="cyan" style={{ borderRadius: '4px', border: 'none', background: 'rgba(6, 182, 212, 0.08)', color: '#0891B2', fontSize: '11px', fontWeight: 500 }}>
                          {item.orgUnit?.name || '-'}
                        </Tag>
                        <span style={{ fontSize: '11px', color: '#94A3B8' }}>{dayjs(item.triggeredAt).fromNow()}</span>
                      </Space>
                    </Space>
                    <div>
                      {item.level === 'CRITICAL' && <Tag color="error" style={{ borderRadius: '12px', border: 'none', padding: '1px 8px' }}>严重</Tag>}
                      {item.level === 'WARNING' && <Tag color="warning" style={{ borderRadius: '12px', border: 'none', padding: '1px 8px' }}>警告</Tag>}
                      {item.level === 'INFO' && <Tag color="default" style={{ borderRadius: '12px', border: 'none', padding: '1px 8px' }}>提示</Tag>}
                    </div>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
