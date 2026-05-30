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
  Select,
  DatePicker,
  Space,
  Tag,
  Typography,
  message,
  Popconfirm,
  Empty,
  Tooltip,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  AuditOutlined,
  BuildOutlined,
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

interface ProductionValueRecord {
  id: string;
  orgUnitId: string;
  periodType: 'DAILY' | 'MONTHLY' | 'YEARLY';
  period: string;
  value: number;
  productType: string | null;
  status: 'DRAFT' | 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'VOID';
  createdBy: string;
  createdAt: string;
  remarks: string | null;
  orgUnit: {
    id: string;
    name: string;
    level: string;
  };
}

const ProductionValueEntry: React.FC = () => {
  const queryClient = useQueryClient();

  // 当前登录用户权限判断
  const isAuditor = hasRole('ADMIN', 'ORG_MANAGER');

  // 页面状态
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedOrgName, setSelectedOrgName] = useState<string>('');
  const [periodType, setPeriodType] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [includeChildren, setIncludeChildren] = useState<boolean>(true);

  // 弹窗状态
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ProductionValueRecord | null>(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditingRecord, setAuditingRecord] = useState<ProductionValueRecord | null>(null);
  const [siderBroken, setSiderBroken] = useState(false);

  const [form] = Form.useForm();
  const [auditForm] = Form.useForm();

  // 1. 查询组织架构树
  const { data: orgUnits = [] } = useQuery<OrgNode[]>({
    queryKey: ['/org-units'],
    queryFn: async () => (await request.get('/org-units')) as any,
  });

  // 2. 查询当前选择的组织及子节点下的产值记录
  const { data: pvRecords = [], isLoading } = useQuery<ProductionValueRecord[]>({
    queryKey: ['/production-values', selectedOrgId, periodType, includeChildren],
    queryFn: async () => {
      if (!selectedOrgId) return [];
      return (await request.get('/production-values', {
        params: {
          orgUnitId: selectedOrgId,
          periodType,
          includeChildren: includeChildren ? 'true' : 'false',
        },
      })) as any;
    },
    enabled: !!selectedOrgId,
  });

  // 3. Mutation: 新增/修改
  const saveMutation = useMutation({
    mutationFn: async (values: any) => {
      if (editingRecord) {
        return request.put(`/production-values/${editingRecord.id}`, values);
      } else {
        return request.post('/production-values', values);
      }
    },
    onSuccess: () => {
      message.success(editingRecord ? '产值记录修改成功，已重新提审' : '产值记录申报成功');
      setIsFormModalOpen(false);
      setEditingRecord(null);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['/production-values'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '操作失败');
    },
  });

  // 4. Mutation: 审核
  const auditMutation = useMutation({
    mutationFn: async ({ id, status, remarks }: { id: string; status: string; remarks: string }) => {
      return request.post(`/production-values/${id}/audit`, { status, remarks });
    },
    onSuccess: (_, variables) => {
      message.success(variables.status === 'CONFIRMED' ? '审核通过成功' : '记录已被退回');
      setIsAuditModalOpen(false);
      setAuditingRecord(null);
      auditForm.resetFields();
      queryClient.invalidateQueries({ queryKey: ['/production-values'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '操作失败');
    },
  });

  // 5. Mutation: 删除
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return request.delete(`/production-values/${id}`);
    },
    onSuccess: () => {
      message.success('记录删除成功');
      queryClient.invalidateQueries({ queryKey: ['/production-values'] });
    },
    onError: (err: any) => {
      message.error(err?.response?.data?.message || '删除失败');
    },
  });

  // 优化组织树层级 Pill Tag 的定制渲染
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
      // 提取节点的原始纯文本名称
      const rawNode = orgUnits.flatMap(function traverse(node): any {
        if (node.id === selectedKeys[0]) return [node];
        return node.children ? node.children.flatMap(traverse) : [];
      })[0];
      setSelectedOrgName(rawNode?.name || info.node.key);
    }
  };

  // 打开申报弹框
  const handleOpenAddModal = () => {
    if (!selectedOrgId) {
      message.warning('请先在左侧选择一个组织节点');
      return;
    }
    setEditingRecord(null);
    form.setFieldsValue({
      orgUnitId: selectedOrgId,
      periodType: 'MONTHLY',
      value: undefined,
      productType: '',
      remarks: '',
      period: undefined,
    });
    setIsFormModalOpen(true);
  };

  // 打开编辑弹框
  const handleOpenEditModal = (record: ProductionValueRecord) => {
    setEditingRecord(record);
    form.setFieldsValue({
      orgUnitId: record.orgUnitId,
      periodType: record.periodType,
      value: record.value,
      productType: record.productType,
      remarks: record.remarks,
      period: record.periodType === 'MONTHLY' ? dayjs(record.period, 'YYYY-MM') : dayjs(record.period, 'YYYY'),
    });
    setIsFormModalOpen(true);
  };

  // 打开审核弹框
  const handleOpenAuditModal = (record: ProductionValueRecord) => {
    setAuditingRecord(record);
    auditForm.setFieldsValue({
      status: 'CONFIRMED',
      remarks: '',
    });
    setIsAuditModalOpen(true);
  };

  const handleFormSubmit = () => {
    form.validateFields().then((values) => {
      const formattedValues = {
        ...values,
        period: values.periodType === 'MONTHLY' ? values.period.format('YYYY-MM') : values.period.format('YYYY'),
      };
      saveMutation.mutate(formattedValues);
    });
  };

  const handleAuditSubmit = () => {
    if (!auditingRecord) return;
    auditForm.validateFields().then((values) => {
      auditMutation.mutate({
        id: auditingRecord.id,
        status: values.status,
        remarks: values.remarks,
      });
    });
  };

  // 表格列定义
  const columns = [
    {
      title: '所属组织',
      dataIndex: ['orgUnit', 'name'],
      key: 'orgUnitName',
      render: (text: string) => <Text style={{ fontWeight: 600, color: '#334155' }}>{text}</Text>
    },
    {
      title: '产值期间',
      dataIndex: 'period',
      key: 'period',
      render: (text: string, r: ProductionValueRecord) => (
        <span style={{ fontWeight: 500, color: '#475569' }}>
          {text} <Tag color={r.periodType === 'YEARLY' ? 'blue' : 'default'} style={{ scale: '0.85', marginLeft: 4 }}>{r.periodType === 'YEARLY' ? '年度' : '月度'}</Tag>
        </span>
      ),
    },
    {
      title: '产值金额 (万元)',
      dataIndex: 'value',
      key: 'value',
      render: (val: number) => (
        <span style={{ color: '#2563eb', fontWeight: 700, fontSize: 14 }}>{val.toLocaleString()} 万元</span>
      ),
    },
    {
      title: '产品类型',
      dataIndex: 'productType',
      key: 'productType',
      render: (text: string) => text || <Text type="secondary">-</Text>,
    },
    {
      title: '审核状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        switch (status) {
          case 'PENDING':
            return (
              <span style={{ color: '#d97706', background: '#fef3c7', border: '1px solid #fde68a', borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 500 }}>
                待审核
              </span>
            );
          case 'CONFIRMED':
            return (
              <span style={{ color: '#059669', background: '#d1fae5', border: '1px solid #a7f3d0', borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 500 }}>
                已确认
              </span>
            );
          case 'REJECTED':
            return (
              <span style={{ color: '#dc2626', background: '#fee2e2', border: '1px solid #fecaca', borderRadius: 12, padding: '2px 10px', fontSize: 12, fontWeight: 500 }}>
                已退回
              </span>
            );
          default:
            return <Tag>{status}</Tag>;
        }
      },
    },
    {
      title: '备注',
      dataIndex: 'remarks',
      key: 'remarks',
      render: (text: string) => text || <Text type="secondary">-</Text>,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ProductionValueRecord) => (
        <Space size="middle">
          {record.status !== 'CONFIRMED' && (
            <>
              <Tooltip title="编辑">
                <Button
                  type="text"
                  shape="circle"
                  icon={<EditOutlined style={{ color: '#4b5563' }} />}
                  onClick={() => handleOpenEditModal(record)}
                />
              </Tooltip>
              <Popconfirm
                title="确定删除此条产值记录吗？"
                onConfirm={() => deleteMutation.mutate(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Tooltip title="删除">
                  <Button type="text" shape="circle" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            </>
          )}
          {isAuditor && record.status === 'PENDING' && (
            <Button
              type="primary"
              size="small"
              style={{ borderRadius: 4, background: '#10b981', borderColor: '#10b981' }}
              icon={<AuditOutlined />}
              onClick={() => handleOpenAuditModal(record)}
            >
              审核
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Layout style={{ height: '100%', background: '#F8FAFC' }}>
      {/* 组织架构筛选侧边栏 */}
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
        <div style={{ marginBottom: 16 }}>
          <Space>
            <BuildOutlined style={{ color: 'var(--primary-color)', fontSize: 16 }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>组织架构层级</span>
          </Space>
        </div>

        <div style={{ marginBottom: 16 }}>
          <Select
            value={includeChildren ? 'children' : 'self'}
            onChange={(val) => setIncludeChildren(val === 'children')}
            style={{ width: '100%' }}
            options={[
              { value: 'children', label: '包含下级子单元数据' },
              { value: 'self', label: '仅限选中组织数据' },
            ]}
          />
        </div>

        <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto', paddingRight: '4px' }}>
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
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="无组织架构数据" />
          )}
        </div>
      </Sider>

      {/* 右侧数据录入台账明细 */}
      <Content style={{ background: 'transparent', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }} className="animate-fade-in">
          <div>
            <h2 style={{ margin: 0, fontWeight: 800, color: '#0F172A', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '20px' }}>
              {siderBroken && (<span onClick={() => setSiderBroken(false)} style={{ cursor: 'pointer', fontSize: 18, marginRight: 8 }}><MenuUnfoldOutlined /></span>)}
              产值数据录入台账 — {selectedOrgName || '未选择组织'}
            </h2>
            <Text type="secondary" style={{ fontSize: 13, marginTop: 4, display: 'inline-block' }}>
              录入并审核各周期组织产值数据，计算万元产值综合能耗的核心分母项。
            </Text>
          </div>
          <Space size="middle">
            <Select
              value={periodType}
              onChange={(val) => setPeriodType(val)}
              style={{ width: 120 }}
              options={[
                { value: 'MONTHLY', label: '按月度展示' },
                { value: 'YEARLY', label: '按年度展示' },
              ]}
            />
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenAddModal}
              style={{ height: '40px' }}
            >
              录入产值
            </Button>
          </Space>
        </div>

        <Table
          dataSource={pvRecords}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{ pageSize: 10, showTotal: (total) => `共 ${total} 条产值记录` }}
          style={{
            border: '1px solid #f0f0f0',
            borderRadius: 8,
            overflow: 'hidden'
          }}
        />

        {/* 产值数据录入表单弹窗 */}
        <Modal
          title={<span style={{ fontWeight: 600, color: '#1e293b' }}>{editingRecord ? '修改产值申报' : '新增产值数据申报'}</span>}
          open={isFormModalOpen}
          onOk={handleFormSubmit}
          onCancel={() => setIsFormModalOpen(false)}
          okText="提交申报"
          cancelText="取消"
          confirmLoading={saveMutation.isPending}
          destroyOnClose
          style={{ borderRadius: 8 }}
        >
          <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
            <Form.Item name="orgUnitId" label="申报组织单元" rules={[{ required: true }]}>
              <Select disabled>
                {orgUnits.map((u) => (
                  <Select.Option key={u.id} value={u.id}>
                    {u.name}
                  </Select.Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item name="periodType" label="周期类型" rules={[{ required: true }]}>
              <Select onChange={() => {
                form.setFieldValue('period', undefined);
              }}>
                <Select.Option value="MONTHLY">月度</Select.Option>
                <Select.Option value="YEARLY">年度</Select.Option>
              </Select>
            </Form.Item>

            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.periodType !== currentValues.periodType}
            >
              {({ getFieldValue }) => {
                const type = getFieldValue('periodType');
                return (
                  <Form.Item name="period" label="统计周期期间" rules={[{ required: true, message: '请选择期间' }]}>
                    {type === 'YEARLY' ? (
                      <DatePicker picker="year" style={{ width: '100%' }} />
                    ) : (
                      <DatePicker picker="month" style={{ width: '100%' }} />
                    )}
                  </Form.Item>
                );
              }}
            </Form.Item>

            <Form.Item
              name="value"
              label="产值金额 (万元人民币)"
              rules={[{ required: true, message: '请输入产值金额' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={0}
                precision={2}
                placeholder="请输入产值，单位为万元，如：120.50"
              />
            </Form.Item>

            <Form.Item name="productType" label="主营产品类型 (选填)">
              <Input placeholder="例如：新能源电池、化工原料" />
            </Form.Item>

            <Form.Item name="remarks" label="数据申报说明与备注">
              <Input.TextArea rows={3} placeholder="请填写必要的数据备注说明" />
            </Form.Item>
          </Form>
        </Modal>

        {/* 产值数据审核弹窗 */}
        <Modal
          title={<span style={{ fontWeight: 600, color: '#1e293b' }}>审核产值数据申报</span>}
          open={isAuditModalOpen}
          onOk={handleAuditSubmit}
          onCancel={() => setIsAuditModalOpen(false)}
          okText="确认审核"
          cancelText="取消"
          confirmLoading={auditMutation.isPending}
          destroyOnClose
        >
          <div
            style={{
              margin: '16px 0',
              padding: '16px',
              background: '#f8fafc',
              borderRadius: 8,
              border: '1px solid #e2e8f0',
              fontSize: 13
            }}
          >
            <div style={{ marginBottom: 6 }}><Text type="secondary">审核组织：</Text> <Text strong>{auditingRecord?.orgUnit?.name}</Text></div>
            <div style={{ marginBottom: 6 }}><Text type="secondary">产值期间：</Text> <Text strong>{auditingRecord?.period} ({auditingRecord?.periodType === 'YEARLY' ? '年度' : '月度'})</Text></div>
            <div><Text type="secondary">产值数值：</Text> <Text strong style={{ color: '#2563eb', fontSize: 15 }}>{auditingRecord?.value.toLocaleString()} 万元</Text></div>
          </div>
          <Form form={auditForm} layout="vertical">
            <Form.Item name="status" label="审核意见结论" rules={[{ required: true }]}>
              <Select>
                <Select.Option value="CONFIRMED">
                  <Space><CheckCircleOutlined style={{ color: '#10b981' }} /> 审核通过并正式发布数据</Space>
                </Select.Option>
                <Select.Option value="REJECTED">
                  <Space><CloseCircleOutlined style={{ color: '#ef4444' }} /> 驳回审核，退回录入者修改</Space>
                </Select.Option>
              </Select>
            </Form.Item>
            <Form.Item name="remarks" label="审核意见批注说明">
              <Input.TextArea rows={3} placeholder="若驳回，请务必填写驳回原因" />
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
};

export default ProductionValueEntry;
