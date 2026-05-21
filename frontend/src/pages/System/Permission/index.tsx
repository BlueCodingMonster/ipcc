import React, { useState } from 'react';
import { Card, Table, Typography, Space, Button, Modal, Form, Input, Select, Switch, Tag, Popconfirm, message, TreeSelect } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, UserOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const ROLE_OPTIONS = [
  { label: '系统管理员 (最高权限)', value: 'ADMIN' },
  { label: '集团管理层 (跨级只读与报表)', value: 'GROUP_MANAGER' },
  { label: '子公司管理员 (本级全权与审核)', value: 'ORG_MANAGER' },
  { label: '能源管理员 (数据录入与修正)', value: 'ENERGY_OFFICER' },
  { label: '普通只读用户 (仅查阅看板)', value: 'VIEWER' },
];

const ROLE_COLORS: Record<string, string> = {
  ADMIN: 'red',
  GROUP_MANAGER: 'purple',
  ORG_MANAGER: 'blue',
  ENERGY_OFFICER: 'cyan',
  VIEWER: 'default',
};

export default function Permission() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [form] = Form.useForm();

  // 1. 获取全量用户
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res: any = await request.get('/users');
      return res;
    },
  });

  // 2. 获取组织架构树 (用于下发数据范围权限)
  const { data: orgUnits = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: async () => {
      const res: any = await request.get('/org-units');
      return res;
    },
  });

  const buildTreeData = (parentId: string | null): any[] => {
    return orgUnits
      .filter((u: any) => u.parentId === parentId)
      .sort((a: any, b: any) => a.sortOrder - b.sortOrder)
      .map((u: any) => ({
        title: u.name,
        value: u.id,
        children: buildTreeData(u.id),
      }));
  };
  const orgTreeData = buildTreeData(null);

  // 3. API Mutations
  const createMutation = useMutation({
    mutationFn: async (values: any) => request.post('/users', values),
    onSuccess: () => {
      message.success('账号创建成功，默认密码为: 123456');
      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || '创建失败'),
  });

  const updateMutation = useMutation({
    mutationFn: async (values: any) => request.put(`/users/${editingUserId}`, values),
    onSuccess: () => {
      message.success('账号权限已更新！');
      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || '更新失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => request.delete(`/users/${id}`),
    onSuccess: () => {
      message.success('账号已彻底删除');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const handleOpenAdd = () => {
    setEditingUserId(null);
    form.resetFields();
    // 默认给一个空的角色组配置
    form.setFieldsValue({ isActive: true, roles: [{}] });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (record: any) => {
    setEditingUserId(record.id);
    form.setFieldsValue({
      username: record.username,
      realName: record.realName,
      email: record.email,
      phone: record.phone,
      isActive: record.isActive,
      roles: record.roles.map((r: any) => ({
        roleCode: r.roleCode,
        orgScopeId: r.orgScopeId,
      })),
    });
    setIsModalOpen(true);
  };

  const onFinish = (values: any) => {
    if (editingUserId) {
      updateMutation.mutate(values);
    } else {
      createMutation.mutate(values);
    }
  };

  const columns = [
    {
      title: '登录账号',
      dataIndex: 'username',
      key: 'username',
      width: 150,
      render: (text: string) => (
        <Space>
          <UserOutlined style={{ color: '#94a3b8' }} />
          <Text strong style={{ color: '#0f172a' }}>{text}</Text>
        </Space>
      ),
    },
    {
      title: '真实姓名',
      dataIndex: 'realName',
      key: 'realName',
      width: 120,
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      width: 100,
      render: (val: boolean) => (
        <Tag color={val ? 'success' : 'default'}>{val ? '正常使用' : '已停用'}</Tag>
      ),
    },
    {
      title: '授权角色体系与数据边界',
      key: 'roles',
      render: (_: any, record: any) => (
        <Space direction="vertical" size="small">
          {record.roles.length === 0 && <Text type="secondary" style={{ fontSize: 12 }}>尚未分配任何业务角色</Text>}
          {record.roles.map((r: any) => (
            <div key={r.id} style={{ background: '#f8fafc', padding: '4px 12px', borderRadius: 4, border: '1px solid #e2e8f0', fontSize: 13 }}>
              <Tag color={ROLE_COLORS[r.roleCode] || 'default'} style={{ margin: 0, marginRight: 8, border: 'none' }}>
                {ROLE_OPTIONS.find((opt) => opt.value === r.roleCode)?.label || r.roleCode}
              </Tag>
              <Text type="secondary">管理范围 ➯ </Text>
              <Text strong style={{ color: '#334155' }}>{r.orgScope.name}</Text>
            </div>
          ))}
        </Space>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (val: string) => <Text type="secondary" style={{ fontSize: 13 }}>{dayjs(val).format('YYYY-MM-DD HH:mm:ss')}</Text>,
    },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      render: (_: any, record: any) => (
        <Space size="middle">
          <Button type="text" icon={<EditOutlined />} onClick={() => handleOpenEdit(record)} style={{ color: '#0f6fde', padding: 0 }}>
            编辑授权
          </Button>
          {record.username !== 'admin' && (
            <Popconfirm
              title="确定删除此账号？"
              description="删除后该人员将无法登录系统，此操作不可逆！"
              onConfirm={() => deleteMutation.mutate(record.id)}
              okButtonProps={{ danger: true }}
            >
              <Button type="text" danger icon={<DeleteOutlined />} style={{ padding: 0 }}>移除</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px 32px', background: '#F8FAFC', minHeight: 'calc(100vh - 64px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>
            系统用户与权限边界管理
          </Title>
          <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
            采用 RBAC 设计，通过角色代码分配功能权限，同时绑定指定的组织节点约束其管辖的数据边界。
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={handleOpenAdd}
          style={{ borderRadius: 6, background: '#0F6FDE', fontWeight: 500 }}
        >
          创建新系统账号
        </Button>
      </div>

      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }} bodyStyle={{ padding: 0 }}>
        <Table
          dataSource={users}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{ pageSize: 15 }}
          style={{ borderTopLeftRadius: 12, borderTopRightRadius: 12, overflow: 'hidden' }}
        />
      </Card>

      <Modal
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: '#0F6FDE' }} />
            <span style={{ fontWeight: 600 }}>{editingUserId ? '编辑账号与权限体系' : '注册新员工账号'}</span>
          </Space>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        width={700}
        okText="保存配置"
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onFinish} style={{ marginTop: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 24px' }}>
            <Form.Item name="username" label="登录账号" rules={[{ required: true }]}>
              <Input placeholder="建议使用工号或拼音拼写" disabled={!!editingUserId} />
            </Form.Item>
            <Form.Item name="realName" label="真实姓名" rules={[{ required: true }]}>
              <Input placeholder="输入员工真实姓名" />
            </Form.Item>
            <Form.Item name="phone" label="联系电话">
              <Input placeholder="选填，用于接收告警短信预留" />
            </Form.Item>
            <Form.Item name="email" label="电子邮箱">
              <Input placeholder="选填" />
            </Form.Item>
          </div>
          
          <Form.Item name="isActive" label="账号状态" valuePropName="checked">
            <Switch checkedChildren="启用" unCheckedChildren="停用" />
          </Form.Item>

          <Card type="inner" title="配置角色与业务数据边界" style={{ background: '#f8fafc', borderRadius: 8 }}>
            <Form.List name="roles">
              {(fields, { add, remove }) => (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {fields.map(({ key, name, ...restField }) => (
                    <Space key={key} style={{ display: 'flex', marginBottom: 0 }} align="baseline">
                      <Form.Item
                        {...restField}
                        name={[name, 'roleCode']}
                        rules={[{ required: true, message: '必须选择一个角色' }]}
                        style={{ width: 260, marginBottom: 0 }}
                      >
                        <Select placeholder="授权业务角色" options={ROLE_OPTIONS} />
                      </Form.Item>
                      <Form.Item
                        {...restField}
                        name={[name, 'orgScopeId']}
                        rules={[{ required: true, message: '必须绑定管理范围' }]}
                        style={{ width: 280, marginBottom: 0 }}
                      >
                        <TreeSelect
                          treeData={orgTreeData}
                          placeholder="数据管辖节点"
                          treeDefaultExpandAll
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                      <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(name)} />
                    </Space>
                  ))}
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />} style={{ background: '#fff', marginTop: 10 }}>
                    附加新角色组
                  </Button>
                </div>
              )}
            </Form.List>
          </Card>
        </Form>
      </Modal>
    </div>
  );
}
