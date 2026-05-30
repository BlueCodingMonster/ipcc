import React from 'react';
import { Form, Input, Button, Card, Row, Col, Select, message, Spin, Typography, Space, Tag } from 'antd';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BankOutlined, ThunderboltOutlined, EnvironmentOutlined, SaveOutlined } from '@ant-design/icons';
import request from '../../../utils/request';

const { Title, Paragraph, Text } = Typography;
const { Option } = Select;

interface Company {
  id: string;
  name: string;
  shortName?: string;
  unifiedCode: string;
  industryCode: string;
  industryName: string;
  contact?: string;
  address?: string;
  gridRegion: string;
}

const gridRegions = [
  { value: 'NORTH', label: '华北电网' },
  { value: 'NORTHEAST', label: '东北电网' },
  { value: 'EAST', label: '华东电网' },
  { value: 'CENTRAL', label: '华中电网' },
  { value: 'NORTHWEST', label: '西北电网' },
  { value: 'SOUTH', label: '南方电网' },
];

const CompanyInfo: React.FC = () => {
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  // 查询企业信息
  const { data: company, isLoading } = useQuery<Company>({
    queryKey: ['company'],
    queryFn: async () => {
      const data = (await request.get('/companies')) as any;
      form.setFieldsValue(data);
      return data;
    },
  });

  // 更新企业信息
  const updateMutation = useMutation({
    mutationFn: async (values: Partial<Company>) => {
      if (!company?.id) throw new Error('ID missing');
      return (await request.put(`/companies/${company.id}`, values)) as any;
    },
    onSuccess: () => {
      message.success('企业基础信息已成功保存！');
      queryClient.invalidateQueries({ queryKey: ['company'] });
    },
    onError: (error: any) => {
      // 错误拦截器已提示
    },
  });

  const onFinish = (values: any) => {
    updateMutation.mutate(values);
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', padding: '64px' }}>
        <Spin size="large" tip="加载企业基础数据中..." />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100%', background: 'transparent' }} className="animate-fade-in">
      {/* 头部标题区域 */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontWeight: 800, color: 'var(--text-title)', fontFamily: "'Plus Jakarta Sans', sans-serif", fontSize: '22px' }}>企业基础信息</h2>
          <Text type="secondary" style={{ marginTop: 4, display: 'inline-block', fontSize: 13 }}>管理企业法人、社会信用代码、所属行业与用电电网区域等底层主数据配置。</Text>
        </div>
        <Tag color="blue" icon={<BankOutlined />} style={{ padding: '4px 12px', fontSize: 13, borderRadius: 6 }}>
          主数据维护
        </Tag>
      </div>

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        requiredMark={false}
        size="large"
      >
        <Row gutter={[24, 24]}>
          {/* 左侧：工商基础信息 */}
          <Col xs={24} lg={16}>
            <Card
              title={
                <Space>
                  <span style={{ color: 'var(--primary-color)', fontSize: '18px' }}><BankOutlined /></span>
                  <span style={{ fontWeight: 600 }}>工商登记及基础信息</span>
                </Space>
              }
              bordered={false}
              className="glass-panel"
            >
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item
                    name="name"
                    label="企业名称"
                    rules={[{ required: true, message: '请输入企业全称' }]}
                  >
                    <Input placeholder="请输入登记的企业全称" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="shortName"
                    label="企业简称"
                  >
                    <Input placeholder="请输入企业常用简称" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="unifiedCode"
                    label="统一社会信用代码"
                    rules={[
                      { required: true, message: '请输入统一社会信用代码' },
                      { len: 18, message: '社会信用代码必须为 18 位' },
                    ]}
                  >
                    <Input placeholder="18位营业执照信用代码" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="industryCode"
                    label="国标行业编码"
                    rules={[{ required: true, message: '请输入国标行业编码' }]}
                  >
                    <Input placeholder="例如: C26" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="industryName"
                    label="国标行业名称"
                    rules={[{ required: true, message: '请输入国标行业名称' }]}
                  >
                    <Input placeholder="例如: 电气机械和器材制造业" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24} md={12}>
                  <Form.Item
                    name="contact"
                    label="主要联系人"
                  >
                    <Input placeholder="企业主要能碳工作联系人" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>

                <Col xs={24}>
                  <Form.Item
                    name="address"
                    label="办公地址"
                  >
                    <Input placeholder="详细地址" style={{ borderRadius: '6px' }} />
                  </Form.Item>
                </Col>
              </Row>
            </Card>
          </Col>

          {/* 右侧：能碳核算边界信息 */}
          <Col xs={24} lg={8}>
            <Row gutter={[24, 24]}>
              <Col span={24}>
                <Card
                  title={
                    <Space>
                      <span style={{ color: '#F59E0B', fontSize: '18px' }}><ThunderboltOutlined /></span>
                      <span style={{ fontWeight: 600 }}>能碳管理边界</span>
                    </Space>
                  }
                  bordered={false}
                  className="glass-panel"
                >
                  <Form.Item
                    name="gridRegion"
                    label="所属区域电网"
                    rules={[{ required: true, message: '请选择电网区域' }]}
                    extra="用于默认核算间接碳排放（Scope 2）时的区域网架因子匹配依据。"
                  >
                    <Select placeholder="请选择区域电网" style={{ borderRadius: '6px' }}>
                      {gridRegions.map((region) => (
                        <Option key={region.value} value={region.value}>
                          {region.label}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Card>
              </Col>

              <Col span={24}>
                <Card
                  bordered={false}
                  style={{
                    background: 'linear-gradient(135deg, #064E3B 0%, #1E3A8A 100%)',
                    color: '#fff',
                    borderRadius: '16px',
                    boxShadow: 'var(--shadow-md)'
                  }}
                >
                  <h3 style={{ color: '#fff', margin: 0, display: 'flex', alignItems: 'center', fontSize: 15, fontWeight: 700 }}>
                    <EnvironmentOutlined style={{ marginRight: '8px' }} /> 温馨提示
                  </h3>
                  <Paragraph style={{ color: 'rgba(255,255,255,0.85)', fontSize: '13px', marginTop: '12px', marginBottom: 0, lineHeight: 1.6 }}>
                    企业基础信息是系统计算二氧化碳排放量（基于能耗因子折算）和判断管理边界的底层依据。
                    <br />
                    修改电网区域后，系统将自动调整对应电力消费的碳排放因子。若电网公布了最新的排放因子，请前往排放因子管理中手动覆写。
                  </Paragraph>
                </Card>
              </Col>
            </Row>
          </Col>
        </Row>

        {/* 底部保存条 */}
        <div style={{
          marginTop: '24px',
          padding: '16px 24px',
          background: 'rgba(255, 255, 255, 0.4)',
          backdropFilter: 'blur(8px)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          display: 'flex',
          justifyContent: 'flex-end',
        }}>
          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={updateMutation.isPending}
            style={{ borderRadius: '6px', padding: '0 24px', height: '40px' }}
          >
            保存基础配置
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default CompanyInfo;
