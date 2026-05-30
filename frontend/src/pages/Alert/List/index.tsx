import React, { useState } from 'react';
import {
  Layout,
  Card,
  Tree,
  Table,
  Button,
  Form,
  Select,
  Checkbox,
  Space,
  Tag,
  Typography,
  message,
  Empty,
  Tooltip,
  Drawer,
  Input,
  Row,
  Col,
  Statistic,
} from 'antd';
import {
  BellOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SearchOutlined,
  ExclamationCircleOutlined,
  AuditOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import { hasRole } from '../../../utils/permission';
import dayjs from 'dayjs';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;
const { TextArea } = Input;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
  children?: OrgNode[];
}

interface AlertRecord {
  id: string;
  ruleId: string;
  measurePointId: string | null;
  orgUnitId: string;
  triggeredAt: string;
  level: 'INFO' | 'WARNING' | 'CRITICAL';
  description: string;
  status: 'OPEN' | 'HANDLING' | 'CLOSED';
  handledBy: string | null;
  handledAt: string | null;
  handleNote: string | null;
  orgUnit: {
    id: string;
    name: string;
  };
  measurePoint: {
    id: string;
    name: string;
  } | null;
  rule: {
    id: string;
    energyType: {
      id: string;
      name: string;
      standardUnit: string;
    };
  };
}

const AlertList: React.FC = () => {
  const queryClient = useQueryClient();

  // 当前登录用户权限判断
  const canHandle = hasRole('ADMIN', 'ENERGY_OFFICER', 'ORG_MANAGER');

  // 页面过滤状态
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [filterLevel, setFilterLevel] = useState<string>('ALL');
  const [includeChildren, setIncludeChildren] = useState<boolean>(true);
  const [siderBroken, setSiderBroken] = useState(false);

  // 处理抽屉状态
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [currentRecord, setCurrentRecord] = useState<AlertRecord | null>(null);
  const [form] = Form.useForm();

  // 1. 查询组织架构树
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 2. 查询预警记录
  const { data: records = [], isLoading } = useQuery<AlertRecord[]>({
    queryKey: ['/alert-records', selectedOrgId, filterStatus, filterLevel, includeChildren],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      const params: any = {
        orgUnitId: selectedOrgId,
        includeChildren: includeChildren ? 'true' : 'false',
      };
      if (filterStatus !== 'ALL') params.status = filterStatus;
      if (filterLevel !== 'ALL') params.level = filterLevel;

      return (await request.get('/alert-records', { params })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 3. Mutation: 协同处理告警
  const handleMutation = useMutation({
    mutationFn: async ({ id, status, handleNote }: { id: string; status: string; handleNote: string }) => {
      return request.post(`/alert-records/${id}/handle`, { status, handleNote });
    },
    onSuccess: (_, variables) => {
      message.success(variables.status === 'CLOSED' ? '预警已成功处理并归档关闭' : '预警已标记为处理中');
      setIsDrawerOpen(false);
      setCurrentRecord(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['/alert-records'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '操作失败');
    },
  });

  // 辅助：生成树形组件数据并渲染 Pill Tags
  const buildTreeData = (nodes: OrgNode[]): any[] => {
    return nodes.map((node) => {
      let tagColor = '#94a3b8';
      let tagBg = '#f1f5f9';
      let border = '1px solid #e2e8f0';
      let label = '未知';

      if (node.level === 'GROUP') {
        tagColor = '#2563eb';
        tagBg = '#eff6ff';
        border = '1px solid #dbeafe';
        label = '集团';
      } else if (node.level === 'SUBSIDIARY') {
        tagColor = '#059669';
        tagBg = '#ecfdf5';
        border = '1px solid #d1fae5';
        label = '公司';
      } else if (node.level === 'FACTORY') {
        tagColor = '#ea580c';
        tagBg = '#fff7ed';
        border = '1px solid #ffedd5';
        label = '工厂';
      } else if (node.level === 'WORKSHOP') {
        tagColor = '#7c3aed';
        tagBg = '#f5f3ff';
        border = '1px solid #e0e7ff';
        label = '车间';
      }

      return {
        title: (
          <span style={{ display: 'flex', alignItems: 'center', height: '26px' }}>
            <span style={{ color: '#334155', fontWeight: node.level === 'GROUP' || node.level === 'SUBSIDIARY' ? 600 : 400 }}>
              {node.name}
            </span>
            <span
              style={{
                marginLeft: 8,
                fontSize: 10,
                color: tagColor,
                background: tagBg,
                border,
                borderRadius: 12,
                padding: '1px 6px',
                lineHeight: '1.2',
                fontWeight: 500,
                scale: '0.9',
              }}
            >
              {label}
            </span>
          </span>
        ),
        key: node.id,
        children: node.children ? buildTreeData(node.children) : [],
      };
    });
  };

  const treeData = buildTreeData(orgUnits);

  // 初始选中第一个节点
  React.useEffect(() => {
    if (orgUnits.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgUnits[0].id);
      setSelectedOrgName(orgUnits[0].name);
    }
  }, [orgUnits, selectedOrgId]);

  const handleSelectOrg = (selectedKeys: any, info: any) => {
    if (selectedKeys.length > 0) {
      setSelectedOrgId(selectedKeys[0]);
      const rawNode = orgUnits.flatMap(function traverse(node): any {
        if (node.id === selectedKeys[0]) return [node];
        return node.children ? node.children.flatMap(traverse) : [];
      })[0];
      setSelectedOrgName(rawNode?.name || info.node.key);
    }
  };

  // 统计指标计算 (仅基于当前列表数据计算作为看板展示)
  const openCount = records.filter((r) => r.status === 'OPEN').length;
  const handlingCount = records.filter((r) => r.status === 'HANDLING').length;
  const todayCount = records.filter((r) => dayjs(r.triggeredAt).isSame(dayjs(), 'day')).length;
  const monthCount = records.filter((r) => dayjs(r.triggeredAt).isSame(dayjs(), 'month')).length;

  const openHandleDrawer = (record: AlertRecord) => {
    setCurrentRecord(record);
    form.setFieldsValue({
      status: record.status === 'OPEN' ? 'HANDLING' : record.status,
      handleNote: record.handleNote || '',
    });
    setIsDrawerOpen(true);
  };

  const columns = [
    {
      title: '触发时间',
      dataIndex: 'triggeredAt',
      key: 'triggeredAt',
      width: 170,
      render: (val: string) => (
        <span style={{ color: '#475569', fontSize: 13, fontWeight: 500 }}>
          {dayjs(val).format('YYYY-MM-DD HH:mm:ss')}
        </span>
      ),
    },
    {
      title: '组织节点',
      dataIndex: ['orgUnit', 'name'],
      key: 'orgName',
      width: 140,
    },
    {
      title: '预警级别',
      dataIndex: 'level',
      key: 'level',
      width: 110,
      render: (level: string) => {
        switch (level) {
          case 'CRITICAL':
            return (
              <span
                style={{
                  color: '#dc2626',
                  background: '#fef2f2',
                  border: '1px solid #fee2e2',
                  borderRadius: 12,
                  padding: '2px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                严重突增
              </span>
            );
          case 'WARNING':
            return (
              <span
                style={{
                  color: '#d97706',
                  background: '#fffbeb',
                  border: '1px solid #fef3c7',
                  borderRadius: 12,
                  padding: '2px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                警告突降
              </span>
            );
          default:
            return (
              <span
                style={{
                  color: '#2563eb',
                  background: '#eff6ff',
                  border: '1px solid #dbeafe',
                  borderRadius: 12,
                  padding: '2px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                普通提示
              </span>
            );
        }
      },
    },
    {
      title: '预警详情描述',
      dataIndex: 'description',
      key: 'description',
      width: 320,
      render: (text: string) => (
        <div style={{ fontSize: 13, color: '#334155', fontWeight: 500, wordBreak: 'break-all', whiteSpace: 'normal', lineHeight: '1.5' }}>
          {text}
        </div>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status: string) => {
        switch (status) {
          case 'OPEN':
            return <Tag color="error">未处理</Tag>;
          case 'HANDLING':
            return <Tag color="warning">处理中</Tag>;
          case 'CLOSED':
            return <Tag color="success">已关闭</Tag>;
          default:
            return <Tag>{status}</Tag>;
        }
      },
    },
    {
      title: '处理信息',
      key: 'handleInfo',
      width: 240,
      render: (_: any, record: AlertRecord) => {
        if (record.status === 'OPEN') {
          return <span style={{ color: '#94a3b8', fontSize: 12 }}>-</span>;
        }
        return (
          <div style={{ fontSize: 12, color: '#64748b' }}>
            <div>批注: {record.handleNote || '未填写'}</div>
            {record.handledAt && (
              <div style={{ fontSize: 11, marginTop: 2, color: '#94a3b8' }}>
                已于 {dayjs(record.handledAt).format('MM-DD HH:mm')} 归档
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: AlertRecord) => (
        <Space size="middle">
          {canHandle ? (
            <Button
              type="text"
              icon={<AuditOutlined />}
              onClick={() => openHandleDrawer(record)}
              style={{ color: record.status === 'CLOSED' ? '#94a3b8' : 'var(--primary-color)', padding: 0 }}
            >
              {record.status === 'CLOSED' ? '查看' : '处理'}
            </Button>
          ) : (
            <Text type="secondary">-</Text>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Layout style={{ minHeight: '100%', background: 'transparent' }}>
      <Sider
        width={280}
        theme="light"
        breakpoint="lg"
        collapsedWidth={0}
        trigger={null}
        onBreakpoint={(broken) => setSiderBroken(broken)}
        className="glass-panel"
        style={{
          padding: '24px 16px',
          overflowY: 'auto',
          marginRight: '20px',
        }}
      >
        <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            组织架构筛选
          </span>
        </div>
        {orgUnits.length > 0 ? (
          <Tree
            treeData={treeData}
            defaultExpandAll
            selectedKeys={selectedOrgId ? [selectedOrgId] : []}
            onSelect={handleSelectOrg}
            style={{ background: 'transparent' }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="无组织架构数据" />
        )}
      </Sider>

      <Content style={{ background: 'transparent', overflowY: 'auto' }}>
        <div style={{ marginBottom: 24 }} className="animate-fade-in">
          <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>
            {siderBroken && (<span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}><MenuUnfoldOutlined /></span>)}
            预警消息列表 — {selectedOrgName || '未选择组织'}
          </h2>
          <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
            系统根据预警规则自动计算出的能耗突增/突降列表，支持手工排查、写入排查记录并归档关闭。
          </Text>
        </div>

        {/* 顶部统计卡片 */}
        <Row gutter={16} style={{ marginBottom: 24 }} className="animate-fade-in-up">
          <Col span={6}>
            <Card bordered={false} className="glass-card-emerald">
              <Statistic
                title={<span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>未处理预警</span>}
                value={openCount}
                valueStyle={{ color: '#EF4444', fontWeight: 800, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                prefix={<ExclamationCircleOutlined style={{ marginRight: 6 }} />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card bordered={false} className="glass-card-blue">
              <Statistic
                title={<span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>处理中预警</span>}
                value={handlingCount}
                valueStyle={{ color: '#F59E0B', fontWeight: 800, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                prefix={<ClockCircleOutlined style={{ marginRight: 6 }} />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card bordered={false} className="glass-card-blue">
              <Statistic
                title={<span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>今日新增告警</span>}
                value={todayCount}
                valueStyle={{ color: '#3B82F6', fontWeight: 800, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                prefix={<BellOutlined style={{ marginRight: 6 }} />}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card bordered={false} className="glass-card-emerald">
              <Statistic
                title={<span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 500 }}>本月累计告警</span>}
                value={monthCount}
                valueStyle={{ color: 'var(--primary-color)', fontWeight: 800, fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                prefix={<CheckCircleOutlined style={{ marginRight: 6 }} />}
              />
            </Card>
          </Col>
        </Row>

        {/* 筛选过滤工具栏 */}
        <Card bordered={false} className="glass-panel animate-fade-in" bodyStyle={{ padding: '16px 24px' }} style={{ marginBottom: 20 }}>
          <Space size="large" wrap>
            <Space>
              <span style={{ fontSize: 13, fontWeight: 500, color: '#475569' }}>状态:</span>
              <Select value={filterStatus} onChange={setFilterStatus} style={{ width: 130 }}>
                <Select.Option value="ALL">全部状态</Select.Option>
                <Select.Option value="OPEN">未处理</Select.Option>
                <Select.Option value="HANDLING">处理中</Select.Option>
                <Select.Option value="CLOSED">已关闭</Select.Option>
              </Select>
            </Space>
            <Space>
              <span style={{ fontSize: 13, fontWeight: 500, color: '#475569' }}>级别:</span>
              <Select value={filterLevel} onChange={setFilterLevel} style={{ width: 130 }}>
                <Select.Option value="ALL">全部级别</Select.Option>
                <Select.Option value="CRITICAL">严重突增</Select.Option>
                <Select.Option value="WARNING">警告突降</Select.Option>
              </Select>
            </Space>
            <Checkbox checked={includeChildren} onChange={(e) => setIncludeChildren(e.target.checked)}>
              包含子组织数据
            </Checkbox>
          </Space>
        </Card>

        {/* 告警列表表格 */}
        <Card bordered={false} className="glass-panel animate-fade-in-up">
          <Table
            dataSource={records}
            columns={columns}
            rowKey="id"
            loading={isLoading}
            scroll={{ x: 1190 }}
            pagination={{ pageSize: 10, showTotal: (total) => `共 ${total} 条记录` }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="当前筛选条件下无预警消息" /> }}
          />
        </Card>

        {/* 处理预警抽屉 */}
        <Drawer
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AuditOutlined style={{ color: 'var(--primary-color)', fontSize: 18 }} />
              <span style={{ fontWeight: 700, color: '#0f172a' }}>预警协调处置</span>
            </div>
          }
          placement="right"
          width={450}
          onClose={() => setIsDrawerOpen(false)}
          open={isDrawerOpen}
          destroyOnClose
        >
          {currentRecord && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <Card type="inner" title="预警详情" style={{ borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
                  <div>
                    <Text type="secondary">所属组织：</Text>
                    <Text strong>{currentRecord.orgUnit.name}</Text>
                  </div>
                  <div>
                    <Text type="secondary">预警级别：</Text>
                    <Tag color={currentRecord.level === 'CRITICAL' ? 'red' : 'orange'}>
                      {currentRecord.level === 'CRITICAL' ? '严重突增' : '警告突降'}
                    </Tag>
                  </div>
                  <div>
                    <Text type="secondary">触发时间：</Text>
                    <Text>{dayjs(currentRecord.triggeredAt).format('YYYY-MM-DD HH:mm:ss')}</Text>
                  </div>
                  <div>
                    <Text type="secondary">异常描述：</Text>
                    <div style={{ marginTop: 4, padding: 8, background: '#ffffff', borderRadius: 4, border: '1px solid #e2e8f0', color: '#334155' }}>
                      {currentRecord.description}
                    </div>
                  </div>
                </div>
              </Card>

              <Form
                form={form}
                layout="vertical"
                onFinish={(values) =>
                  handleMutation.mutate({
                    id: currentRecord.id,
                    ...values,
                  })
                }
              >
                <Form.Item
                  name="status"
                  label="处置决策状态"
                  rules={[{ required: true, message: '请选择处置状态' }]}
                >
                  <Select placeholder="请选择状态" disabled={currentRecord.status === 'CLOSED' && !canHandle}>
                    <Select.Option value="HANDLING">标记为：处理中 (排查故障/调校中)</Select.Option>
                    <Select.Option value="CLOSED">标记为：已关闭 (核实已完成/归档)</Select.Option>
                  </Select>
                </Form.Item>

                <Form.Item
                  name="handleNote"
                  label="排查日志/处置意见"
                  rules={[
                    { required: true, message: '请输入具体的排查核实详情或处置方案' },
                    { min: 2, message: '处置意见不能少于2个字符' },
                  ]}
                >
                  <TextArea
                    rows={4}
                    placeholder="例如：经现场排查，为供热阀门爆裂发生蒸汽泄漏导致突增，已于当日下午2点抢修完毕。数据真实，确认闭环。"
                    disabled={currentRecord.status === 'CLOSED' && !canHandle}
                    style={{ borderRadius: 6 }}
                  />
                </Form.Item>

                {currentRecord.status !== 'CLOSED' && canHandle && (
                  <Form.Item style={{ marginTop: 24 }}>
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={handleMutation.isPending}
                      block
                      style={{
                        height: 40,
                        borderRadius: 6,
                        background: 'var(--primary-color)',
                        border: 'none',
                        boxShadow: '0 4px 12px rgba(15, 111, 222, 0.15)',
                      }}
                    >
                      提交处置方案
                    </Button>
                  </Form.Item>
                )}
              </Form>
            </div>
          )}
        </Drawer>
      </Content>
    </Layout>
  );
};

export default AlertList;
