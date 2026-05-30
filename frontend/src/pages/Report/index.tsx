import React, { useState, useEffect } from 'react';
import {
  Row, Col, Card, Tree, Table, Button, Select, DatePicker, Space, Tabs, Typography, Spin, Tag, Statistic,
} from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import request, { downloadFile } from '../../utils/request';

const { Title, Text } = Typography;

interface OrgUnit {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
  children?: OrgUnit[];
}

const Report: React.FC = () => {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [activeTab, setActiveTab] = useState<string>('monthly');

  // Custom report filters
  const [customPeriodType, setCustomPeriodType] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [customDateRange, setCustomDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([dayjs().startOf('year'), dayjs()]);
  const [customEnergyTypeId, setCustomEnergyTypeId] = useState<string | undefined>();
  const [customIncludeChildren, setCustomIncludeChildren] = useState<boolean>(true);

  const { data: orgTree = [] } = useQuery<OrgUnit[]>({
    queryKey: ['orgTree'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  useEffect(() => {
    if (orgTree.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgTree[0].id);
    }
  }, [orgTree, selectedOrgId]);

  const period = selectedDate.format(activeTab === 'monthly' ? 'YYYY-MM' : 'YYYY');

  // Monthly report
  const { data: monthlyData, isLoading: monthlyLoading } = useQuery({
    queryKey: ['reportMonthly', selectedOrgId, period],
    queryFn: async () => {
      if (!selectedOrgId) return null;
      return (await request.get('/report/monthly', { params: { orgUnitId: selectedOrgId, period } })) as any;
    },
    enabled: !!selectedOrgId && activeTab === 'monthly',
  });

  // Annual report
  const { data: annualData, isLoading: annualLoading } = useQuery({
    queryKey: ['reportAnnual', selectedOrgId, period],
    queryFn: async () => {
      if (!selectedOrgId) return null;
      return (await request.get('/report/annual', { params: { orgUnitId: selectedOrgId, period } })) as any;
    },
    enabled: !!selectedOrgId && activeTab === 'annual',
  });

  // Benchmark
  const { data: benchmarkData, isLoading: benchmarkLoading } = useQuery({
    queryKey: ['reportBenchmark', selectedOrgId, periodType, period],
    queryFn: async () => {
      if (!selectedOrgId) return null;
      return (await request.get('/report/benchmark', { params: { orgUnitId: selectedOrgId, periodType, period } })) as any;
    },
    enabled: !!selectedOrgId && activeTab === 'benchmark',
  });

  // Custom report
  const { data: customData, isLoading: customLoading } = useQuery({
    queryKey: ['reportCustom', selectedOrgId, customPeriodType, customDateRange, customEnergyTypeId, customIncludeChildren],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      const params: any = {
        orgUnitId: selectedOrgId,
        periodType: customPeriodType,
        periodStart: customDateRange[0].format(customPeriodType === 'MONTHLY' ? 'YYYY-MM' : 'YYYY'),
        periodEnd: customDateRange[1].format(customPeriodType === 'MONTHLY' ? 'YYYY-MM' : 'YYYY'),
        includeChildren: customIncludeChildren ? 'true' : 'false',
      };
      if (customEnergyTypeId) params.energyTypeId = customEnergyTypeId;
      return (await request.get('/report/custom', { params })) as any;
    },
    enabled: !!selectedOrgId && activeTab === 'custom',
  });

  const { data: energyTypes = [] } = useQuery<any[]>({
    queryKey: ['energyTypes'],
    queryFn: async () => (await request.get('/energy-types')) as any,
  });

  const handleExport = (reportType: string) => {
    if (!selectedOrgId) return;
    const params = new URLSearchParams();
    params.set('orgUnitId', selectedOrgId);
    params.set('period', period);
    params.set('format', 'excel');
    downloadFile(`/report/${reportType}?${params.toString()}`, `${reportType}_report.xlsx`);
  };

  const handleCustomExport = () => {
    if (!selectedOrgId) return;
    const params = new URLSearchParams();
    params.set('orgUnitId', selectedOrgId);
    params.set('periodType', customPeriodType);
    params.set('periodStart', customDateRange[0].format(customPeriodType === 'MONTHLY' ? 'YYYY-MM' : 'YYYY'));
    params.set('periodEnd', customDateRange[1].format(customPeriodType === 'MONTHLY' ? 'YYYY-MM' : 'YYYY'));
    params.set('includeChildren', customIncludeChildren ? 'true' : 'false');
    params.set('format', 'excel');
    if (customEnergyTypeId) params.set('energyTypeId', customEnergyTypeId);
    downloadFile(`/report/custom?${params.toString()}`, 'custom_report.xlsx');
  };

  const onSelectOrg = (keys: React.Key[]) => {
    if (keys.length > 0) setSelectedOrgId(keys[0] as string);
  };

  // --- Table columns ---

  const byTypeColumns = [
    { title: '能源品类', dataIndex: 'energyTypeName', key: 'energyTypeName', render: (v: string) => <Tag color="cyan">{v}</Tag> },
    { title: '本期能耗(tce)', dataIndex: 'currentTce', key: 'currentTce', render: (v: number) => v?.toFixed(4) },
    { title: '去年同期(tce)', dataIndex: 'lastYearTce', key: 'lastYearTce', render: (v: number) => v?.toFixed(4) },
    { title: '同比变化(%)', dataIndex: 'yoyChange', key: 'yoyChange', render: (v: number | null) => v !== null ? `${v.toFixed(2)}%` : '-' },
    { title: '单位', dataIndex: 'unit', key: 'unit' },
  ];

  const byOrgColumns = [
    { title: '组织名称', dataIndex: 'orgName', key: 'orgName' },
    { title: '总能耗(tce)', dataIndex: 'tce', key: 'tce', render: (v: number) => v?.toFixed(4) },
    { title: '产值(万元)', dataIndex: 'productionValue', key: 'productionValue', render: (v: number) => v?.toFixed(2) },
    { title: '万元产值能耗', dataIndex: 'intensity', key: 'intensity', render: (v: number | null) => v !== null ? v.toFixed(6) : '-' },
    { title: '目标完成率(%)', dataIndex: 'targetCompletion', key: 'targetCompletion', render: (v: number | null) => v !== null ? `${v.toFixed(2)}%` : '-' },
  ];

  const benchmarkColumns = [
    { title: '排名', key: 'rank', render: (_: any, __: any, i: number) => i + 1 },
    { title: '组织名称', dataIndex: 'orgUnitName', key: 'orgUnitName' },
    { title: '总能耗(tce)', dataIndex: 'totalTce', key: 'totalTce', render: (v: number) => v?.toFixed(4) },
    { title: '产值(万元)', dataIndex: 'totalProductionValue', key: 'totalProductionValue', render: (v: number) => v?.toFixed(2) },
    { title: '万元产值能耗', dataIndex: 'intensity', key: 'intensity', render: (v: number | null) => v !== null ? v.toFixed(6) : '-' },
    { title: '目标完成率(%)', dataIndex: 'targetCompletion', key: 'targetCompletion', render: (v: number | null) => v !== null ? `${v.toFixed(2)}%` : '-' },
  ];

  const customColumns = [
    { title: '期间', dataIndex: 'period', key: 'period' },
    { title: '组织', dataIndex: 'orgUnitName', key: 'orgUnitName' },
    { title: '能源品类', dataIndex: 'energyTypeName', key: 'energyTypeName', render: (v: string) => <Tag color="cyan">{v}</Tag> },
    { title: '标准值', dataIndex: 'totalValue', key: 'totalValue', render: (v: number) => v?.toFixed(4) },
    { title: '折标煤(tce)', dataIndex: 'totalTce', key: 'totalTce', render: (v: number) => v?.toFixed(4) },
    { title: '记录数', dataIndex: 'recordCount', key: 'recordCount' },
    { title: '单位', dataIndex: 'unit', key: 'unit' },
  ];

  return (
    <div style={{ minHeight: '100%', background: 'transparent' }} className="animate-fade-in">
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>报表中心</h2>
        <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
          提供企业能碳中心月度、年度分析报表，支持万元产值能耗对标与自定义交叉汇总报表导出。
        </Text>
      </div>

      <Row gutter={24}>
        <Col xs={24} md={6}>
          <Card bordered={false} className="glass-panel" style={{ minHeight: 'calc(100vh - 200px)' }}>
            <Tree
              treeData={orgTree as any}
              fieldNames={{ title: 'name', key: 'id', children: 'children' }}
              defaultExpandAll
              showLine={{ showLeafIcon: false }}
              onSelect={onSelectOrg}
              selectedKeys={selectedOrgId ? [selectedOrgId] : []}
            />
          </Card>
        </Col>

        <Col xs={24} md={18}>
          <Card bordered={false} className="glass-panel" style={{ minHeight: 'calc(100vh - 200px)' }}>
            <Tabs activeKey={activeTab} onChange={(k) => { setActiveTab(k); setSelectedDate(dayjs()); }} items={[
              {
                key: 'monthly',
                label: '月度报表',
                children: (
                  <div>
                    <Space style={{ marginBottom: 16 }}>
                      <DatePicker picker="month" value={selectedDate} onChange={(d) => d && setSelectedDate(d)} allowClear={false} />
                      <Button type="primary" icon={<DownloadOutlined />} onClick={() => handleExport('monthly')}>导出Excel</Button>
                    </Space>
                    <Spin spinning={monthlyLoading}>
                      {monthlyData && (
                        <>
                          <div style={{ marginBottom: 20 }}>
                            <Row gutter={16}>
                              <Col span={8}>
                                <Card size="small" className="glass-card-emerald" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>总能耗</span>} 
                                    value={monthlyData.totalTce} 
                                    precision={4}
                                    suffix="tce"
                                    valueStyle={{ color: 'var(--primary-color)', fontWeight: 800, fontSize: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                              <Col span={8}>
                                <Card size="small" className="glass-card-blue" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>总产值</span>} 
                                    value={monthlyData.totalProductionValue} 
                                    precision={2}
                                    suffix="万元"
                                    valueStyle={{ color: 'var(--secondary-color)', fontWeight: 800, fontSize: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                              <Col span={8}>
                                <Card size="small" className="glass-card-emerald" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>万元产值能耗</span>} 
                                    value={monthlyData.intensity} 
                                    precision={6}
                                    valueStyle={{ color: 'var(--primary-color)', fontWeight: 800, fontSize: '18px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                            </Row>
                          </div>
                          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', margin: '20px 0 12px 0' }}>能源品类汇总</h3>
                          <Table dataSource={monthlyData.byType} columns={byTypeColumns} rowKey="energyTypeCode" pagination={false} size="small" style={{ marginBottom: 24 }} />
                          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', margin: '20px 0 12px 0' }}>组织单元汇总</h3>
                          <Table dataSource={monthlyData.byOrg} columns={byOrgColumns} rowKey="orgName" pagination={false} size="small" />
                        </>
                      )}
                    </Spin>
                  </div>
                ),
              },
              {
                key: 'annual',
                label: '年度报表',
                children: (
                  <div>
                    <Space style={{ marginBottom: 16 }}>
                      <DatePicker picker="year" value={selectedDate} onChange={(d) => d && setSelectedDate(d)} allowClear={false} />
                      <Button type="primary" icon={<DownloadOutlined />} onClick={() => handleExport('annual')}>导出Excel</Button>
                    </Space>
                    <Spin spinning={annualLoading}>
                      {annualData && (
                        <>
                          <div style={{ marginBottom: 20 }}>
                            <Row gutter={16}>
                              <Col span={6}>
                                <Card size="small" className="glass-card-emerald" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>总能耗</span>} 
                                    value={annualData.totalTce} 
                                    precision={4}
                                    suffix="tce"
                                    valueStyle={{ color: 'var(--primary-color)', fontWeight: 800, fontSize: '16px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                              <Col span={6}>
                                <Card size="small" className="glass-card-blue" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>去年同期</span>} 
                                    value={annualData.lastYearTce} 
                                    precision={4}
                                    suffix="tce"
                                    valueStyle={{ color: 'var(--text-muted)', fontWeight: 800, fontSize: '16px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                              <Col span={6}>
                                <Card size="small" className="glass-card-blue" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>同比变化</span>} 
                                    value={annualData.yoyChange} 
                                    precision={2}
                                    suffix="%"
                                    valueStyle={{ color: annualData.yoyChange > 0 ? '#EF4444' : 'var(--primary-color)', fontWeight: 800, fontSize: '16px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                              <Col span={6}>
                                <Card size="small" className="glass-card-emerald" style={{ background: 'rgba(255, 255, 255, 0.4)' }}>
                                  <Statistic 
                                    title={<span style={{ color: 'var(--text-muted)', fontSize: 12 }}>万元产值能耗</span>} 
                                    value={annualData.intensity} 
                                    precision={6}
                                    valueStyle={{ color: 'var(--primary-color)', fontWeight: 800, fontSize: '16px', fontFamily: "'Plus Jakarta Sans', sans-serif" }} 
                                  />
                                </Card>
                              </Col>
                            </Row>
                          </div>
                          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', margin: '20px 0 12px 0' }}>月度趋势</h3>
                          <Table dataSource={annualData.monthlyTrend} columns={[
                            { title: '月份', dataIndex: 'period', key: 'period' },
                            { title: '能耗(tce)', dataIndex: 'tce', key: 'tce', render: (v: number) => v?.toFixed(4) },
                          ]} rowKey="period" pagination={false} size="small" style={{ marginBottom: 24 }} />
                          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', margin: '20px 0 12px 0' }}>能源品类汇总</h3>
                          <Table dataSource={annualData.byType} columns={[
                            { title: '品类', dataIndex: 'energyTypeName', key: 'energyTypeName', render: (v: string) => <Tag color="cyan">{v}</Tag> },
                            { title: '总能耗(tce)', dataIndex: 'tce', key: 'tce', render: (v: number) => v?.toFixed(4) },
                            { title: '单位', dataIndex: 'unit', key: 'unit' },
                          ]} rowKey="energyTypeCode" pagination={false} size="small" />
                        </>
                      )}
                    </Spin>
                  </div>
                ),
              },
              {
                key: 'benchmark',
                label: '能效对标',
                children: (
                  <div>
                    <Space style={{ marginBottom: 16 }}>
                      <Select value={periodType} onChange={setPeriodType} style={{ width: 100 }}>
                        <Select.Option value="MONTHLY">月度</Select.Option>
                        <Select.Option value="YEARLY">年度</Select.Option>
                      </Select>
                      <DatePicker
                        picker={periodType === 'MONTHLY' ? 'month' : 'year'}
                        value={selectedDate}
                        onChange={(d) => d && setSelectedDate(d)}
                        allowClear={false}
                      />
                      <Button type="primary" icon={<DownloadOutlined />} onClick={() => handleExport('benchmark')}>导出Excel</Button>
                    </Space>
                    <Spin spinning={benchmarkLoading}>
                      <Table
                        dataSource={benchmarkData || []}
                        columns={benchmarkColumns}
                        rowKey="orgUnitId"
                        pagination={false}
                        size="small"
                        locale={{ emptyText: '请选择组织单元查看对标数据' }}
                      />
                    </Spin>
                  </div>
                ),
              },
              {
                key: 'custom',
                label: '自定义报表',
                children: (
                  <div>
                    <Space wrap style={{ marginBottom: 16 }}>
                      <Select value={customPeriodType} onChange={setCustomPeriodType} style={{ width: 80 }}>
                        <Select.Option value="MONTHLY">月度</Select.Option>
                        <Select.Option value="YEARLY">年度</Select.Option>
                      </Select>
                      <DatePicker.RangePicker
                        picker={customPeriodType === 'MONTHLY' ? 'month' : 'year'}
                        value={customDateRange}
                        onChange={(v) => v && setCustomDateRange(v as [dayjs.Dayjs, dayjs.Dayjs])}
                        allowClear={false}
                      />
                      <Select
                        placeholder="全部能源品类"
                        allowClear
                        style={{ width: 140 }}
                        value={customEnergyTypeId}
                        onChange={setCustomEnergyTypeId}
                      >
                        {energyTypes.map((et: any) => (
                          <Select.Option key={et.id} value={et.id}>{et.name}</Select.Option>
                        ))}
                      </Select>
                      <Select value={customIncludeChildren ? 'true' : 'false'} onChange={(v) => setCustomIncludeChildren(v === 'true')} style={{ width: 120 }}>
                        <Select.Option value="true">包含下级</Select.Option>
                        <Select.Option value="false">仅本级</Select.Option>
                      </Select>
                      <Button type="primary" icon={<DownloadOutlined />} onClick={handleCustomExport}>导出Excel</Button>
                    </Space>
                    <Spin spinning={customLoading}>
                      <Table
                        dataSource={customData || []}
                        columns={customColumns}
                        rowKey={(r: any) => `${r.period}-${r.orgUnitName}-${r.energyTypeName}`}
                        pagination={{ pageSize: 20 }}
                        size="small"
                      />
                    </Spin>
                  </div>
                ),
              },
            ]} />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Report;
