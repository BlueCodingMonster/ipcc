import React, { useState } from 'react';
import {
  Layout,
  Card,
  Tree,
  Table,
  Button,
  Modal,
  Form,
  InputNumber,
  Select,
  Switch,
  Space,
  Tag,
  Typography,
  message,
  Popconfirm,
  Empty,
  Tooltip,
  Row,
  Col,
  Statistic,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SlidersOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
  BuildOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import { hasRole } from '../../../utils/permission';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
  children?: OrgNode[];
}

interface EnergyType {
  id: string;
  name: string;
  code: string;
  standardUnit: string;
}

interface AlertRule {
  id: string;
  orgUnitId: string;
  energyTypeId: string;
  thresholdIncrease: number;
  thresholdDecrease: number;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  orgUnit: {
    id: string;
    name: string;
  };
  energyType: {
    id: string;
    name: string;
    code: string;
    standardUnit: string;
  };
}

const AlertRules: React.FC = () => {
  const queryClient = useQueryClient();

  // 当前登录用户权限判断（预警规则配置仅 ADMIN 和 ORG_MANAGER 可操作）
  const canEdit = hasRole('ADMIN', 'ORG_MANAGER');

  // 页面状态
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [siderBroken, setSiderBroken] = useState(false);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  
  // 弹窗状态
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [form] = Form.useForm();

  // 1. 查询组织架构树
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 2. 查询全部能源品类
  const { data: energyTypes = [] } = useQuery<EnergyType[]>({
    queryKey: ['/energy-types'],
    queryFn: async () => (await request.get('/energy-types')) as any,
  });

  // 3. 查询选定组织的预警规则
  const { data: rules = [], isLoading } = useQuery<AlertRule[]>({
    queryKey: ['/alert-rules', selectedOrgId],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      return (await request.get('/alert-rules', {
        params: { orgUnitId: selectedOrgId },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 4. Mutation: 新增/修改规则
  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingRule) {
        return request.put(`/alert-rules/${editingRule.id}`, values);
      } else {
        return request.post('/alert-rules', {
          orgUnitId: selectedOrgId,
          ...values,
        });
      }
    },
    onSuccess: () => {
      message.success(editingRule ? '规则修改成功' : '规则配置添加成功');
      setIsModalOpen(false);
      setEditingRule(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['/alert-rules'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '操作失败');
    },
  });

  // 5. Mutation: 删除规则
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return request.delete(`/alert-rules/${id}`);
    },
    onSuccess: () => {
      message.success('规则删除成功');
      queryClient.invalidateQueries({ queryKey: ['/alert-rules'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '删除失败');
    },
  });

  // 6. Mutation: 快捷切换启用/禁用状态
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return request.put(`/alert-rules/${id}`, { isActive });
    },
    onSuccess: () => {
      message.success('规则状态更新成功');
      queryClient.invalidateQueries({ queryKey: ['/alert-rules'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '状态切换失败');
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

  const showAddModal = () => {
    setEditingRule(null);
    form.setFieldsValue({
      thresholdIncrease: 3.0,
      thresholdDecrease: 0.2,
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const showEditModal = (rule: AlertRule) => {
    setEditingRule(rule);
    form.setFieldsValue({
      energyTypeId: rule.energyTypeId,
      thresholdIncrease: rule.thresholdIncrease,
      thresholdDecrease: rule.thresholdDecrease,
      isActive: rule.isActive,
    });
    setIsModalOpen(true);
  };

  // 过滤已经配置过规则的能源品类（编辑状态下可以包含自己）
  const getAvailableEnergyTypes = () => {
    return energyTypes.filter((type) => {
      if (editingRule && editingRule.energyTypeId === type.id) return true;
      return !rules.some((r) => r.energyTypeId === type.id);
    });
  };

  const columns = [
    {
      title: '监控品类',
      dataIndex: ['energyType', 'name'],
      key: 'energyName',
      render: (text: string, record: AlertRule) => (
        <Space>
          <BuildOutlined style={{ color: 'var(--primary-color)' }} />
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{text}</span>
          <span style={{ color: '#64748b', fontSize: '12px' }}>({record.energyType.standardUnit})</span>
        </Space>
      ),
    },
    {
      title: '突增触发条件',
      dataIndex: 'thresholdIncrease',
      key: 'thresholdIncrease',
      render: (val: number) => (
        <Space>
          <span style={{ color: '#ef4444', fontWeight: 600 }}>&gt; {val.toFixed(1)} 倍</span>
          <Text type="secondary" style={{ fontSize: '12px' }}>历史均值</Text>
        </Space>
      ),
    },
    {
      title: '突降触发条件',
      dataIndex: 'thresholdDecrease',
      key: 'thresholdDecrease',
      render: (val: number) => (
        <Space>
          <span style={{ color: '#f59e0b', fontWeight: 600 }}>&lt; {(val * 100).toFixed(0)}%</span>
          <Text type="secondary" style={{ fontSize: '12px' }}>历史均值</Text>
        </Space>
      ),
    },
    {
      title: '监控状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean, record: AlertRule) => (
        <Switch
          checked={isActive}
          disabled={!canEdit}
          onChange={(checked) => toggleActiveMutation.mutate({ id: record.id, isActive: checked })}
          checkedChildren="启用中"
          unCheckedChildren="已禁用"
        />
      ),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: AlertRule) => (
        <Space size="middle">
          {canEdit ? (
            <>
              <Button
                type="text"
                icon={<EditOutlined />}
                onClick={() => showEditModal(record)}
                style={{ color: 'var(--primary-color)', padding: 0 }}
              >
                配置
              </Button>
              <Popconfirm
                title="确定删除此预警规则吗？"
                description="删除规则将同步清除该规则下历史产生的所有关联报警消息记录！"
                onConfirm={() => deleteMutation.mutate(record.id)}
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
              >
                <Button type="text" danger icon={<DeleteOutlined />} style={{ padding: 0 }}>
                  删除
                </Button>
              </Popconfirm>
            </>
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }} className="animate-fade-in">
          <div>
            <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>
              {siderBroken && (<span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}><MenuUnfoldOutlined /></span>)}
              预警规则配置 — {selectedOrgName || '未选择组织'}
            </h2>
            <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
              针对各级组织单元设定电力、天然气、水能等不同能源品类的消费突增与突降异常值警报规则。
            </Text>
          </div>
          {canEdit && selectedOrgId && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={showAddModal}
              disabled={getAvailableEnergyTypes().length === 0}
              style={{
                borderRadius: 6,
                height: 38,
                background: 'var(--primary-color)',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)',
                border: 'none',
              }}
            >
              配置新能耗规则
            </Button>
          )}
        </div>

        <Card
          bordered={false}
          className="glass-panel animate-fade-in-up"
        >
          <Table
            dataSource={rules}
            columns={columns}
            rowKey="id"
            loading={isLoading}
            pagination={false}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div>
                      <p style={{ color: '#94a3b8', margin: '4px 0 12px 0' }}>当前组织未配置任何预警阀值</p>
                      {canEdit && (
                        <Button type="primary" size="small" icon={<PlusOutlined />} onClick={showAddModal}>
                          立即添加
                        </Button>
                      )}
                    </div>
                  }
                />
              ),
            }}
          />
        </Card>

        {/* 规则配置弹窗 */}
        <Modal
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
              <SlidersOutlined style={{ color: 'var(--primary-color)', fontSize: 18 }} />
              <span style={{ fontWeight: 700, color: '#0f172a' }}>
                {editingRule ? '修改预警规则阈值' : '新增预警监测规则'}
              </span>
            </div>
          }
          open={isModalOpen}
          onOk={() => form.submit()}
          onCancel={() => setIsModalOpen(false)}
          okText="确认保存"
          cancelText="取消"
          width={520}
          okButtonProps={{ loading: saveMutation.isPending }}
          destroyOnClose
        >
          <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)} style={{ marginTop: 20 }}>
            <Form.Item
              name="energyTypeId"
              label="监测能源品类"
              rules={[{ required: true, message: '请选择监测能源品类' }]}
            >
              <Select
                disabled={!!editingRule}
                placeholder="请选择能源品类"
                style={{ borderRadius: 6 }}
              >
                {getAvailableEnergyTypes().map((type) => (
                  <Select.Option key={type.id} value={type.id}>
                    {type.name} ({type.standardUnit})
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            <Row gutter={24}>
              <Col span={12}>
                <Form.Item
                  name="thresholdIncrease"
                  label={
                    <Space>
                      <span>突增触发阈值</span>
                      <Tooltip title="当月能耗总量超出历史同口径周期均值的特定倍数时，触发严重级警报。比如输入 3.0 代表超出3倍。">
                        <InfoCircleOutlined style={{ color: '#94a3b8' }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    { required: true, message: '请输入突增阈值' },
                    { type: 'number', min: 1.0, message: '突增阈值不能低于 1.0 倍' },
                  ]}
                >
                  <InputNumber
                    min={1.0}
                    step={0.5}
                    addonAfter="倍"
                    style={{ width: '100%', borderRadius: 6 }}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="thresholdDecrease"
                  label={
                    <Space>
                      <span>突降触发阈值</span>
                      <Tooltip title="当月能耗总量低于历史同口径周期均值的指定百分比时，触发警告级警报。比如输入 0.2 代表低于均值的 20%。">
                        <InfoCircleOutlined style={{ color: '#94a3b8' }} />
                      </Tooltip>
                    </Space>
                  }
                  rules={[
                    { required: true, message: '请输入突降阈值' },
                    { type: 'number', min: 0.01, max: 0.99, message: '突降比率需在 0.01 到 0.99 之间' },
                  ]}
                >
                  <InputNumber
                    min={0.01}
                    max={0.99}
                    step={0.05}
                    addonAfter="比率"
                    style={{ width: '100%', borderRadius: 6 }}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item name="isActive" label="是否立即启用规则" valuePropName="checked">
              <Switch checkedChildren="激活监测" unCheckedChildren="挂起监测" />
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
};

export default AlertRules;
