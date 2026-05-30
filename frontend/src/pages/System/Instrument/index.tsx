import React, { useState } from 'react';
import {
  Layout,
  Card,
  Tree,
  Table,
  Tabs,
  Form,
  Input,
  DatePicker,
  Button,
  Space,
  Tag,
  Typography,
  message,
  Empty,
  Modal,
  Select,
  Switch,
  Row,
  Col,
  Tooltip,
  Collapse,
  Divider,
} from 'antd';
import { getCurrentUser } from '../../../utils/permission';
import {
  DashboardOutlined,
  SearchOutlined,
  ReloadOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  CopyOutlined,
  KeyOutlined,
  ApiOutlined,
  InfoCircleOutlined,
  SettingOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import request from '../../../utils/request';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
  children?: OrgNode[];
}

interface InstrumentStatus {
  measurePointId: string;
  measurePointCode: string;
  measurePointName: string;
  meterId: string;
  orgUnitName: string;
  collectCycle: string;
  lastReadingTime: string | null;
  lastPeriod: string | null;
  lastValue: number | null;
  isOnline: boolean;
  expectedCount: number;
  actualCount: number;
  completionRate: number;
  anomalyCount: number;
  pendingReviewCount: number;
  consecutiveMissingMinutes: number;
}

interface ReadingRecord {
  id: string;
  period: string;
  periodType: string;
  rawValue: number;
  rawUnit: string;
  value: number;
  unit: string;
  createdAt: string;
  measurePoint: { id: string; code: string; name: string; meterId: string };
  orgUnit: { id: string; name: string };
  energyType: { id: string; name: string; standardUnit: string };
}

interface InboundLogRecord {
  id: string;
  receivedAt: string;
  sourceId: string | null;
  sourceName: string | null;
  externalMeterId: string | null;
  payload: any;
  status: string;
  errorMessage: string | null;
  ipAddress: string | null;
}

interface CollectCredential {
  id: string;
  expireAt: string | null;
  isActive: boolean;
  createdAt: string;
}

interface CollectSourceMap {
  id: string;
  measurePointId: string;
  externalMeterId: string;
  isActive: boolean;
  createdAt: string;
  measurePoint: {
    id: string;
    code: string;
    name: string;
  };
}

interface CollectSource {
  id: string;
  name: string;
  type: string;
  manager: string | null;
  isActive: boolean;
  remarks: string | null;
  createdAt: string;
  credentials: CollectCredential[];
  sourceMaps: CollectSourceMap[];
}

const InstrumentPage: React.FC = () => {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [siderBroken, setSiderBroken] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('status');

  const [readingFilters, setReadingFilters] = useState({
    meterId: '',
    dateRange: null as [dayjs.Dayjs, dayjs.Dayjs] | null,
  });
  const [searchTrigger, setSearchTrigger] = useState(0);

  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  const treeData = orgUnits;

  const { data: statusList = [], isLoading: statusLoading, refetch: refetchStatus } = useQuery<InstrumentStatus[]>({
    queryKey: ['/instrument/status', selectedOrgId],
    queryFn: async () => {
      const params = selectedOrgId ? `?orgUnitId=${selectedOrgId}` : '';
      return (await request.get(`/instrument/status${params}`)) as any;
    },
    enabled: activeTab === 'status',
  });

  const { data: readings = [], isLoading: readingsLoading } = useQuery<ReadingRecord[]>({
    queryKey: ['/instrument/readings', readingFilters, searchTrigger],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (readingFilters.meterId) params.set('meterId', readingFilters.meterId);
      if (readingFilters.dateRange) {
        params.set('startDate', readingFilters.dateRange[0].format('YYYY-MM'));
        params.set('endDate', readingFilters.dateRange[1].format('YYYY-MM'));
      }
      params.set('limit', '100');
      return (await request.get(`/instrument/readings?${params.toString()}`)) as any;
    },
  });

  const user = getCurrentUser();
  const isAdmin = !!user?.roles?.includes('ADMIN');

  // 接入治理模块相关状态
  const [sourceModalVisible, setSourceModalVisible] = useState(false);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [credentialModalVisible, setCredentialModalVisible] = useState(false);
  const [generatedToken, setGeneratedToken] = useState('');
  const [tokenDisplayVisible, setTokenDisplayVisible] = useState(false);
  const [mapModalVisible, setMapModalVisible] = useState(false);

  const [sourceForm] = Form.useForm();
  const [credentialForm] = Form.useForm();
  const [mapForm] = Form.useForm();

  // 接入治理数据查询
  const { data: sources = [], isLoading: sourcesLoading, refetch: refetchSources } = useQuery<CollectSource[]>({
    queryKey: ['/instrument/source'],
    queryFn: async () => (await request.get('/instrument/source')) as any,
    enabled: activeTab === 'governance' && isAdmin,
  });

  const { data: measurePoints = [] } = useQuery<any[]>({
    queryKey: ['/measure-points', 'active'],
    queryFn: async () => (await request.get('/measure-points?isActive=true')) as any,
    enabled: activeTab === 'governance' && isAdmin,
  });

  const [logFilters, setLogFilters] = useState({
    meterId: '',
    status: undefined as string | undefined,
    page: 1,
    limit: 10,
  });
  const [logSearchTrigger, setLogSearchTrigger] = useState(0);

  const [selectedLog, setSelectedLog] = useState<InboundLogRecord | null>(null);
  const [payloadVisible, setPayloadVisible] = useState(false);

  const { data: logData = { data: [], total: 0 }, isLoading: logsLoading, refetch: refetchLogs } = useQuery<{ data: InboundLogRecord[], total: number }>({
    queryKey: ['/instrument/logs', logFilters.page, logFilters.limit, logFilters.status, logFilters.meterId, logSearchTrigger],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (logFilters.meterId) params.set('meterId', logFilters.meterId);
      if (logFilters.status) params.set('status', logFilters.status);
      params.set('page', String(logFilters.page));
      params.set('limit', String(logFilters.limit));
      return (await request.get(`/instrument/logs?${params.toString()}`)) as any;
    },
    enabled: activeTab === 'logs' && isAdmin,
  });

  const handleTreeSelect = (keys: React.Key[]) => {
    if (keys.length > 0) {
      setSelectedOrgId(keys[0] as string);
      const findNode = (nodes: OrgNode[]): OrgNode | null => {
        for (const n of nodes) {
          if (n.id === keys[0]) return n;
          if (n.children) {
            const found = findNode(n.children);
            if (found) return found;
          }
        }
        return null;
      };
      const node = findTreeOrg(treeData, keys[0] as string);
      setSelectedOrgName(node?.name || '');
    } else {
      setSelectedOrgId(null);
      setSelectedOrgName('');
    }
  };

  const statusColumns: ColumnsType<InstrumentStatus> = [
    { title: '计量点编码', dataIndex: 'measurePointCode', width: 140 },
    { title: '计量点名称', dataIndex: 'measurePointName', width: 160 },
    { title: '仪表编号', dataIndex: 'meterId', width: 120 },
    { title: '所属组织', dataIndex: 'orgUnitName', width: 140 },
    { title: '采集周期', dataIndex: 'collectCycle', width: 80 },
    {
      title: '在线状态',
      dataIndex: 'isOnline',
      width: 100,
      render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? '在线' : '离线'}</Tag>,
    },
    {
      title: '今日应采 / 实采',
      key: 'collectProgress',
      width: 130,
      render: (_, record) => `${record.expectedCount} / ${record.actualCount}`,
    },
    {
      title: '今日采集完成率',
      dataIndex: 'completionRate',
      width: 130,
      render: (v: number) => {
        let color = 'red';
        if (v >= 95) color = 'green';
        else if (v >= 90) color = 'gold';
        return <Tag color={color}>{v.toFixed(1)}%</Tag>;
      },
    },
    {
      title: '今日异常数',
      dataIndex: 'anomalyCount',
      width: 100,
      render: (v: number) => v > 0 ? <Tag color="error" style={{ fontWeight: 'bold' }}>{v}</Tag> : '0',
    },
    {
      title: '当前离线缺失时长',
      dataIndex: 'consecutiveMissingMinutes',
      width: 160,
      render: (v: number, record) => {
        if (!v || record.isOnline) return <Text type="secondary">无</Text>;
        if (v < 60) return <Tag color="warning">已失联 {v} 分钟</Tag>;
        const hours = (v / 60).toFixed(1);
        return <Tag color="red">已失联 {hours} 小时</Tag>;
      },
    },
    {
      title: '待复核记录数',
      dataIndex: 'pendingReviewCount',
      width: 110,
      render: (v: number) => v > 0 ? <Tag color="orange" style={{ fontWeight: 'bold' }}>{v}</Tag> : '0',
    },
    {
      title: '最后采集时间',
      dataIndex: 'lastReadingTime',
      width: 180,
      render: (v: string | null) => v ? dayjs(v).format('YYYY-MM-DD HH:mm:ss') : '-',
    },
    { title: '最后周期', dataIndex: 'lastPeriod', width: 100 },
    { title: '最后读数', dataIndex: 'lastValue', width: 100, render: (v: number | null) => v?.toFixed(2) ?? '-' },
  ];

  const readingColumns: ColumnsType<ReadingRecord> = [
    { title: '仪表编号', dataIndex: ['measurePoint', 'meterId'], width: 120 },
    { title: '计量点', dataIndex: ['measurePoint', 'name'], width: 140 },
    { title: '组织单元', dataIndex: ['orgUnit', 'name'], width: 140 },
    { title: '能源品类', dataIndex: ['energyType', 'name'], width: 80 },
    { title: '周期', dataIndex: 'period', width: 100 },
    { title: '原始值', dataIndex: 'rawValue', width: 100 },
    { title: '录入单位', dataIndex: 'rawUnit', width: 80 },
    { title: '标准值', dataIndex: 'value', width: 100 },
    { title: '标准单位', dataIndex: 'unit', width: 80 },
    {
      title: '采集时间',
      dataIndex: 'createdAt',
      width: 180,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm:ss'),
    },
  ];

  const logsColumns: ColumnsType<InboundLogRecord> = [
    {
      title: '接收时间',
      dataIndex: 'receivedAt',
      width: 170,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
      title: '来源系统',
      dataIndex: 'sourceName',
      width: 140,
      render: (v: string | null) => v || <Text type="secondary">-</Text>,
    },
    {
      title: '外部仪表编号',
      dataIndex: 'externalMeterId',
      width: 130,
      render: (v: string | null) => v || <Text type="secondary">-</Text>,
    },
    {
      title: 'IP 地址',
      dataIndex: 'ipAddress',
      width: 130,
      render: (v: string | null) => v || <Text type="secondary">-</Text>,
    },
    {
      title: '处理结果',
      dataIndex: 'status',
      width: 110,
      render: (v: string) => {
        let color = 'default';
        let label = v;
        if (v === 'SUCCESS') { color = 'green'; label = '成功'; }
        else if (v === 'FAIL') { color = 'red'; label = '失败'; }
        else if (v === 'DUPLICATE') { color = 'gold'; label = '重复'; }
        else if (v === 'REJECTED') { color = 'orange'; label = '拒绝'; }
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: '错误说明',
      dataIndex: 'errorMessage',
      width: 250,
      render: (v: string | null) => v ? <Text type="danger">{v}</Text> : <Text type="secondary">无</Text>,
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          onClick={() => {
            setSelectedLog(record);
            setPayloadVisible(true);
          }}
        >
          查看报文
        </Button>
      ),
    },
  ];

  const tabItems = [
    {
      key: 'status',
      label: '采集状态',
      children: (
        <Card
          bordered={false}
          className="glass-panel animate-fade-in-up"
          extra={
            <Button icon={<ReloadOutlined />} onClick={() => refetchStatus()}>
              刷新
            </Button>
          }
        >
          <Table
            rowKey="measurePointId"
            columns={statusColumns}
            dataSource={statusList}
            loading={statusLoading}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <Empty description={selectedOrgId ? '该组织下暂无仪表' : '请选择组织单元查看仪表状态'} /> }}
          />
        </Card>
      ),
    },
    {
      key: 'readings',
      label: '历史读数',
      children: (
        <Card bordered={false} className="glass-panel animate-fade-in-up">
          <Form layout="inline" style={{ marginBottom: 16 }}>
            <Form.Item label="仪表编号">
              <Input
                placeholder="输入仪表编号"
                value={readingFilters.meterId}
                onChange={(e) => setReadingFilters((prev) => ({ ...prev, meterId: e.target.value }))}
                allowClear
              />
            </Form.Item>
            <Form.Item label="时间范围">
              <RangePicker
                picker="month"
                value={readingFilters.dateRange}
                onChange={(dates) => setReadingFilters((prev) => ({ ...prev, dateRange: dates as [dayjs.Dayjs, dayjs.Dayjs] | null }))}
              />
            </Form.Item>
            <Form.Item>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => setSearchTrigger((n) => n + 1)}
              >
                查询
              </Button>
            </Form.Item>
          </Form>
          <Table
            rowKey="id"
            columns={readingColumns}
            dataSource={readings}
            loading={readingsLoading}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      ),
    },
  ];

  if (isAdmin) {
    tabItems.push({
      key: 'logs',
      label: '采集接收日志',
      children: (
        <Card
          bordered={false}
          className="glass-panel animate-fade-in-up"
          extra={
            <Button icon={<ReloadOutlined />} onClick={() => refetchLogs()}>
              刷新
            </Button>
          }
        >
          <Form layout="inline" style={{ marginBottom: 16 }}>
            <Form.Item label="仪表编号">
              <Input
                placeholder="按外部仪表编号过滤"
                value={logFilters.meterId}
                onChange={(e) => setLogFilters((prev) => ({ ...prev, meterId: e.target.value, page: 1 }))}
                allowClear
                style={{ width: 180 }}
              />
            </Form.Item>
            <Form.Item label="状态">
              <Select
                placeholder="全部状态"
                value={logFilters.status}
                onChange={(v) => setLogFilters((prev) => ({ ...prev, status: v, page: 1 }))}
                allowClear
                style={{ width: 120 }}
                options={[
                  { value: 'SUCCESS', label: '成功' },
                  { value: 'FAIL', label: '失败' },
                  { value: 'DUPLICATE', label: '重复' },
                  { value: 'REJECTED', label: '拒绝' },
                ]}
              />
            </Form.Item>
            <Form.Item>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => setLogSearchTrigger((n) => n + 1)}
              >
                查询
              </Button>
            </Form.Item>
          </Form>
          <Table
            rowKey="id"
            columns={logsColumns}
            dataSource={logData?.data || []}
            loading={logsLoading}
            scroll={{ x: 'max-content' }}
            pagination={{
              current: logFilters.page,
              pageSize: logFilters.limit,
              total: logData?.total || 0,
              showSizeChanger: true,
              onChange: (page, pageSize) => {
                setLogFilters((prev) => ({ ...prev, page, limit: pageSize || 10 }));
              },
            }}
          />
        </Card>
      ),
    });

    tabItems.push({
      key: 'governance',
      label: '数据接入治理',
      children: (
        <div className="animate-fade-in-up" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
              配置和管理采集源头设备、通信凭证（机机接口认证Token）以及外部数据映射规则。
            </span>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                sourceForm.resetFields();
                setSourceModalVisible(true);
              }}
            >
              注册采集源
            </Button>
          </div>

          <Card bordered={false} className="glass-panel" loading={sourcesLoading}>
            {sources.length === 0 ? (
              <Empty description="暂无注册采集源，请点击右上角注册新数据源" />
            ) : (
              <Collapse ghost expandIconPosition="end" defaultActiveKey={sources.length > 0 ? [sources[0].id] : []}>
                {sources.map((source) => (
                  <Collapse.Panel
                    key={source.id}
                    header={
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingRight: '12px' }}>
                        <Space size="middle">
                          <span style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-title)' }}>
                            {source.name}
                          </span>
                          <Tag color={
                            source.type === 'REST_PUSH' ? 'blue' :
                            source.type === 'MQTT_SUBSCRIBE' ? 'green' :
                            source.type === 'OPC_UA' ? 'purple' : 'default'
                          }>
                            {source.type}
                          </Tag>
                          {source.manager && (
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                              负责人: {source.manager}
                            </span>
                          )}
                        </Space>
                        <Space onClick={(e) => e.stopPropagation()}>
                          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                            全局启用:
                          </span>
                          <Switch
                            checked={source.isActive}
                            onChange={async (checked) => {
                              try {
                                await request.put(`/instrument/source/${source.id}/status`, { isActive: checked });
                                message.success(`${checked ? '已启用' : '已停用'}数据源 ${source.name}`);
                                refetchSources();
                              } catch (err: any) {
                                message.error(err?.message || '状态切换失败');
                              }
                            }}
                          />
                        </Space>
                      </div>
                    }
                    style={{
                      marginBottom: '16px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      overflow: 'hidden',
                    }}
                  >
                    <div style={{ padding: '8px 16px 16px 16px' }}>
                      {source.remarks && (
                        <div style={{
                          marginBottom: '20px',
                          color: 'var(--text-secondary)',
                          fontSize: '13px',
                          background: 'rgba(255, 255, 255, 0.02)',
                          padding: '10px 12px',
                          borderRadius: '6px',
                          borderLeft: '3px solid #1890ff',
                        }}>
                          <InfoCircleOutlined style={{ marginRight: '6px', color: '#1890ff' }} />
                          <strong>备注说明：</strong>
                          {source.remarks}
                        </div>
                      )}

                      <Row gutter={[24, 24]}>
                        <Col xs={24} lg={12}>
                          <Card
                            title={
                              <Space>
                                <KeyOutlined style={{ color: '#1890ff' }} />
                                <span>接口凭证管理</span>
                              </Space>
                            }
                            size="small"
                            bordered={false}
                            style={{ background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}
                            extra={
                              <Button
                                type="primary"
                                ghost
                                size="small"
                                icon={<PlusOutlined />}
                                onClick={() => {
                                  setSelectedSourceId(source.id);
                                  credentialForm.resetFields();
                                  setCredentialModalVisible(true);
                                }}
                              >
                                轮换/生成新凭证
                              </Button>
                            }
                          >
                            <Table
                              rowKey="id"
                              size="small"
                              pagination={false}
                              dataSource={source.credentials || []}
                              columns={[
                                {
                                  title: '创建时间',
                                  dataIndex: 'createdAt',
                                  render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm:ss'),
                                },
                                {
                                  title: '失效截止时间',
                                  dataIndex: 'expireAt',
                                  render: (v: string | null) => v ? dayjs(v).format('YYYY-MM-DD HH:mm:ss') : '永不过期',
                                },
                                {
                                  title: '状态',
                                  dataIndex: 'isActive',
                                  render: (v: boolean) => (
                                    <Tag color={v ? 'green' : 'red'}>{v ? '当前有效' : '已废弃'}</Tag>
                                  ),
                                },
                              ]}
                              locale={{ emptyText: '暂无有效凭证，请点击右上角生成' }}
                            />
                          </Card>
                        </Col>

                        <Col xs={24} lg={12}>
                          <Card
                            title={
                              <Space>
                                <ApiOutlined style={{ color: '#52c41a' }} />
                                <span>仪表路由映射</span>
                              </Space>
                            }
                            size="small"
                            bordered={false}
                            style={{ background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}
                            extra={
                              <Button
                                type="primary"
                                ghost
                                size="small"
                                icon={<PlusOutlined />}
                                onClick={() => {
                                  setSelectedSourceId(source.id);
                                  mapForm.resetFields();
                                  setMapModalVisible(true);
                                }}
                              >
                                添加映射
                              </Button>
                            }
                          >
                            <Table
                              rowKey="id"
                              size="small"
                              pagination={false}
                              dataSource={source.sourceMaps || []}
                              columns={[
                                {
                                  title: '外部仪表编号 (Meter ID)',
                                  dataIndex: 'externalMeterId',
                                },
                                {
                                  title: '系统内部物理计量点',
                                  key: 'measurePoint',
                                  render: (_, rec) => (
                                    <Tooltip title={`编码: ${rec.measurePoint?.code}`}>
                                      <Tag color="cyan">{rec.measurePoint?.name || '未知计量点'}</Tag>
                                    </Tooltip>
                                  ),
                                },
                                {
                                  title: '接收开关',
                                  dataIndex: 'isActive',
                                  render: (v: boolean, rec) => (
                                    <Switch
                                      size="small"
                                      checked={v}
                                      onChange={async (checked) => {
                                        try {
                                          await request.put(`/instrument/source/map/${rec.id}/status`, { isActive: checked });
                                          message.success(`${checked ? '已开启' : '已暂停'}仪表数据接收`);
                                          refetchSources();
                                        } catch (err: any) {
                                          message.error(err?.message || '状态切换失败');
                                        }
                                      }}
                                    />
                                  ),
                                },
                              ]}
                              locale={{ emptyText: '暂无关联仪表，请点击右上角添加映射' }}
                            />
                          </Card>
                        </Col>
                      </Row>
                    </div>
                  </Collapse.Panel>
                ))}
              </Collapse>
            )}
          </Card>
        </div>
      ),
    });
  }

  return (
    <Layout style={{ minHeight: '100%', background: 'transparent' }}>
      <Sider
        width={280}
        theme="light"
        breakpoint="lg"
        collapsedWidth={0}
        onBreakpoint={(broken) => setSiderBroken(broken)}
        trigger={null}
        className="glass-panel"
        style={{ padding: '24px 16px', overflowY: 'auto', marginRight: '20px' }}
      >
        <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>组织架构筛选</span>
        </div>
        <div style={{ overflow: 'auto' }}>
          {treeData.length > 0 ? (
            <Tree
              treeData={treeData as any}
              fieldNames={{ title: 'name', key: 'id', children: 'children' }}
              onSelect={handleTreeSelect}
              defaultExpandAll
            />
          ) : (
            <Empty description="暂无组织数据" />
          )}
        </div>
      </Sider>
      <Content style={{ background: 'transparent', overflowY: 'auto' }}>
        <div style={{ marginBottom: 24 }} className="animate-fade-in">
          <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>
            {siderBroken && (
              <span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}>
                <MenuUnfoldOutlined />
              </span>
            )}
            仪表采集管理 {selectedOrgName && <Tag color="blue" style={{ marginLeft: 8 }}>{selectedOrgName}</Tag>}
          </h2>
          <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
            监控各组织单元下智能抄表/数据采集的实时在线状态，并查询计量点的历史采集明细数据。
          </Text>
        </div>
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />

        <Modal
          title="原始报文详情"
          open={payloadVisible}
          onCancel={() => {
            setPayloadVisible(false);
            setSelectedLog(null);
          }}
          footer={[
            <Button key="close" onClick={() => {
              setPayloadVisible(false);
              setSelectedLog(null);
            }}>
              关闭
            </Button>
          ]}
          width={700}
        >
          {selectedLog && (
            <div>
              <div style={{ marginBottom: 12 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <div><strong>接收时间：</strong>{dayjs(selectedLog.receivedAt).format('YYYY-MM-DD HH:mm:ss')}</div>
                  <div><strong>来源系统：</strong>{selectedLog.sourceName || '-'}</div>
                  <div><strong>外部仪表编号：</strong>{selectedLog.externalMeterId || '-'}</div>
                  <div><strong>客户端 IP：</strong>{selectedLog.ipAddress || '-'}</div>
                  <div>
                    <strong>处理状态：</strong>
                    <Tag color={
                      selectedLog.status === 'SUCCESS' ? 'green' :
                      selectedLog.status === 'FAIL' ? 'red' :
                      selectedLog.status === 'DUPLICATE' ? 'gold' : 'orange'
                    }>
                      {selectedLog.status}
                    </Tag>
                  </div>
                  {selectedLog.errorMessage && (
                    <div><strong>错误原因：</strong><Text type="danger">{selectedLog.errorMessage}</Text></div>
                  )}
                </Space>
              </div>
              <div><strong>原始 Payload 报文：</strong></div>
              <pre style={{
                background: '#f1f5f9',
                padding: '12px',
                borderRadius: '8px',
                maxHeight: '350px',
                overflowY: 'auto',
                fontSize: '12px',
                fontFamily: 'monospace',
                marginTop: 6,
                border: '1px solid #cbd5e1',
              }}>
                {JSON.stringify(selectedLog.payload, null, 2)}
              </pre>
            </div>
          )}
        </Modal>

        {/* 注册采集源 Modal */}
        <Modal
          title="注册数据采集源"
          open={sourceModalVisible}
          onCancel={() => setSourceModalVisible(false)}
          onOk={() => {
            sourceForm.validateFields().then(async (values) => {
              try {
                await request.post('/instrument/source', values);
                message.success('采集源注册成功');
                setSourceModalVisible(false);
                refetchSources();
              } catch (err: any) {
                message.error(err?.message || '注册失败');
              }
            });
          }}
          destroyOnClose
        >
          <Form form={sourceForm} layout="vertical" initialValues={{ type: 'REST_PUSH' }}>
            <Form.Item
              name="name"
              label="采集源名称"
              rules={[{ required: true, message: '请输入采集源名称，如：一号车间DCS系统' }]}
            >
              <Input placeholder="一号车间DCS系统" />
            </Form.Item>
            <Form.Item
              name="type"
              label="通讯采集协议"
              rules={[{ required: true, message: '请选择协议类型' }]}
            >
              <Select options={[
                { value: 'REST_PUSH', label: 'HTTP REST Push (主动推送)' },
                { value: 'MQTT_SUBSCRIBE', label: 'MQTT Subscribe (订阅通道)' },
                { value: 'OPC_UA', label: 'OPC UA 网关直连' },
                { value: 'OTHER', label: '其他自定义协议' },
              ]} />
            </Form.Item>
            <Form.Item
              name="manager"
              label="负责人姓名"
            >
              <Input placeholder="张工" />
            </Form.Item>
            <Form.Item
              name="remarks"
              label="备注说明"
            >
              <Input.TextArea placeholder="记录通讯网络拓扑、服务器IP、采集配置规则等信息" rows={3} />
            </Form.Item>
          </Form>
        </Modal>

        {/* 生成凭证 Modal */}
        <Modal
          title="生成 API 访问凭证"
          open={credentialModalVisible}
          onCancel={() => setCredentialModalVisible(false)}
          onOk={() => {
            credentialForm.validateFields().then(async (values) => {
              try {
                const payload = {
                  expireAt: values.expireAt ? values.expireAt.toISOString() : undefined,
                };
                const res: any = await request.post(`/instrument/source/${selectedSourceId}/credential`, payload);
                setGeneratedToken(res.plainToken);
                setCredentialModalVisible(false);
                setTokenDisplayVisible(true);
                refetchSources();
              } catch (err: any) {
                message.error(err?.message || '凭证生成失败');
              }
            });
          }}
          destroyOnClose
        >
          <div style={{ marginBottom: '16px', color: 'var(--text-secondary)' }}>
            <Text type="warning" strong>⚠️ 轮换警示：</Text>
            生成新凭证将会使该采集源下所有历史旧凭证<strong>立即失效</strong>，导致正在向系统上报数据的采集器因鉴权失败中断。请知悉！
          </div>
          <Form form={credentialForm} layout="vertical">
            <Form.Item
              name="expireAt"
              label="凭证失效日期（选填）"
              extra="不填则默认为永不过期。"
            >
              <DatePicker style={{ width: '100%' }} showTime format="YYYY-MM-DD HH:mm:ss" />
            </Form.Item>
          </Form>
        </Modal>

        {/* Token 展示与复制 Modal */}
        <Modal
          title={
            <Space>
              <LockOutlined style={{ color: '#52c41a' }} />
              <span>API Token 凭证生成成功</span>
            </Space>
          }
          open={tokenDisplayVisible}
          closable={false}
          maskClosable={false}
          footer={[
            <Button
              key="confirm"
              type="primary"
              onClick={() => {
                setTokenDisplayVisible(false);
                setGeneratedToken('');
              }}
            >
              我已复制并妥善保管
            </Button>
          ]}
        >
          <div style={{ marginBottom: '16px' }}>
            <Text type="danger" strong style={{ fontSize: '15px' }}>
              请务必立即复制并安全保管以下 Token！
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: '13px' }}>
              为了系统安全性，数据库仅存储 Token 的单向 Hash 摘要。关闭此窗口后，您将<strong>无法再次查看或恢复</strong>此明文 Token，丢失后仅能重新轮换生成。
            </Text>
          </div>

          <div
            style={{
              background: '#f1f5f9',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            <code style={{
              fontFamily: 'monospace',
              fontSize: '14px',
              wordBreak: 'break-all',
              flex: 1,
              userSelect: 'all',
              color: '#0f172a',
              fontWeight: 'bold',
            }}>
              {generatedToken}
            </code>
            <Button
              type="primary"
              icon={<CopyOutlined />}
              onClick={() => {
                navigator.clipboard.writeText(generatedToken);
                message.success('Token 已复制到剪贴板');
              }}
            >
              复制
            </Button>
          </div>
        </Modal>

        {/* 新增仪表映射 Modal */}
        <Modal
          title="建立物理计量点映射"
          open={mapModalVisible}
          onCancel={() => setMapModalVisible(false)}
          onOk={() => {
            mapForm.validateFields().then(async (values) => {
              try {
                await request.post(`/instrument/source/${selectedSourceId}/map`, values);
                message.success('映射关系绑定成功');
                setMapModalVisible(false);
                refetchSources();
              } catch (err: any) {
                message.error(err?.message || '绑定失败');
              }
            });
          }}
          destroyOnClose
        >
          <Form form={mapForm} layout="vertical">
            <Form.Item
              name="externalMeterId"
              label="外部报送仪表编号 (Meter ID)"
              rules={[
                { required: true, message: '请输入物理仪表上报时 payload 中的仪表ID' },
                { max: 50, message: '长度不能超过50个字符' }
              ]}
              extra="对应数采网关或第三方平台发来的报文 payload 中标识仪表表号的唯一 key。"
            >
              <Input placeholder="METER-ELEC-001" />
            </Form.Item>
            <Form.Item
              name="measurePointId"
              label="绑定系统内物理计量点"
              rules={[{ required: true, message: '请选择要绑定映射的系统计量点' }]}
            >
              <Select
                showSearch
                placeholder="搜索并选择物理计量点"
                optionFilterProp="children"
                filterOption={(input, option) =>
                  ((option?.label ?? '') as string).toLowerCase().includes(input.toLowerCase())
                }
                options={measurePoints.map((mp: any) => ({
                  value: mp.id,
                  label: `[${mp.code}] ${mp.name} (${mp.energyType?.name || ''})`,
                }))}
              />
            </Form.Item>
          </Form>
        </Modal>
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

export default InstrumentPage;
