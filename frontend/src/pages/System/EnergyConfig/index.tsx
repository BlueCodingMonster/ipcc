import React, { useState } from 'react';
import {
  Tabs,
  Card,
  Button,
  Table,
  Tag,
  Switch,
  Modal,
  Form,
  Input,
  InputNumber,
  Space,
  Popconfirm,
  message,
  Spin,
  Typography,
  Select,
  TreeSelect,
  DatePicker,
} from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ThunderboltOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DatabaseOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import request from '../../../utils/request';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

interface UnitConversion {
  id: string;
  energyTypeId: string;
  unitCode: string;
  unitName: string;
  toStandardFactor: number;
  isCustomFactor: boolean;
  isActive: boolean;
}

interface EnergyType {
  id: string;
  code: string;
  name: string;
  standardUnit: string;
  tceFactorRef: number;
  isActive: boolean;
  sortOrder: number;
  unitConversions?: UnitConversion[];
}

interface OrgUnit {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
  children?: OrgUnit[];
}

interface MeasurePoint {
  id: string;
  orgUnitId: string;
  energyTypeId: string;
  inputUnitId: string;
  code: string;
  name: string;
  isMainMeter: boolean;
  dataSource: 'AUTO' | 'IMPORT' | 'MANUAL' | 'ESTIMATE';
  collectCycle: 'HOURLY' | 'DAILY' | 'MONTHLY';
  meterId?: string;
  installDate?: string;
  isActive: boolean;
  remarks?: string;
  orgUnit?: { id: string; name: string; code: string };
  energyType?: { id: string; name: string; code: string; standardUnit: string };
  inputUnit?: { id: string; unitCode: string; unitName: string; toStandardFactor: number };
}

const EnergyConfig: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('types');
  const [isModalVisible, setIsModalVisible] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<EnergyType | null>(null);

  // 计量点相关状态
  const [isPointModalVisible, setIsPointModalVisible] = useState<boolean>(false);
  const [editingPoint, setEditingPoint] = useState<MeasurePoint | null>(null);
  const [selectedEnergyTypeId, setSelectedEnergyTypeId] = useState<string | null>(null);

  const [form] = Form.useForm();
  const [pointForm] = Form.useForm();
  const queryClient = useQueryClient();

  // 1. 获取能源品类列表 (后端现已包含 unitConversions)
  const { data: energyTypes = [], isLoading: isTypesLoading } = useQuery<EnergyType[]>({
    queryKey: ['energyTypes'],
    queryFn: async () => (await request.get('/energy-types')) as any,
  });

  // 2. 获取组织树列表
  const { data: orgTree = [], isLoading: isOrgLoading } = useQuery<OrgUnit[]>({
    queryKey: ['orgTree'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 3. 获取计量点列表
  const { data: measurePoints = [], isLoading: isPointsLoading } = useQuery<MeasurePoint[]>({
    queryKey: ['measurePoints'],
    queryFn: async () => (await request.get('/measure-points')) as any,
  });

  // 4. 品类增删改 Mutation
  const createTypeMutation = useMutation({
    mutationFn: async (values: any) => (await request.post('/energy-types', values)) as any,
    onSuccess: () => {
      message.success('能源品类已成功创建！');
      setIsModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['energyTypes'] });
    },
  });

  const updateTypeMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: any }) =>
      (await request.put(`/energy-types/${id}`, values)) as any,
    onSuccess: () => {
      message.success('能源品类已更新！');
      setIsModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['energyTypes'] });
    },
  });

  const deleteTypeMutation = useMutation({
    mutationFn: async (id: string) => (await request.delete(`/energy-types/${id}`)) as any,
    onSuccess: () => {
      message.success('能源品类已成功删除！');
      queryClient.invalidateQueries({ queryKey: ['energyTypes'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '删除品类失败');
    },
  });

  // 5. 计量点增删改 Mutation
  const createPointMutation = useMutation({
    mutationFn: async (values: any) => (await request.post('/measure-points', values)) as any,
    onSuccess: () => {
      message.success('计量点已成功创建！');
      setIsPointModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['measurePoints'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '创建计量点失败');
    },
  });

  const updatePointMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: any }) =>
      (await request.put(`/measure-points/${id}`, values)) as any,
    onSuccess: () => {
      message.success('计量点已成功更新！');
      setIsPointModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['measurePoints'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '更新计量点失败');
    },
  });

  const deletePointMutation = useMutation({
    mutationFn: async (id: string) => (await request.delete(`/measure-points/${id}`)) as any,
    onSuccess: () => {
      message.success('计量点已成功删除！');
      queryClient.invalidateQueries({ queryKey: ['measurePoints'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '删除计量点失败');
    },
  });

  // =================== 能源品类操作事件 ===================
  const handleCreate = () => {
    setEditingRecord(null);
    form.resetFields();
    form.setFieldsValue({ sortOrder: 10, isActive: true });
    setIsModalVisible(true);
  };

  const handleEdit = (record: EnergyType) => {
    setEditingRecord(record);
    form.resetFields();
    form.setFieldsValue(record);
    setIsModalVisible(true);
  };

  const handleModalOk = () => {
    form.validateFields().then((values) => {
      if (editingRecord) {
        updateTypeMutation.mutate({ id: editingRecord.id, values });
      } else {
        createTypeMutation.mutate(values);
      }
    });
  };

  const handleStatusChange = (record: EnergyType, checked: boolean) => {
    updateTypeMutation.mutate({ id: record.id, values: { isActive: checked } });
  };

  // =================== 计量点操作事件 ===================
  const handleCreatePoint = () => {
    setEditingPoint(null);
    setSelectedEnergyTypeId(null);
    pointForm.resetFields();
    pointForm.setFieldsValue({
      isMainMeter: false,
      dataSource: 'MANUAL',
      collectCycle: 'DAILY',
      isActive: true,
    });
    setIsPointModalVisible(true);
  };

  const handleEditPoint = (record: MeasurePoint) => {
    setEditingPoint(record);
    setSelectedEnergyTypeId(record.energyTypeId);
    pointForm.resetFields();
    pointForm.setFieldsValue({
      ...record,
      installDate: record.installDate ? dayjs(record.installDate) : null,
    });
    setIsPointModalVisible(true);
  };

  const handlePointModalOk = () => {
    pointForm.validateFields().then((values) => {
      const formattedValues = {
        ...values,
        installDate: values.installDate ? values.installDate.toISOString() : null,
      };

      if (editingPoint) {
        updatePointMutation.mutate({ id: editingPoint.id, values: formattedValues });
      } else {
        createPointMutation.mutate(formattedValues);
      }
    });
  };

  const handlePointStatusChange = (record: MeasurePoint, checked: boolean) => {
    updatePointMutation.mutate({ id: record.id, values: { isActive: checked } });
  };

  // 根据选中的能源品类，动态获取关联的单位换算列表
  const getSelectedUnits = () => {
    if (!selectedEnergyTypeId) return [];
    const energyType = energyTypes.find((t) => t.id === selectedEnergyTypeId);
    return energyType?.unitConversions || [];
  };

  // =================== 列表列定义 ===================
  // 能源品类列
  const columns = [
    {
      title: '排序',
      dataIndex: 'sortOrder',
      key: 'sortOrder',
      width: 80,
    },
    {
      title: '品类名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: EnergyType) => (
        <Space>
          <span style={{ fontSize: '18px', color: record.isActive ? '#0F6FDE' : '#94A3B8' }}>
            <ThunderboltOutlined />
          </span>
          <Text strong>{text}</Text>
        </Space>
      ),
    },
    {
      title: '唯一编码',
      dataIndex: 'code',
      key: 'code',
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: '标准计量单位',
      dataIndex: 'standardUnit',
      key: 'standardUnit',
    },
    {
      title: '折标煤参考系数',
      dataIndex: 'tceFactorRef',
      key: 'tceFactorRef',
      render: (val: number, record: EnergyType) => (
        <span>
          {val.toFixed(4)}{' '}
          <Text type="secondary" style={{ fontSize: '12px' }}>
            kgce/{record.standardUnit}
          </Text>
        </span>
      ),
    },
    {
      title: '启用状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean, record: EnergyType) => (
        <Switch
          checked={isActive}
          onChange={(checked) => handleStatusChange(record, checked)}
          loading={updateTypeMutation.isPending}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: EnergyType) => (
        <Space size="middle">
          <Button type="text" icon={<EditOutlined />} onClick={() => handleEdit(record)} style={{ color: '#0F6FDE' }}>
            编辑
          </Button>
          <Popconfirm
            title="确定要删除此能源品类吗？"
            description="删除后，相关用能记录及折标煤配置可能受影响。"
            onConfirm={() => deleteTypeMutation.mutate(record.id)}
            okText="确定"
            cancelText="取消"
            okButtonProps={{ danger: true, loading: deleteTypeMutation.isPending }}
          >
            <Button type="text" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 计量点列
  const pointColumns = [
    {
      title: '唯一编码',
      dataIndex: 'code',
      key: 'code',
      render: (val: string) => (
        <code style={{ background: '#F1F5F9', padding: '2px 6px', borderRadius: '4px' }}>{val}</code>
      ),
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: MeasurePoint) => (
        <Space>
          <Text strong>{text}</Text>
          {record.isMainMeter && <Tag color="red">总表</Tag>}
        </Space>
      ),
    },
    {
      title: '能源介质',
      dataIndex: ['energyType', 'name'],
      key: 'energyType',
      render: (name: string) => <Tag color="cyan">{name}</Tag>,
    },
    {
      title: '所属组织单元',
      dataIndex: ['orgUnit', 'name'],
      key: 'orgUnit',
    },
    {
      title: '数据录入单位',
      dataIndex: ['inputUnit', 'unitName'],
      key: 'inputUnitName',
    },
    {
      title: '采集方式',
      dataIndex: 'dataSource',
      key: 'dataSource',
      render: (val: string) => {
        const maps: any = {
          AUTO: { text: '自动采集', color: 'processing' },
          IMPORT: { text: '文件导入', color: 'orange' },
          MANUAL: { text: '手工录入', color: 'warning' },
          ESTIMATE: { text: '估算补录', color: 'default' },
        };
        return <Tag color={maps[val]?.color}>{maps[val]?.text}</Tag>;
      },
    },
    {
      title: '采集周期',
      dataIndex: 'collectCycle',
      key: 'collectCycle',
      render: (val: string) => {
        const maps: any = {
          HOURLY: '小时',
          DAILY: '日度',
          MONTHLY: '月度',
        };
        return maps[val] || val;
      },
    },
    {
      title: '启用状态',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive: boolean, record: MeasurePoint) => (
        <Switch
          checked={isActive}
          onChange={(checked) => handlePointStatusChange(record, checked)}
          loading={updatePointMutation.isPending}
        />
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: MeasurePoint) => (
        <Space size="middle">
          <Button type="text" icon={<EditOutlined />} onClick={() => handleEditPoint(record)} style={{ color: '#0F6FDE' }}>
            编辑
          </Button>
          <Popconfirm
            title="确定要删除此计量点吗？"
            description="删除前请确认没有与该计量点关联的用能记录。删除后不可恢复。"
            onConfirm={() => deletePointMutation.mutate(record.id)}
            okText="确定"
            cancelText="取消"
            okButtonProps={{ danger: true, loading: deletePointMutation.isPending }}
          >
            <Button type="text" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (isTypesLoading || isOrgLoading || isPointsLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', padding: '64px' }}>
        <Spin size="large" tip="加载能源配置中..." />
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', background: '#F8FAFC', minHeight: '100%' }}>
      {/* 头部 */}
      <div style={{ marginBottom: '24px' }}>
        <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0F172A' }}>
          能源配置管理
        </Title>
        <Paragraph type="secondary" style={{ margin: '4px 0 0 0' }}>
          维护系统支持的能源品类及单位换算标准，管理企业内所有能源计量网点及仪表的映射规则。
        </Paragraph>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        style={{ marginBottom: '16px' }}
        items={[
          {
            key: 'types',
            label: (
              <Space>
                <SettingOutlined />
                <span>能源品类配置</span>
              </Space>
            ),
            children: (
              <Card
                bordered={false}
                style={{ borderRadius: '0 12px 12px 12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                extra={
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleCreate}
                    style={{ background: '#0F6FDE', borderRadius: '6px' }}
                  >
                    新增品类
                  </Button>
                }
              >
                <Table
                  dataSource={energyTypes}
                  columns={columns}
                  rowKey="id"
                  pagination={false}
                  style={{ borderRadius: '8px', overflow: 'hidden' }}
                />
              </Card>
            ),
          },
          {
            key: 'points',
            label: (
              <Space>
                <DatabaseOutlined />
                <span>计量点台账</span>
              </Space>
            ),
            children: (
              <Card
                bordered={false}
                style={{ borderRadius: '0 12px 12px 12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                extra={
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={handleCreatePoint}
                    style={{ background: '#0F6FDE', borderRadius: '6px' }}
                  >
                    新增计量点
                  </Button>
                }
              >
                <Table
                  dataSource={measurePoints}
                  columns={pointColumns}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                  style={{ borderRadius: '8px', overflow: 'hidden' }}
                />
              </Card>
            ),
          },
        ]}
      />

      {/* 新建/编辑能源品类 Modal */}
      <Modal
        title={editingRecord ? '修改能源品类' : '新建能源品类'}
        open={isModalVisible}
        onOk={handleModalOk}
        onCancel={() => setIsModalVisible(false)}
        okText="确定"
        cancelText="取消"
        destroyOnClose
        confirmLoading={createTypeMutation.isPending || updateTypeMutation.isPending}
        style={{ borderRadius: '12px' }}
      >
        <Form form={form} layout="vertical" style={{ marginTop: '16px' }} requiredMark={false}>
          <Form.Item
            name="name"
            label="能源品类名称"
            rules={[{ required: true, message: '请输入名称，如天然气' }]}
          >
            <Input placeholder="输入中文品类名称" />
          </Form.Item>

          <Form.Item
            name="code"
            label="品类唯一编码"
            rules={[{ required: true, message: '请输入唯一代码，如GAS' }]}
            extra="大写英文字符，创建后不允许修改"
          >
            <Input placeholder="例如: GAS" disabled={!!editingRecord} />
          </Form.Item>

          <Form.Item
            name="standardUnit"
            label="标准计量单位"
            rules={[{ required: true, message: '请输入标准单位，如m³' }]}
          >
            <Input placeholder="例如: m³, kWh" />
          </Form.Item>

          <Form.Item
            name="tceFactorRef"
            label="折标煤参考系数"
            rules={[{ required: true, message: '请输入折标系数' }]}
            extra="每计量单位折算为标准煤的公斤数(kgce/单位)，参考国标GB/T 2589"
          >
            <InputNumber style={{ width: '100%' }} precision={6} placeholder="例如: 1.2143" />
          </Form.Item>

          <Form.Item name="sortOrder" label="同级排序号" rules={[{ required: true, message: '请输入排序值' }]}>
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>

          {editingRecord && (
            <Form.Item name="isActive" label="是否启用" valuePropName="checked">
              <Switch />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {/* 新建/编辑计量点 Modal */}
      <Modal
        title={editingPoint ? '修改计量点' : '新增计量点'}
        open={isPointModalVisible}
        onOk={handlePointModalOk}
        onCancel={() => setIsPointModalVisible(false)}
        okText="确定"
        cancelText="取消"
        destroyOnClose
        width={600}
        confirmLoading={createPointMutation.isPending || updatePointMutation.isPending}
        style={{ borderRadius: '12px' }}
      >
        <Form form={pointForm} layout="vertical" style={{ marginTop: '16px' }} requiredMark={false}>
          <Form.Item
            name="orgUnitId"
            label="所属组织单元"
            rules={[{ required: true, message: '请选择所属组织架构节点' }]}
          >
            <TreeSelect
              showSearch
              style={{ width: '100%' }}
              dropdownStyle={{ maxHeight: 400, overflow: 'auto' }}
              placeholder="选择组织单元"
              allowClear
              treeDefaultExpandAll
              treeData={orgTree}
              fieldNames={{ label: 'name', value: 'id', children: 'children' }}
            />
          </Form.Item>

          <Form.Item
            name="energyTypeId"
            label="能源介质"
            rules={[{ required: true, message: '请选择对应的能源介质' }]}
          >
            <Select
              placeholder="选择能源介质"
              onChange={(value) => {
                setSelectedEnergyTypeId(value);
                pointForm.setFieldsValue({ inputUnitId: undefined });
              }}
            >
              {energyTypes.map((t) => (
                <Option key={t.id} value={t.id}>
                  {t.name} ({t.code})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="inputUnitId"
            label="数据录入单位"
            rules={[{ required: true, message: '请选择录入单位' }]}
            extra="根据选择的能源介质联动筛选可用的换算计量单位"
          >
            <Select placeholder="请选择录入单位" disabled={!selectedEnergyTypeId}>
              {getSelectedUnits().map((u) => (
                <Option key={u.id} value={u.id}>
                  {u.unitName} (换算率: {u.toStandardFactor})
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="code"
            label="计量点唯一编码"
            rules={[{ required: true, message: '请输入唯一编码，如 MP-001' }]}
            extra="同一组织单元下的计量点编码不能重复"
          >
            <Input placeholder="输入计量点唯一编码" disabled={!!editingPoint} />
          </Form.Item>

          <Form.Item
            name="name"
            label="计量点名称"
            rules={[{ required: true, message: '请输入计量点名称' }]}
          >
            <Input placeholder="输入名称，如华东总进线电表" />
          </Form.Item>

          <Form.Item
            name="dataSource"
            label="数据采集方式"
            rules={[{ required: true, message: '请选择采集方式' }]}
          >
            <Select placeholder="数据采集方式">
              <Option value="MANUAL">手工录入</Option>
              <Option value="AUTO">自动采集</Option>
              <Option value="IMPORT">文件导入</Option>
              <Option value="ESTIMATE">估算补录</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="collectCycle"
            label="数据采集周期"
            rules={[{ required: true, message: '请选择采集周期' }]}
          >
            <Select placeholder="采集周期">
              <Option value="DAILY">日度周期</Option>
              <Option value="MONTHLY">月度周期</Option>
              <Option value="HOURLY">小时周期</Option>
            </Select>
          </Form.Item>

          <Form.Item name="meterId" label="表具物理ID (选填)">
            <Input placeholder="输入对应物理传感器/仪表编码，用于未来 IoT 对接" />
          </Form.Item>

          <Form.Item name="installDate" label="表具安装日期 (选填)">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item name="isMainMeter" label="是否为主计量表" valuePropName="checked">
            <Switch />
          </Form.Item>

          {editingPoint && (
            <Form.Item name="isActive" label="启用状态" valuePropName="checked">
              <Switch />
            </Form.Item>
          )}

          <Form.Item name="remarks" label="备注">
            <Input.TextArea placeholder="选填，补充表具或计量区域的描述信息" rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

// 状态小圆点辅助组件
const BadgeStatus: React.FC<{ status: boolean }> = ({ status }) => {
  return (
    <Space>
      <span
        style={{
          display: 'inline-block',
          width: 8,
          height: 8,
          borderRadius: '50%',
          backgroundColor: status ? '#52c41a' : '#ff4d4f',
        }}
      />
      <span>{status ? '启用中' : '已停用'}</span>
    </Space>
  );
};

export default EnergyConfig;
