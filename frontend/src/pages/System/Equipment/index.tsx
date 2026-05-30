import React, { useState } from 'react';
import {
  Layout,
  Card,
  Tree,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Switch,
  Space,
  Tag,
  Typography,
  message,
  Popconfirm,
  Empty,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  ToolOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import { hasRole } from '../../../utils/permission';
import dayjs from 'dayjs';

const { Content, Sider } = Layout;
const { Title, Text } = Typography;

interface OrgNode {
  id: string;
  name: string;
  level: string;
  parentId: string | null;
  children?: OrgNode[];
}

interface EquipmentRecord {
  id: string;
  orgUnitId: string;
  code: string;
  name: string;
  equipmentType: string;
  ratedPower: number | null;
  installDate: string | null;
  isActive: boolean;
  remarks: string | null;
  createdAt: string;
  orgUnit: {
    id: string;
    name: string;
  };
}

const EquipmentPage: React.FC = () => {
  const queryClient = useQueryClient();

  const canEdit = hasRole('ADMIN', 'ORG_MANAGER');

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [siderBroken, setSiderBroken] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EquipmentRecord | null>(null);
  const [form] = Form.useForm();

  // 1. 组织架构树
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 2. 设备列表
  const { data: equipment = [], isLoading } = useQuery<EquipmentRecord[]>({
    queryKey: ['/equipment', selectedOrgId],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      return (await request.get('/equipment', { params: { orgUnitId: selectedOrgId } })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 3. Mutations
  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      const payload = {
        ...values,
        installDate: values.installDate ? dayjs(values.installDate).format('YYYY-MM-DD') : null,
      };
      if (editingRecord) {
        return request.put(`/equipment/${editingRecord.id}`, payload);
      } else {
        return request.post('/equipment', { orgUnitId: selectedOrgId, ...payload });
      }
    },
    onSuccess: () => {
      message.success(editingRecord ? '设备信息更新成功' : '设备添加成功');
      setIsModalOpen(false);
      setEditingRecord(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['/equipment'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '操作失败');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => request.delete(`/equipment/${id}`),
    onSuccess: () => {
      message.success('设备删除成功');
      queryClient.invalidateQueries({ queryKey: ['/equipment'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '删除失败');
    },
  });

  const buildTreeData = (nodes: OrgNode[]): any[] => {
    return nodes.map((node) => {
      let tagColor = '#94a3b8';
      let tagBg = '#f1f5f9';
      let border = '1px solid #e2e8f0';
      let label = '未知';

      if (node.level === 'GROUP') {
        tagColor = '#2563eb'; tagBg = '#eff6ff'; border = '1px solid #dbeafe'; label = '集团';
      } else if (node.level === 'SUBSIDIARY') {
        tagColor = '#059669'; tagBg = '#ecfdf5'; border = '1px solid #d1fae5'; label = '公司';
      } else if (node.level === 'FACTORY') {
        tagColor = '#ea580c'; tagBg = '#fff7ed'; border = '1px solid #ffedd5'; label = '工厂';
      } else if (node.level === 'WORKSHOP') {
        tagColor = '#7c3aed'; tagBg = '#f5f3ff'; border = '1px solid #e0e7ff'; label = '车间';
      }

      return {
        title: (
          <span style={{ display: 'flex', alignItems: 'center', height: '26px' }}>
            <span style={{ color: '#334155', fontWeight: node.level === 'GROUP' || node.level === 'SUBSIDIARY' ? 600 : 400 }}>
              {node.name}
            </span>
            <span style={{ marginLeft: 8, fontSize: 10, color: tagColor, background: tagBg, border, borderRadius: 12, padding: '1px 6px', lineHeight: '1.2', fontWeight: 500, scale: '0.9' }}>{label}</span>
          </span>
        ),
        key: node.id,
        children: node.children ? buildTreeData(node.children) : [],
      };
    });
  };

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
    setEditingRecord(null);
    form.setFieldsValue({ isActive: true });
    setIsModalOpen(true);
  };

  const showEditModal = (record: EquipmentRecord) => {
    setEditingRecord(record);
    form.setFieldsValue({
      code: record.code,
      name: record.name,
      equipmentType: record.equipmentType,
      ratedPower: record.ratedPower,
      installDate: record.installDate ? dayjs(record.installDate) : null,
      isActive: record.isActive,
      remarks: record.remarks,
    });
    setIsModalOpen(true);
  };

  const columns = [
    {
      title: '设备编码',
      dataIndex: 'code',
      key: 'code',
      render: (text: string) => <span style={{ fontWeight: 600, color: '#1e293b' }}>{text}</span>,
    },
    {
      title: '设备名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '设备类型',
      dataIndex: 'equipmentType',
      key: 'equipmentType',
      render: (text: string) => <Tag color="blue">{text}</Tag>,
    },
    {
      title: '额定功率 (kW)',
      dataIndex: 'ratedPower',
      key: 'ratedPower',
      render: (val: number | null) => (val != null ? `${val} kW` : '-'),
    },
    {
      title: '安装日期',
      dataIndex: 'installDate',
      key: 'installDate',
      render: (val: string | null) => (val ? dayjs(val).format('YYYY-MM-DD') : '-'),
    },
    {
      title: '状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>{isActive ? '启用' : '停用'}</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_: any, record: EquipmentRecord) => (
        <Space size="middle">
          {canEdit ? (
            <>
              <Button type="text" icon={<EditOutlined />} onClick={() => showEditModal(record)} style={{ color: 'var(--primary-color)', padding: 0 }}>编辑</Button>
              <Popconfirm
                title="确定删除此设备吗？"
                onConfirm={() => deleteMutation.mutate(record.id)}
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
              >
                <Button type="text" danger icon={<DeleteOutlined />} style={{ padding: 0 }}>删除</Button>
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
        style={{ padding: '24px 16px', overflowY: 'auto', marginRight: '20px' }}
      >
        <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>组织架构筛选</span>
        </div>
        {orgUnits.length > 0 ? (
          <Tree
            treeData={buildTreeData(orgUnits)}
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
              {siderBroken && (
                <span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}>
                  <MenuUnfoldOutlined />
                </span>
              )}
              设备台账 — {selectedOrgName || '未选择组织'}
            </h2>
            <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
              管理各组织单元下的生产设备、监测设备等台账信息
            </Text>
          </div>
          {canEdit && selectedOrgId && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={showAddModal}
              style={{ borderRadius: 6, height: 38, background: 'var(--primary-color)', boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)', border: 'none' }}
            >
              新增设备
            </Button>
          )}
        </div>

        <Card bordered={false} className="glass-panel animate-fade-in-up">
          <Table
            dataSource={equipment}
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
                      <p style={{ color: '#94a3b8', margin: '4px 0 12px 0' }}>当前组织未登记任何设备</p>
                      {canEdit && (
                        <Button type="primary" size="small" icon={<PlusOutlined />} onClick={showAddModal}>立即添加</Button>
                      )}
                    </div>
                  }
                />
              ),
            }}
          />
        </Card>

        <Modal
          title={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottom: '1px solid #f1f5f9' }}>
              <ToolOutlined style={{ color: 'var(--primary-color)', fontSize: 18 }} />
              <span style={{ fontWeight: 700, color: '#0f172a' }}>{editingRecord ? '编辑设备信息' : '新增设备'}</span>
            </div>
          }
          open={isModalOpen}
          onOk={() => form.submit()}
          onCancel={() => { setIsModalOpen(false); setEditingRecord(null); form.resetFields(); }}
          okText="确认保存"
          cancelText="取消"
          width={560}
          okButtonProps={{ loading: saveMutation.isPending }}
          destroyOnClose
        >
          <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)} style={{ marginTop: 20 }}>
            <Form.Item
              name="code"
              label="设备编码"
              rules={[{ required: true, message: '请输入设备编码' }]}
            >
              <Input placeholder="请输入设备编码（组织内唯一）" style={{ borderRadius: 6 }} disabled={!!editingRecord} />
            </Form.Item>

            <Form.Item
              name="name"
              label="设备名称"
              rules={[{ required: true, message: '请输入设备名称' }]}
            >
              <Input placeholder="请输入设备名称" style={{ borderRadius: 6 }} />
            </Form.Item>

            <Form.Item
              name="equipmentType"
              label="设备类型"
              rules={[{ required: true, message: '请输入设备类型' }]}
            >
              <Input placeholder="如：空压机、锅炉、变压器、冷水机组" style={{ borderRadius: 6 }} />
            </Form.Item>

            <Form.Item name="ratedPower" label="额定功率 (kW)">
              <InputNumber min={0} step={0.1} placeholder="额定功率" style={{ width: '100%', borderRadius: 6 }} />
            </Form.Item>

            <Form.Item name="installDate" label="安装日期">
              <DatePicker style={{ width: '100%', borderRadius: 6 }} />
            </Form.Item>

            <Form.Item name="isActive" label="启用状态" valuePropName="checked">
              <Switch checkedChildren="启用" unCheckedChildren="停用" />
            </Form.Item>

            <Form.Item name="remarks" label="备注">
              <Input.TextArea rows={3} placeholder="设备备注信息" style={{ borderRadius: 6 }} />
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
};

export default EquipmentPage;
