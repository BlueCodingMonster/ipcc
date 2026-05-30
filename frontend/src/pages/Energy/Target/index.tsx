import React, { useState, useEffect } from 'react';
import { Layout, Tree, Card, Typography, Space, Select, Button, Table, DatePicker, Empty, Tag, Progress, Modal, Form, InputNumber, message } from 'antd';
import { ClusterOutlined, PlusOutlined, EditOutlined, ThunderboltOutlined, CarryOutOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import request from '../../../utils/request';
import dayjs from 'dayjs';

const { Sider, Content } = Layout;
const { Title, Text } = Typography;

export default function Target() {
  const queryClient = useQueryClient();
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [includeChildren, setIncludeChildren] = useState<boolean>(true);
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');
  const [period, setPeriod] = useState<dayjs.Dayjs>(dayjs());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [siderBroken, setSiderBroken] = useState(false);
  const [form] = Form.useForm();

  // 1. 获取组织架构树
  const { data: orgUnits = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: async () => {
      return (await request.get('/org-units')) as any;
    },
  });

  // 2. 获取能源字典
  const { data: energyTypes = [] } = useQuery({
    queryKey: ['energy-types'],
    queryFn: async () => {
      return (await request.get('/energy-types')) as any;
    },
  });

  // 组织树构建
  const buildTreeData = (nodes: any[]): any[] => {
    return nodes.map((u: any) => ({
      title: u.name,
      key: u.id,
      level: u.level,
      children: u.children ? buildTreeData(u.children) : [],
    }));
  };
  const treeData = buildTreeData(orgUnits);

  useEffect(() => {
    if (orgUnits.length > 0 && !selectedOrgId) {
      setSelectedOrgId(orgUnits[0].id);
      setSelectedOrgName(orgUnits[0].name);
    }
  }, [orgUnits, selectedOrgId]);

  const handleSelectOrg = (selectedKeys: any, info: any) => {
    if (selectedKeys.length > 0) {
      setSelectedOrgId(selectedKeys[0]);
      const rawNode = orgUnits.find((u: any) => u.id === selectedKeys[0]);
      setSelectedOrgName(rawNode?.name || info.node.title);
    }
  };

  // 3. 获取联合考核数据
  const periodStr = periodType === 'YEARLY' ? period.format('YYYY') : period.format('YYYY-MM');
  const { data: targetData = [], isLoading } = useQuery({
    queryKey: ['energy-targets', selectedOrgId, includeChildren, periodType, periodStr],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      return (await request.get('/energy-targets/completion', {
        params: {
          orgUnitId: selectedOrgId,
          includeChildren,
          periodType,
          period: periodStr,
        },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 4. 提交目标
  const upsertMutation = useMutation({
    mutationFn: async (values: any) => {
      await request.post('/energy-targets', {
        orgUnitId: selectedOrgId,
        periodType,
        period: periodStr,
        ...values,
      });
    },
    onSuccess: () => {
      message.success('节能目标配置成功！');
      setIsModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['energy-targets'] });
    },
    onError: (err: any) => {
      message.error(err.response?.data?.message || '配置失败');
    },
  });

  const handleOpenModal = () => {
    form.resetFields();
    setIsModalOpen(true);
  };

  const columns = [
    {
      title: '组织节点',
      dataIndex: ['orgUnit', 'name'],
      key: 'orgName',
      width: 150,
      render: (text: string) => <Text strong style={{ color: '#1e293b' }}>{text}</Text>,
    },
    {
      title: '能源品类',
      key: 'energyType',
      width: 120,
      render: (_: any, record: any) => (
        <Space>
          <ThunderboltOutlined style={{ color: '#0ea5e9' }} />
          <Text>{record.energyType.name}</Text>
        </Space>
      ),
    },
    {
      title: '考核周期',
      dataIndex: 'period',
      key: 'period',
      width: 100,
      render: (text: string) => <Tag color="blue">{text}</Tag>,
    },
    {
      title: '目标控制值',
      key: 'targetValue',
      width: 140,
      render: (_: any, record: any) => (
        <Text strong style={{ color: '#0f172a' }}>
          {record.targetValue.toLocaleString()} <Text type="secondary" style={{ fontSize: 12 }}>{record.energyType.standardUnit}</Text>
        </Text>
      ),
    },
    {
      title: '已产生实际消耗',
      key: 'actualValue',
      width: 140,
      render: (_: any, record: any) => (
        <Text strong style={{ color: record.actualValue > record.targetValue ? '#ef4444' : '#10b981' }}>
          {record.actualValue.toLocaleString()} <Text type="secondary" style={{ fontSize: 12 }}>{record.energyType.standardUnit}</Text>
        </Text>
      ),
    },
    {
      title: '目标完成进度',
      key: 'completionRate',
      width: 250,
      render: (_: any, record: any) => {
        const rate = Math.min(record.completionRate, 100);
        let strokeColor = '#10b981'; // Green
        if (record.completionRate >= 100) {
          strokeColor = '#ef4444'; // Red (Exceeded)
        } else if (record.completionRate >= 80) {
          strokeColor = '#f59e0b'; // Orange (Warning)
        }
        return (
          <div style={{ width: '100%', paddingRight: 20 }}>
            <Progress 
              percent={Number(record.completionRate.toFixed(1))} 
              strokeColor={strokeColor}
              status={record.completionRate >= 100 ? 'exception' : 'normal'}
            />
          </div>
        );
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: any) => (
        <Button 
          type="link" 
          icon={<EditOutlined />} 
          onClick={() => {
            form.setFieldsValue({
              energyTypeId: record.energyType.id,
              targetValue: record.targetValue,
              targetTce: record.targetTce,
            });
            setIsModalOpen(true);
          }}
          style={{ padding: 0 }}
        >
          调整额度
        </Button>
      ),
    },
  ];

  return (
    <Layout style={{ height: '100%', background: '#F8FAFC' }}>
      {/* 左侧组织树 */}
      <Sider
        width={290}
        theme="light"
        breakpoint="lg"
        collapsedWidth={0}
        trigger={null}
        onBreakpoint={(broken) => setSiderBroken(broken)}
        className="glass-panel"
        style={{
          padding: '24px 16px',
          background: 'rgba(255, 255, 255, 0.8)',
          marginRight: '20px',
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <Space>
            <ClusterOutlined style={{ color: 'var(--primary-color)', fontSize: 16 }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>范围筛选面板</span>
          </Space>
        </div>
        <Select
          value={includeChildren ? 'children' : 'self'}
          onChange={(val) => setIncludeChildren(val === 'children')}
          style={{ width: '100%', marginBottom: 16 }}
          options={[
            { value: 'children', label: '包含下级子单元数据' },
            { value: 'self', label: '仅限选中组织数据' },
          ]}
        />
        <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
          {orgUnits.length > 0 ? (
            <Tree
              showLine={{ showLeafIcon: false }}
              defaultExpandAll
              treeData={treeData}
              selectedKeys={selectedOrgId ? [selectedOrgId] : []}
              onSelect={handleSelectOrg}
              style={{ background: 'transparent' }}
            />
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无组织架构数据" />
          )}
        </div>
      </Sider>

      {/* 右侧考核台账 */}
      <Content style={{ background: 'transparent', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }} className="animate-fade-in">
          <div>
            <h2 style={{ margin: 0, fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '20px' }}>
              {siderBroken && (<span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}><MenuUnfoldOutlined /></span>)}
              节能目标进度看板 — {selectedOrgName || '未选择组织'}
            </h2>
            <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
              下达周期目标额度，实时对比实际消耗量，系统将自动对即将超标或已超标的节点标记红色异常。
            </Text>
          </div>
          <Space size="middle">
            <Select
              value={periodType}
              onChange={(val) => setPeriodType(val)}
              style={{ width: 120 }}
              options={[
                { value: 'YEARLY', label: '年度考核' },
                { value: 'MONTHLY', label: '月度考核' },
              ]}
            />
            <DatePicker
              picker={periodType === 'YEARLY' ? 'year' : 'month'}
              value={period}
              onChange={(val) => val && setPeriod(val)}
              allowClear={false}
              style={{ width: 140 }}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenModal}
              disabled={!selectedOrgId}
              style={{ height: '40px' }}
            >
              配置下发目标
            </Button>
          </Space>
        </div>

        <Table
          dataSource={targetData}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          scroll={{ x: 1000 }}
          pagination={{ pageSize: 15 }}
          className="glass-panel animate-fade-in-up"
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="当前维度下暂未配置节能目标额度" /> }}
        />

        {/* 目标配置弹窗 */}
        <Modal
          title={
            <Space>
              <CarryOutOutlined style={{ color: 'var(--primary-color)' }} />
              <span>下发节能考核指标 ({periodStr})</span>
            </Space>
          }
          open={isModalOpen}
          onCancel={() => setIsModalOpen(false)}
          onOk={() => form.submit()}
          okText="确认下发"
          cancelText="取消"
          destroyOnClose
        >
          <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: 6, marginBottom: 20 }}>
            <Text type="secondary" style={{ fontSize: 13 }}>当前配置组织：</Text>
            <Text strong style={{ color: '#0f172a' }}>{selectedOrgName}</Text>
          </div>
          <Form form={form} layout="vertical" onFinish={(vals) => upsertMutation.mutate(vals)}>
            <Form.Item name="energyTypeId" label="考核能源品类" rules={[{ required: true, message: '请选择品类' }]}>
              <Select placeholder="请选择要考核的能源类型">
                {energyTypes.map((t: any) => (
                  <Select.Option key={t.id} value={t.id}>
                    {t.name} ({t.standardUnit})
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="targetValue" label="目标消耗限额 (标准单位)" rules={[{ required: true, message: '请输入目标限额' }]}>
              <InputNumber style={{ width: '100%' }} min={0} placeholder="例: 100000" />
            </Form.Item>
            <Form.Item name="targetTce" label="折标煤目标限额 (选填 tce)">
              <InputNumber style={{ width: '100%' }} min={0} placeholder="可根据实际测算选填" />
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
}
