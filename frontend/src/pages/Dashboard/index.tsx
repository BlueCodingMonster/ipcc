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
import ReactECharts from 'echarts-for-react';
import request from '../../utils/request';
import dayjs from 'dayjs';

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

const Dashboard: React.FC = () => {
  // 过滤状态
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [period, setPeriod] = useState<dayjs.Dayjs>(dayjs('2026-05', 'YYYY-MM'));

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

  // Trend Chart 配置
  const getTrendChartOption = () => {
    // 提取不重复的月份
    const periods = Array.from(new Set(trendData.map((item) => item.period))).sort();
    // 提取能耗类型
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
      };
    });

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          let html = `<div>${params[0].axisValueLabel} 综合能耗</div>`;
          let total = 0;
          params.forEach((p: any) => {
            html += `<div style="margin-top:4px;">
              <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background-color:${p.color};margin-right:6px;"></span>
              ${p.seriesName}: <b>${p.value} tce</b>
            </div>`;
            total += p.value;
          });
          html += `<div style="margin-top:6px;border-top:1px solid #eee;padding-top:4px;">合计: <b>${total.toFixed(2)} tce</b></div>`;
          return html;
        },
      },
      legend: { bottom: 0 },
      grid: { left: '3%', right: '4%', bottom: '10%', top: '8%', containLabel: true },
      xAxis: [
        {
          type: 'category',
          data: periods,
          axisLine: { lineStyle: { color: '#e0e0e0' } },
          axisLabel: { color: '#64748B' },
        },
      ],
      yAxis: [
        {
          type: 'value',
          name: 'tce',
          axisLine: { show: false },
          splitLine: { lineStyle: { type: 'dashed', color: '#f0f0f0' } },
          axisLabel: { color: '#64748B' },
        },
      ],
      series,
      color: ['#1677ff', '#52c41a', '#faad14', '#13c2c2', '#eb2f96'],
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
        formatter: '{b}: <b>{c} tce</b> ({d}%)',
      },
      legend: {
        orient: 'vertical',
        left: 'left',
        top: 'center',
        textStyle: { color: '#64748B' },
      },
      series: [
        {
          name: '能源消费结构',
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['60%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 8,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
            position: 'center',
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 16,
              fontWeight: 'bold',
              formatter: '{b}\n{d}%',
            },
          },
          labelLine: { show: false },
          data,
        },
      ],
      color: ['#1677ff', '#52c41a', '#faad14', '#13c2c2', '#eb2f96'],
    };
  };

  // 模拟警报数据
  const mockAlerts = [
    { id: '1', title: '轧钢生产线用电荷载突增异常', org: '钢轧第一厂', time: '10分钟前', level: 'HIGH' },
    { id: '2', title: '空压机系统运行效率偏低警告', org: '动力车间', time: '1小时前', level: 'MEDIUM' },
    { id: '3', title: '蒸汽管道3号阀门瞬时流量剧降', org: '炼铁二厂', time: '2小时前', level: 'HIGH' },
    { id: '4', title: '本月综合能耗超过预算预警线 (80%)', org: '集团总部', time: '今天 09:15', level: 'LOW' },
    { id: '5', title: '4号水表无流量信号中断', org: '机修分厂', time: '昨天 17:30', level: 'LOW' },
  ];

  return (
    <div style={{ padding: '4px' }}>
      {/* 头部筛选区域 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
          background: '#fff',
          padding: '16px 24px',
          borderRadius: '8px',
          boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        }}
      >
        <Space size="middle">
          <DashboardOutlined style={{ fontSize: '20px', color: '#1677ff' }} />
          <Title level={4} style={{ margin: 0 }}>企业能碳综合监控看板</Title>
        </Space>
        <Space size="middle">
          <Select
            value={selectedOrgId}
            onChange={(val) => setSelectedOrgId(val)}
            style={{ width: 220 }}
            placeholder="请选择组织单元"
            options={orgUnits.map((u) => ({ value: u.id, label: u.name }))}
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
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderRadius: 8 }}>
            <Spin spinning={isOverviewLoading}>
              <Statistic
                title="本月综合能耗"
                value={overview?.totalTce || 0}
                precision={2}
                valueStyle={{ color: '#0F172A', fontWeight: 'bold' }}
                suffix=" tce"
              />
              <div style={{ marginTop: 12, fontSize: 13, color: '#64748B' }}>
                同比{' '}
                {overview?.yoyTceChange !== null && overview?.yoyTceChange !== undefined ? (
                  overview.yoyTceChange >= 0 ? (
                    <span style={{ color: '#ff4d4f', fontWeight: '600' }}>
                      <ArrowUpOutlined /> {overview.yoyTceChange.toFixed(1)}%
                    </span>
                  ) : (
                    <span style={{ color: '#52c41a', fontWeight: '600' }}>
                      <ArrowDownOutlined /> {Math.abs(overview.yoyTceChange).toFixed(1)}%
                    </span>
                  )
                ) : (
                  '-'
                )}
                <span style={{ margin: '0 6px', color: '#E2E8F0' }}>|</span>
                环比{' '}
                {overview?.momTceChange !== null && overview?.momTceChange !== undefined ? (
                  overview.momTceChange >= 0 ? (
                    <span style={{ color: '#ff4d4f', fontWeight: '600' }}>
                      <ArrowUpOutlined /> {overview.momTceChange.toFixed(1)}%
                    </span>
                  ) : (
                    <span style={{ color: '#52c41a', fontWeight: '600' }}>
                      <ArrowDownOutlined /> {Math.abs(overview.momTceChange).toFixed(1)}%
                    </span>
                  )
                ) : (
                  '-'
                )}
              </div>
            </Spin>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderRadius: 8 }}>
            <Spin spinning={isOverviewLoading}>
              <Statistic
                title="万元产值综合能耗"
                value={overview?.intensity || 0}
                precision={4}
                valueStyle={{ color: '#1677ff', fontWeight: 'bold' }}
                suffix=" tce/万元"
              />
              <div style={{ marginTop: 12, fontSize: 13, color: '#64748B' }}>
                核算产值：
                <span style={{ color: '#334155', fontWeight: '600' }}>
                  {overview?.totalProductionValue ? `${overview.totalProductionValue.toFixed(1)} 万元` : '未录入'}
                </span>
              </div>
            </Spin>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderRadius: 8 }}>
            <Spin spinning={isOverviewLoading}>
              <Statistic
                title="本年累计综合能耗"
                value={overview?.yearTce || 0}
                precision={2}
                valueStyle={{ color: '#475569', fontWeight: 'bold' }}
                suffix=" tce"
              />
              <div style={{ marginTop: 12, fontSize: 13, color: '#64748B' }}>
                自当前自然年1月起累计能耗消费量
              </div>
            </Spin>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} hoverable style={{ borderRadius: 8 }}>
            <Spin spinning={isOverviewLoading}>
              <Statistic
                title="数据上报完整率"
                value={overview?.completeness || 0}
                precision={1}
                valueStyle={{ color: '#52c41a', fontWeight: 'bold' }}
                suffix=" %"
              />
              <div style={{ marginTop: 12 }}>
                <Progress
                  percent={overview?.completeness || 0}
                  showInfo={false}
                  strokeColor="#52c41a"
                  size="small"
                />
              </div>
            </Spin>
          </Card>
        </Col>
      </Row>

      {/* 图表行 */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} lg={16}>
          <Card
            title={
              <Space>
                <BarChartOutlined style={{ color: '#1677ff' }} />
                <span>综合能耗消费量分组趋势 (过去12个月)</span>
              </Space>
            }
            bordered={false}
            style={{ borderRadius: 8 }}
          >
            <Spin spinning={isTrendLoading}>
              {trendData.length > 0 ? (
                <ReactECharts option={getTrendChartOption()} style={{ height: 350 }} />
              ) : (
                <Empty description="暂无历史趋势数据" style={{ height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} />
              )}
            </Spin>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card
            title={
              <Space>
                <ThunderboltOutlined style={{ color: '#52c41a' }} />
                <span>本月消费能源品类结构</span>
              </Space>
            }
            bordered={false}
            style={{ borderRadius: 8 }}
          >
            <Spin spinning={isStructureLoading}>
              {structureData.some((d) => d.currentTce > 0) ? (
                <ReactECharts option={getStructureChartOption()} style={{ height: 350 }} />
              ) : (
                <Empty description="暂无当前期间结构占比" style={{ height: 350, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} />
              )}
            </Spin>
          </Card>
        </Col>
      </Row>

      {/* 下属组织排行与预警日志 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card
            title="下属子公司/厂级能耗排行"
            bordered={false}
            style={{ borderRadius: 8, height: '100%' }}
          >
            <Spin spinning={isRankingLoading}>
              {rankingData.length > 0 ? (
                <List
                  dataSource={rankingData}
                  renderItem={(item, index) => {
                    const maxTce = rankingData[0]?.totalTce || 1;
                    const percent = Math.min(100, Math.round((item.totalTce / maxTce) * 100));
                    return (
                      <List.Item style={{ borderBottom: '1px solid #f8fafc', padding: '12px 0' }}>
                        <div style={{ width: '100%' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span>
                              <Text strong style={{ marginRight: 8, color: index < 3 ? '#1677ff' : '#94a3b8' }}>
                                #{index + 1}
                              </Text>
                              {item.orgUnitName}
                            </span>
                            <Text strong style={{ color: '#0f172a' }}>{item.totalTce.toFixed(2)} tce</Text>
                          </div>
                          <Progress
                            percent={percent}
                            showInfo={false}
                            strokeColor={index === 0 ? '#1677ff' : index === 1 ? '#52c41a' : '#94a3b8'}
                            size="small"
                          />
                        </div>
                      </List.Item>
                    );
                  }}
                />
              ) : (
                <Empty description="无子级用能数据对比" style={{ margin: '40px 0' }} />
              )}
            </Spin>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            title={
              <Space>
                <AlertOutlined style={{ color: '#ff4d4f' }} />
                <span>实时能源消耗异常预警</span>
              </Space>
            }
            bordered={false}
            style={{ borderRadius: 8, height: '100%' }}
          >
            <List
              dataSource={mockAlerts}
              renderItem={(item) => (
                <List.Item style={{ borderBottom: '1px solid #f8fafc', padding: '12px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <Space direction="vertical" size={2}>
                      <Text strong style={{ fontSize: 14 }}>{item.title}</Text>
                      <Space>
                        <Tag color="blue">{item.org}</Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>{item.time}</Text>
                      </Space>
                    </Space>
                    <div>
                      {item.level === 'HIGH' && <Tag color="error">高危</Tag>}
                      {item.level === 'MEDIUM' && <Tag color="warning">中危</Tag>}
                      {item.level === 'LOW' && <Tag color="default">低危</Tag>}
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
