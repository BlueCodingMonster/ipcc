import React, { useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Space, theme } from 'antd';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  DashboardOutlined,
  ThunderboltOutlined,
  EnvironmentOutlined,
  BellOutlined,
  BarChartOutlined,
  SettingOutlined,
  UserOutlined,
  LogoutOutlined,
} from '@ant-design/icons';

const { Header, Sider, Content } = Layout;

const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '综合看板',
    },
    {
      key: '/energy',
      icon: <ThunderboltOutlined />,
      label: '能耗管理',
      children: [
        { key: '/energy/entry', label: '能耗数据录入' },
        { key: '/energy/analysis', label: '能耗统计分析' },
        { key: '/energy/production', label: '产值数据录入' },
        { key: '/energy/target', label: '节能目标考核' },
      ],
    },
    {
      key: '/carbon',
      icon: <EnvironmentOutlined />,
      label: '碳排管理',
      children: [
        { key: '/carbon/accounting', label: '碳排核算' },
        { key: '/carbon/factor', label: '排放因子管理' },
      ],
    },
    {
      key: '/alert',
      icon: <BellOutlined />,
      label: '预警中心',
      children: [
        { key: '/alert/list', label: '预警消息列表' },
        { key: '/alert/rules', label: '预警规则配置' },
      ],
    },
    {
      key: '/report',
      icon: <BarChartOutlined />,
      label: '报表中心',
    },
    {
      key: '/system',
      icon: <SettingOutlined />,
      label: '系统管理',
      children: [
        { key: '/system/org', label: '组织架构' },
        { key: '/system/energy-config', label: '能源配置' },
        { key: '/system/permission', label: '用户权限管理' },
        { key: '/system/info', label: '企业基础信息' },
      ],
    },
  ];

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: '退出登录',
        onClick: () => navigate('/login'),
      },
    ],
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        width={240}
        theme="dark"
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
      >
        <div style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ThunderboltOutlined style={{ color: '#fff', fontSize: '24px', marginRight: '8px' }} />
          {!collapsed && (
            <div style={{ color: '#fff' }}>
              <div style={{ fontSize: '16px', fontWeight: 'bold' }}>能碳管理中心</div>
              <div style={{ fontSize: '12px', color: '#94A3B8' }}>XX集团股份有限公司</div>
            </div>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          defaultOpenKeys={['/energy', '/carbon', '/alert', '/system']}
          items={menuItems}
          onClick={handleMenuClick}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: '0 24px', background: '#fff', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderBottom: '1px solid #f0f0f0' }}>
          <Space size="large">
            <BellOutlined style={{ fontSize: '18px', cursor: 'pointer' }} />
            <Dropdown menu={userMenu} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar icon={<UserOutlined />} />
                张明 / 系统管理员
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: '24px', background: '#F5F7FA', borderRadius: '8px' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default AppLayout;
