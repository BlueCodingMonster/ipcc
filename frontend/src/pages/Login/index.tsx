import React, { useState } from 'react';
import { Form, Input, Button, Checkbox, Row, Col, Typography, Divider, Space, message, Tooltip } from 'antd';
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
    <Row style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      {/* 左侧品牌展示区 (60%) */}
      <Col
        xs={0}
        md={14}
        style={{
          background: 'radial-gradient(circle at 10% 20%, #06152d 0%, #0A192F 40%, #064e3b 100%)',
          display: 'flex',
          flexDirection: 'column',
          padding: '48px 64px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Glow effect overlays */}
        <div style={{
          position: 'absolute',
          top: '-10%',
          right: '-10%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16, 185, 129, 0.08) 0%, rgba(16, 185, 129, 0) 70%)',
          filter: 'blur(40px)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute',
          bottom: '-10%',
          left: '-10%',
          width: '600px',
          height: '600px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(59, 130, 246, 0.05) 0%, rgba(59, 130, 246, 0) 70%)',
          filter: 'blur(50px)',
          pointerEvents: 'none',
        }} />

        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 64, zIndex: 1 }} className="animate-fade-in">
          <div style={{
            width: 44,
            height: 44,
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 16,
            boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)',
          }}>
            <ThunderboltOutlined style={{ fontSize: 22, color: '#fff' }} />
          </div>
          <span style={{ fontSize: '22px', fontWeight: 800, color: '#fff', letterSpacing: '1px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            能碳管理中心
          </span>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 560, zIndex: 1 }}>
          <div style={{ marginBottom: 40 }} className="animate-fade-in-up">
            <h1 style={{ fontSize: '42px', color: '#fff', fontWeight: 800, lineHeight: 1.2, margin: '0 0 16px 0', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              构建绿色、智能、高效的 <br />
              <span style={{ background: 'linear-gradient(120deg, #10B981 0%, #3B82F6 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                企业能碳数字基座
              </span>
            </h1>
            <p style={{ fontSize: '16px', color: '#94A3B8', margin: 0, lineHeight: 1.6 }}>
              聚焦全要素能耗监测与温室气体核算，通过数字化和智能化技术帮助企业实现能源节约与碳中和管理闭环。
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div
              className="glass-panel"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '16px',
                padding: '20px 24px',
                transition: 'all 0.3s ease',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <span style={{ fontSize: '24px' }}>📊</span>
                <div>
                  <h4 style={{ color: '#fff', margin: '0 0 4px 0', fontSize: '15px', fontWeight: 600 }}>实时能耗监测与折标煤</h4>
                  <p style={{ color: '#94A3B8', margin: 0, fontSize: '13px' }}>全级次计量点实时采集，系统自动换算标准单位并计算综合能耗。</p>
                </div>
              </div>
            </div>

            <div
              className="glass-panel"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '16px',
                padding: '20px 24px',
                transition: 'all 0.3s ease',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <span style={{ fontSize: '24px' }}>🌿</span>
                <div>
                  <h4 style={{ color: '#fff', margin: '0 0 4px 0', fontSize: '15px', fontWeight: 600 }}>碳排活动数据与因子核算</h4>
                  <p style={{ color: '#94A3B8', margin: 0, fontSize: '13px' }}>集成国家标准电网和热力排放因子库，一键生成组织碳足迹核算报告。</p>
                </div>
              </div>
            </div>

            <div
              className="glass-panel"
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '16px',
                padding: '20px 24px',
                transition: 'all 0.3s ease',
              }}
            >
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                <span style={{ fontSize: '24px' }}>🔔</span>
                <div>
                  <h4 style={{ color: '#fff', margin: '0 0 4px 0', fontSize: '15px', fontWeight: 600 }}>异常数据预警与闭环管理</h4>
                  <p style={{ color: '#94A3B8', margin: 0, fontSize: '13px' }}>多层次突增突降阈值报警，支持实时事件分发及修正归档审计追溯。</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Text style={{ color: '#64748B', marginTop: 'auto', zIndex: 1, fontSize: '13px' }}>
          © {new Date().getFullYear()} 能碳管理平台 v2.0 · 深色生态科技版
        </Text>
      </Col>

      {/* 右侧登录表单区 (40%) */}
      <Col
        xs={24}
        md={10}
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '48px 24px',
          position: 'relative',
        }}
      >
        <div style={{ width: '100%', maxWidth: 360 }} className="animate-fade-in-up">
          <div style={{ marginBottom: 32 }}>
            <h2 style={{ fontSize: '28px', fontWeight: 800, color: '#0F172A', margin: '0 0 8px 0', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              欢迎回来
            </h2>
            <Text type="secondary" style={{ fontSize: '14px' }}>企业能碳数据分析与管理中心入口</Text>
          </div>

          <Form
            name="normal_login"
            layout="vertical"
            initialValues={{ remember: true }}
            onFinish={onFinish}
            size="large"
          >
            <Form.Item
              label={<span style={{ fontWeight: 500, fontSize: '13px' }}>用户名 / 手机号</span>}
              name="username"
              rules={[{ required: true, message: '请输入用户名/手机号' }]}
            >
              <Input
                prefix={<UserOutlined style={{ color: '#94A3B8' }} />}
                placeholder="请输入登录账号"
                style={{ padding: '10px 14px' }}
              />
            </Form.Item>

            <Form.Item
              label={<span style={{ fontWeight: 500, fontSize: '13px' }}>密码</span>}
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#94A3B8' }} />}
                placeholder="请输入账户密码"
                style={{ padding: '10px 14px' }}
              />
            </Form.Item>

            <Form.Item>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox style={{ fontSize: '13px' }}>记住密码</Checkbox>
                </Form.Item>
                <a
                  style={{ color: '#10B981', cursor: 'pointer', fontSize: '13px', fontWeight: 500 }}
                  onClick={() => message.info('请联系系统管理员重置您的密码')}
                >
                  忘记密码？
                </a>
              </div>
            </Form.Item>

            <Form.Item style={{ marginTop: 8 }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                style={{
                  width: '100%',
                  height: '46px',
                  fontSize: '15px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.15)',
                }}
              >
                登 录
              </Button>
            </Form.Item>
          </Form>

          <Divider plain><span style={{ color: '#94A3B8', fontSize: '12px' }}>其他接入方式</span></Divider>

          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <Space size="large">
              <Tooltip title="企业微信 (即将上线)">
                <Button
                  shape="circle"
                  icon={<WechatOutlined style={{ color: '#07C160', fontSize: '18px' }} />}
                  size="large"
                  disabled
                  style={{ border: '1px solid #E2E8F0' }}
                />
              </Tooltip>
              <Tooltip title="钉钉 (即将上线)">
                <Button
                  shape="circle"
                  icon={<DingdingOutlined style={{ color: '#007FFF', fontSize: '18px' }} />}
                  size="large"
                  disabled
                  style={{ border: '1px solid #E2E8F0' }}
                />
              </Tooltip>
            </Space>
          </div>

          <div style={{ textAlign: 'center' }}>
            <Text type="secondary" style={{ fontSize: '12px', color: '#94A3B8' }}>
              如需开通账号或分配组织数据权限，请联系管理员
            </Text>
          </div>
        </div>
      </Col>
    </Row>
  );
};

export default Login;
