import React, { useState } from 'react';
import {
  Row,
  Col,
  Card,
  Tree,
  Form,
  Input,
  Button,
  Select,
  InputNumber,
  Switch,
  Space,
  Popconfirm,
  message,
  Spin,
  Typography,
  Empty,
  Divider,
} from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ClusterOutlined,
  PlusOutlined,
  DeleteOutlined,
  SaveOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import request from '../../../utils/request';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

interface OrgUnit {
  id: string;
  companyId: string;
  parentId: string | null;
  name: string;
  code: string;
  level: string;
  isActive: boolean;
  sortOrder: number;
  children?: OrgUnit[];
}

interface Company {
  id: string;
  name: string;
}

const orgLevels = [
  { value: 'GROUP', label: '集团级 (GROUP)' },
  { value: 'COMPANY', label: '分子公司 (COMPANY)' },
  { value: 'FACTORY', label: '工厂/分厂 (FACTORY)' },
  { value: 'WORKSHOP', label: '车间级 (WORKSHOP)' },
  { value: 'EQUIPMENT', label: '用能单元/重点设备 (EQUIPMENT)' },
];

const OrgManager: React.FC = () => {
  const [selectedNode, setSelectedNode] = useState<OrgUnit | null>(null);
  const [isEditMode, setIsEditMode] = useState<boolean>(true); // true = 编辑当前节点, false = 新增子节点
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // 1. 获取默认企业信息 (以便拿 companyId)
  const { data: company } = useQuery<Company>({
    queryKey: ['company'],
    queryFn: async () => (await request.get('/companies')) as any,
  });

  // 2. 获取组织树数据
  const { data: treeData = [], isLoading } = useQuery<OrgUnit[]>({
    queryKey: ['orgTree'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 3. 创建节点 Mutation
  const createMutation = useMutation({
    mutationFn: async (values: any) => (await request.post('/org-units', values)) as any,
    onSuccess: (data) => {
      message.success('组织节点创建成功！');
      queryClient.invalidateQueries({ queryKey: ['orgTree'] });
      setSelectedNode(data);
      setIsEditMode(true);
    },
  });

  // 4. 更新节点 Mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: any }) =>
      (await request.put(`/org-units/${id}`, values)) as any,
    onSuccess: (data) => {
      message.success('组织节点更新成功！');
      queryClient.invalidateQueries({ queryKey: ['orgTree'] });
      setSelectedNode(data);
    },
  });

  // 5. 删除节点 Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => (await request.delete(`/org-units/${id}`)) as any,
    onSuccess: () => {
      message.success('组织节点已删除！');
      queryClient.invalidateQueries({ queryKey: ['orgTree'] });
      setSelectedNode(null);
    },
  });

  // 处理树节点选择
  const onSelect = (selectedKeys: React.Key[], info: any) => {
    if (selectedKeys.length > 0) {
      const node = info.node as unknown as OrgUnit;
      setSelectedNode(node);
      setIsEditMode(true);
      form.setFieldsValue({
        name: node.name,
        code: node.code,
        level: node.level,
        sortOrder: node.sortOrder,
        isActive: node.isActive,
      });
    } else {
      setSelectedNode(null);
    }
  };

  // 触发创建子节点
  const handleAddChild = () => {
    if (!selectedNode) return;
    setIsEditMode(false);
    form.resetFields();
    form.setFieldsValue({
      level: getNextLevel(selectedNode.level),
      sortOrder: 10,
      isActive: true,
    });
  };

  // 触发创建顶级节点
  const handleAddRoot = () => {
    setIsEditMode(false);
    setSelectedNode(null);
    form.resetFields();
    form.setFieldsValue({
      level: 'GROUP',
      sortOrder: 10,
      isActive: true,
    });
  };

  // 辅助：获取下一层级的默认选项
  const getNextLevel = (currentLevel: string): string => {
    switch (currentLevel) {
      case 'GROUP':
        return 'COMPANY';
      case 'COMPANY':
        return 'FACTORY';
      case 'FACTORY':
        return 'WORKSHOP';
      case 'WORKSHOP':
        return 'EQUIPMENT';
      default:
        return 'EQUIPMENT';
    }
  };

  // 表单提交处理
  const onFinish = (values: any) => {
    if (!company) {
      message.error('企业数据尚未加载完毕，请稍后再试');
      return;
    }

    if (isEditMode && selectedNode) {
      updateMutation.mutate({
        id: selectedNode.id,
        values: {
          name: values.name,
          code: values.code,
          level: values.level,
          sortOrder: values.sortOrder,
          isActive: values.isActive,
        },
      });
    } else {
      // 新建子节点或顶级节点
      createMutation.mutate({
        companyId: company.id,
        parentId: selectedNode ? selectedNode.id : null,
        name: values.name,
        code: values.code,
        level: values.level,
        sortOrder: values.sortOrder,
      });
    }
  };

  const handleCancelCreate = () => {
    if (selectedNode) {
      setIsEditMode(true);
      form.setFieldsValue({
        name: selectedNode.name,
        code: selectedNode.code,
        level: selectedNode.level,
        sortOrder: selectedNode.sortOrder,
        isActive: selectedNode.isActive,
      });
    } else {
      setIsEditMode(true);
    }
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', padding: '64px' }}>
        <Spin size="large" tip="加载组织架构数据中..." />
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', background: '#F8FAFC', minHeight: '100%' }}>
      {/* 头部标题 */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0F172A' }}>组织架构管理</Title>
        <Paragraph type="secondary" style={{ margin: '4px 0 0 0' }}>管理集团内部的所有法人公司、生产厂区、车间与重点用能设备节点。</Paragraph>
      </div>

      <Row gutter={24}>
        {/* 左侧组织树 */}
        <Col xs={24} md={8}>
          <Card
            bordered={false}
            title={
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Space>
                  <span style={{ color: '#0F6FDE' }}><ClusterOutlined /></span>
                  <span style={{ fontWeight: 600 }}>组织关系树</span>
                </Space>
                <Button
                  type="text"
                  icon={<PlusOutlined />}
                  onClick={handleAddRoot}
                  style={{ color: '#0F6FDE', padding: 0 }}
                >
                  顶级组织
                </Button>
              </div>
            }
            style={{ borderRadius: '12px', height: 'calc(100vh - 220px)', overflowY: 'auto', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
          >
            {treeData.length === 0 ? (
              <Empty description="暂无组织架构数据" style={{ marginTop: '32px' }}>
                <Button type="primary" onClick={handleAddRoot} style={{ background: '#0F6FDE' }}>初始化根节点</Button>
              </Empty>
            ) : (
              <Tree
                treeData={treeData as any}
                fieldNames={{ title: 'name', key: 'id', children: 'children' }}
                defaultExpandAll
                showLine={{ showLeafIcon: false }}
                onSelect={onSelect}
                selectedKeys={selectedNode && isEditMode ? [selectedNode.id] : []}
                style={{ fontSize: '14px' }}
              />
            )}
          </Card>
        </Col>

        {/* 右侧节点编辑面板 */}
        <Col xs={24} md={16}>
          {(!selectedNode && isEditMode) ? (
            <Card
              bordered={false}
              style={{
                borderRadius: '12px',
                height: 'calc(100vh - 220px)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)'
              }}
            >
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="请在左侧选择要查看的组织节点，或点击“顶级组织”新增"
              />
            </Card>
          ) : (
            <Card
              bordered={false}
              title={
                <Space>
                  <span style={{ color: '#0F6FDE' }}><ClusterOutlined /></span>
                  <span style={{ fontWeight: 600 }}>
                    {isEditMode ? `编辑组织节点: ${selectedNode?.name}` : `在 [${selectedNode?.name || '根目录'}] 下新增子节点`}
                  </span>
                </Space>
              }
              style={{ borderRadius: '12px', minHeight: 'calc(100vh - 220px)', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
            >
              {isEditMode && selectedNode && (
                <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Space>
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleAddChild} style={{ background: '#0F6FDE' }}>
                      新增子组织
                    </Button>
                    <Popconfirm
                      title="确定删除此组织单元吗？"
                      description="该节点包含的子节点和关联的用能计量点将被连带校验，若存在关联数据将无法删除。"
                      onConfirm={() => selectedNode && deleteMutation.mutate(selectedNode.id)}
                      okText="确认删除"
                      cancelText="取消"
                      okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                    >
                      <Button danger icon={<DeleteOutlined />}>
                        删除此节点
                      </Button>
                    </Popconfirm>
                  </Space>
                  <Text type="secondary">
                    节点ID: <code style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>{selectedNode.id}</code>
                  </Text>
                </div>
              )}

              <Form
                form={form}
                layout="vertical"
                onFinish={onFinish}
                requiredMark="optional"
                size="large"
              >
                <Row gutter={16}>
                  <Col xs={24} md={12}>
                    <Form.Item
                      name="name"
                      label="组织单元名称"
                      rules={[{ required: true, message: '请输入组织名称' }]}
                    >
                      <Input placeholder="例如: 华东制造工厂" style={{ borderRadius: '6px' }} />
                    </Form.Item>
                  </Col>

                  <Col xs={24} md={12}>
                    <Form.Item
                      name="code"
                      label="组织唯一编码"
                      rules={[{ required: true, message: '请输入组织编码' }]}
                      extra="英文字符、数字，在全企业内需唯一。创建后建议不要频繁修改。"
                    >
                      <Input placeholder="例如: EAST_FACTORY" disabled={isEditMode} style={{ borderRadius: '6px' }} />
                    </Form.Item>
                  </Col>

                  <Col xs={24} md={12}>
                    <Form.Item
                      name="level"
                      label="层级类型"
                      rules={[{ required: true, message: '请选择组织层级' }]}
                    >
                      <Select style={{ borderRadius: '6px' }}>
                        {orgLevels.map((lvl) => (
                          <Option key={lvl.value} value={lvl.value}>
                            {lvl.label}
                          </Option>
                        ))}
                      </Select>
                    </Form.Item>
                  </Col>

                  <Col xs={24} md={12}>
                    <Form.Item
                      name="sortOrder"
                      label="同级排序号"
                      rules={[{ required: true, message: '请输入排序值' }]}
                    >
                      <InputNumber min={0} style={{ width: '100%', borderRadius: '6px' }} />
                    </Form.Item>
                  </Col>

                  {isEditMode && (
                    <Col span={24}>
                      <Form.Item
                        name="isActive"
                        label="启用状态"
                        valuePropName="checked"
                        extra="停用后，该节点及其下属所有层级的能耗数据将停止纳入动态能碳统计计算。"
                      >
                        <Switch />
                      </Form.Item>
                    </Col>
                  )}
                </Row>

                <Divider style={{ margin: '24px 0' }} />

                <Form.Item style={{ marginBottom: 0 }}>
                  <Space>
                    <Button
                      type="primary"
                      htmlType="submit"
                      icon={<SaveOutlined />}
                      loading={createMutation.isPending || updateMutation.isPending}
                      style={{ background: '#0F6FDE', borderRadius: '6px', height: '40px', padding: '0 24px' }}
                    >
                      {isEditMode ? '保存修改' : '确认创建'}
                    </Button>
                    {!isEditMode && (
                      <Button onClick={handleCancelCreate} style={{ borderRadius: '6px', height: '40px' }}>
                        取消
                      </Button>
                    )}
                  </Space>
                </Form.Item>
              </Form>

              <div style={{ marginTop: '32px', padding: '16px', background: '#F0F9FF', borderRadius: '8px', border: '1px solid #BAE6FD' }}>
                <Space align="start">
                  <InfoCircleOutlined style={{ color: '#0284C7', marginTop: '3px' }} />
                  <div>
                    <Text strong style={{ color: '#0369A1' }}>组织架构关系能碳核算边界联动规则：</Text>
                    <Paragraph style={{ margin: '4px 0 0 0', color: '#0E7490', fontSize: '13px', lineHeight: 1.6 }}>
                      1. <strong>集团级 (GROUP)</strong> 可以包含多个 <strong>分子公司 (COMPANY)</strong> 或 <strong>工厂 (FACTORY)</strong>。
                      <br />
                      2. <strong>车间级 (WORKSHOP)</strong> 下可划分挂载重点计量点及 <strong>用能设备 (EQUIPMENT)</strong>。
                      <br />
                      3. 当在上方计算碳排时，系统会以自下而上的方式汇总其所有子项的耗能总量并应用对应的碳排放因子折算。
                    </Paragraph>
                  </div>
                </Space>
              </div>
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
};

export default OrgManager;
