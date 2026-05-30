import React, { useState } from 'react';
import {
  Card, Table, Button, Modal, Form, Input, InputNumber, Select, Space, Tag, Typography, Popconfirm, message,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import { hasRole } from '../../../utils/permission';

const { Title } = Typography;

interface CarbonFactor {
  id: string;
  energyTypeId: string;
  energyType: { id: string; code: string; name: string; standardUnit: string };
  factorValue: number;
  factorUnit: string;
  year: string;
  region: string | null;
  source: string;
  description: string | null;
  isActive: boolean;
}

interface EnergyType {
  id: string;
  code: string;
  name: string;
  standardUnit: string;
}

const regionLabels: Record<string, string> = {
  NORTH: '华北电网', NORTHEAST: '东北电网', EAST: '华东电网',
  CENTRAL: '华中电网', NORTHWEST: '西北电网', SOUTH: '南方电网',
};

const CarbonFactorPage: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const canEdit = hasRole('ADMIN', 'ORG_MANAGER');

  const { data: factors = [], isLoading } = useQuery<CarbonFactor[]>({
    queryKey: ['carbonFactors'],
    queryFn: async () => (await request.get('/carbon/factors')) as any,
  });

  const { data: energyTypes = [] } = useQuery<EnergyType[]>({
    queryKey: ['energyTypes'],
    queryFn: async () => (await request.get('/energy-types')) as any,
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => request.post('/carbon/factors', data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['carbonFactors'] }); setModalOpen(false); message.success('创建成功'); },
    onError: () => message.error('创建失败'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => request.put(`/carbon/factors/${id}`, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['carbonFactors'] }); setModalOpen(false); message.success('更新成功'); },
    onError: () => message.error('更新失败'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => request.delete(`/carbon/factors/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['carbonFactors'] }); message.success('删除成功'); },
    onError: () => message.error('删除失败'),
  });

  const handleCreate = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ year: String(new Date().getFullYear()), isActive: true });
    setModalOpen(true);
  };

  const handleEdit = (record: CarbonFactor) => {
    setEditingId(record.id);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      if (editingId) {
        updateMutation.mutate({ id: editingId, data: values });
      } else {
        createMutation.mutate(values);
      }
    });
  };

  const columns = [
    { title: '能源品类', dataIndex: ['energyType', 'name'], width: 100 },
    { title: '排放因子值', dataIndex: 'factorValue', width: 120, render: (v: number) => v.toFixed(6) },
    { title: '单位', dataIndex: 'factorUnit', width: 120 },
    { title: '适用年份', dataIndex: 'year', width: 80 },
    {
      title: '区域', dataIndex: 'region', width: 120,
      render: (v: string | null) => v ? regionLabels[v] || v : <Tag>全国通用</Tag>,
    },
    { title: '数据来源', dataIndex: 'source', width: 140 },
    { title: '说明', dataIndex: 'description', width: 160, ellipsis: true },
    {
      title: '状态', dataIndex: 'isActive', width: 70,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? '启用' : '禁用'}</Tag>,
    },
    ...(canEdit ? [{
      title: '操作', width: 140,
      render: (_: any, record: CarbonFactor) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    }] : []),
  ];

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} className="animate-fade-in">
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '20px' }}>排放因子管理</h2>
          <Typography.Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
            维护各能源品类的碳排放因子，支持国家标准与区域电网因子。
          </Typography.Text>
        </div>
        {canEdit && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate} style={{ height: '40px' }}>新增因子</Button>
        )}
      </div>

      <Card className="glass-panel animate-fade-in-up" bordered={false}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={factors}
          loading={isLoading}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Modal
        title={editingId ? '编辑排放因子' : '新增排放因子'}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="energyTypeId" label="能源品类" rules={[{ required: true, message: '请选择能源品类' }]}>
            <Select placeholder="选择能源品类" showSearch optionFilterProp="label"
              options={energyTypes.map((e) => ({ label: `${e.name} (${e.code}, ${e.standardUnit})`, value: e.id }))}
            />
          </Form.Item>
          <Form.Item name="factorValue" label="排放因子值" rules={[{ required: true, message: '请输入因子值' }]}>
            <InputNumber style={{ width: '100%' }} step={0.0001} placeholder="kgCO2 per standard unit" />
          </Form.Item>
          <Form.Item name="factorUnit" label="因子单位" rules={[{ required: true, message: '请输入因子单位' }]}>
            <Input placeholder="如: kgCO2/kWh, tCO2/t" />
          </Form.Item>
          <Space style={{ width: '100%' }} size="middle">
            <Form.Item name="year" label="适用年份" rules={[{ required: true, message: '请输入年份' }]}>
              <Input placeholder="YYYY" maxLength={4} />
            </Form.Item>
            <Form.Item name="region" label="区域电网">
              <Select allowClear placeholder="全国通用" style={{ width: 160 }}
                options={Object.entries(regionLabels).map(([k, v]) => ({ label: v, value: k }))}
              />
            </Form.Item>
          </Space>
          <Form.Item name="source" label="数据来源" rules={[{ required: true, message: '请输入数据来源' }]}>
            <Input placeholder="如: 国家发改委、IPCC、企业自测" />
          </Form.Item>
          <Form.Item name="description" label="描述说明">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="isActive" label="启用" valuePropName="checked">
            <Select options={[{ label: '启用', value: true }, { label: '禁用', value: false }]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default CarbonFactorPage;
