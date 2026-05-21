import React, { useState } from 'react';
import { Form, Input, Button, Checkbox, Row, Col, Typography, Divider, Space, message } from 'antd';
import { UserOutlined, LockOutlined, ThunderboltOutlined, WechatOutlined, DingdingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import request from '../../utils/request';

const { Title, Text, Paragraph } = Typography;

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const res: any = await request.post('/auth/login', {
        username: values.username,
        password: values.password,
      });
      localStorage.setItem('token', res.token);
      localStorage.setItem('user', JSON.stringify(res.user));
      message.success('登录成功！');
      navigate('/dashboard');
    } catch (error) {
      // request interceptor already handles message.error
    } finally {
      setLoading(false);
    }
  };

  return (
    <Row style={{ minHeight: '100vh' }}>
      {/* 左侧品牌展示区 (60%) */}
      <Col span={14} style={{ background: 'linear-gradient(180deg, #0A2558 0%, #1a4a8a 100%)', display: 'flex', flexDirection: 'column', padding: '48px 64px' }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 64 }}>
          <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#fff', display: 'flex', justifyContent: 'center', alignItems: 'center', marginRight: 16 }}>
            <ThunderboltOutlined style={{ fontSize: 24, color: '#0A2558' }} />
          </div>
          <Title level={2} style={{ color: '#fff', margin: 0 }}>企业能碳管理中心</Title>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 600 }}>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', padding: 24, borderRadius: 16, marginBottom: 24, backdropFilter: 'blur(10px)' }}>
            <Title level={4} style={{ color: '#fff', marginTop: 0 }}>📊 实时能耗监测</Title>
            <Paragraph style={{ color: 'rgba(255,255,255,0.8)' }}>集团/工厂/车间多级能耗数据实时采集与展示</Paragraph>
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', padding: 24, borderRadius: 16, marginBottom: 24, backdropFilter: 'blur(10px)' }}>
            <Title level={4} style={{ color: '#fff', marginTop: 0 }}>🌿 碳排核算管理</Title>
            <Paragraph style={{ color: 'rgba(255,255,255,0.8)' }}>基于GHG协议的全范围碳排放核算与跟踪</Paragraph>
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', padding: 24, borderRadius: 16, backdropFilter: 'blur(10px)' }}>
            <Title level={4} style={{ color: '#fff', marginTop: 0 }}>🔔 智能预警管控</Title>
            <Paragraph style={{ color: 'rgba(255,255,255,0.8)' }}>多维度阈值预警，异常数据自动推送与闭环处理</Paragraph>
          </div>
        </div>

        <Text style={{ color: 'rgba(255,255,255,0.5)', marginTop: 'auto' }}>
          © 2024 企业能碳管理平台 v2.0
        </Text>
      </Col>

      {/* 右侧登录表单区 (40%) */}
      <Col span={10} style={{ background: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: 48 }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <Title level={2} style={{ marginBottom: 8 }}>欢迎回来</Title>
          <Text type="secondary" style={{ display: 'block', marginBottom: 40, fontSize: 16 }}>请登录您的账户</Text>

          <Form
            name="normal_login"
            layout="vertical"
            initialValues={{ remember: true }}
            onFinish={onFinish}
            size="large"
          >
            <Form.Item
              label="用户名"
              name="username"
              rules={[{ required: true, message: '请输入用户名/手机号' }]}
            >
              <Input prefix={<UserOutlined className="site-form-item-icon" />} placeholder="请输入用户名/手机号" />
            </Form.Item>
            <Form.Item
              label="密码"
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined className="site-form-item-icon" />}
                placeholder="请输入密码"
              />
            </Form.Item>
            <Form.Item>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox>记住我</Checkbox>
                </Form.Item>
                <a style={{ color: '#0F6FDE' }} href="">
                  忘记密码？
                </a>
              </div>
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} style={{ width: '100%', background: '#0F6FDE' }}>
                登录
              </Button>
            </Form.Item>
          </Form>

          <Divider plain>其他方式登录</Divider>
          
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <Space size="large">
              <Button shape="circle" icon={<WechatOutlined style={{ color: '#07C160' }} />} size="large" />
              <Button shape="circle" icon={<DingdingOutlined style={{ color: '#007FFF' }} />} size="large" />
            </Space>
          </div>

          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">如需开通账号，请联系系统管理员</Text>
          </div>
        </div>
      </Col>
    </Row>
  );
};

export default Login;
