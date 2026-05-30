import React, { useMemo, useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Space, Badge } from 'antd';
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
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import { getCurrentUser, getVisibleMenuKeys } from '../utils/permission';
import type { MenuProps } from 'antd';
import { useQuery } from '@tanstack/react-query';
import request from '../utils/request';

const { Header, Sider, Content } = Layout;

type MenuItem = Required<MenuProps>['items'][number];

const allMenuItems: MenuItem[] = [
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
      { key: '/system/equipment', label: '设备台账' },
      { key: '/system/audit', label: '操作审计日志' },
      { key: '/system/instrument', label: '仪表采集管理' },
      { key: '/system/info', label: '企业基础信息' },
    ],
  },
];

const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const user = getCurrentUser();
  const visibleKeys = useMemo(() => getVisibleMenuKeys(), []);

  // 动态获取企业数据以展示企业名称/简称
  const { data: company } = useQuery<{ name: string; shortName?: string }>({
    queryKey: ['company'],
    queryFn: async () => (await request.get('/companies')) as any,
  });

  // 动态获取未处理预警数量，增加定时轮询以同步实时告警
  const { data: openAlerts } = useQuery<any[]>({
    queryKey: ['alerts', 'unread'],
    queryFn: async () => (await request.get('/alert-records', { params: { status: 'OPEN' } })) as any,
    refetchInterval: 30000, // 30秒轮询一次
  });

  // Filter menu items by role visibility
  const filterMenu = (items: any[]): any[] => {
    return items
      .map((item) => {
        if (item.children) {
          const filteredChildren = item.children.filter((child: any) => visibleKeys.includes(child.key));
          if (filteredChildren.length === 0) return null;
          return { ...item, children: filteredChildren };
        }
        if (visibleKeys.includes(item.key)) return item;
        return null;
      })
      .filter(Boolean);
  };

  const menuItems = useMemo(() => filterMenu(allMenuItems), [visibleKeys]);

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
    // Close mobile sider after navigation
    if (mobileCollapsed) setMobileCollapsed(false);
  };

  const handleUserMenuClick = ({ key }: { key: string }) => {
    if (key === 'logout') {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/login');
    }
  };

  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: '退出登录',
      },
    ],
    onClick: handleUserMenuClick,
  };

  const isMobileSider = mobileCollapsed;

  return (
    <Layout style={{ minHeight: '100vh', background: '#F8FAFC' }}>
      <Sider
        width={240}
        theme="dark"
        collapsible
        collapsed={collapsed}
        onCollapse={(value) => setCollapsed(value)}
        breakpoint="lg"
        collapsedWidth={0}
        onBreakpoint={(broken) => {
          setMobileCollapsed(broken);
          if (broken) setCollapsed(true);
        }}
        trigger={isMobileSider ? null : undefined}
        style={isMobileSider ? { position: 'fixed', zIndex: 1001, height: '100vh', left: 0, top: 0 } : { borderRight: '1px solid rgba(255, 255, 255, 0.05)' }}
      >
        <div style={{ padding: '24px 16px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', marginBottom: '16px' }}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
          }}>
            <ThunderboltOutlined style={{ color: '#fff', fontSize: '20px' }} />
          </div>
          {!collapsed && (
            <div style={{ color: '#fff', overflow: 'hidden' }}>
              <div style={{ fontSize: '15px', fontWeight: 800, letterSpacing: '0.5px', fontFamily: "'Plus Jakarta Sans', sans-serif" }}>能碳管理中心</div>
              <div 
                style={{ fontSize: '11px', color: '#64748B', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', width: '150px' }}
                title={company?.name}
              >
                {company?.shortName || company?.name || '示例集团'}
              </div>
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
      <Layout style={{ background: '#F8FAFC' }}>
        <Header style={{
          padding: '0 24px',
          background: 'rgba(255, 255, 255, 0.75)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(226, 232, 240, 0.8)',
          height: '64px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {isMobileSider && (
              <span
                onClick={() => setCollapsed(!collapsed)}
                style={{ fontSize: 18, cursor: 'pointer', marginRight: 16, display: 'flex', alignItems: 'center', color: '#64748B' }}
              >
                {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              </span>
            )}
          </div>
          <Space size="middle">
            <div 
              onClick={() => navigate('/alert/list')}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: '#F1F5F9',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              className="glass-panel-hover"
            >
              <Badge count={openAlerts?.length || 0} size="small" offset={[2, -2]}>
                <BellOutlined style={{ fontSize: '16px', color: '#64748B' }} />
              </Badge>
            </div>
            <Dropdown menu={userMenu} placement="bottomRight">
              <Space style={{
                cursor: 'pointer',
                padding: '4px 12px',
                borderRadius: '20px',
                background: '#F1F5F9',
                transition: 'all 0.2s',
                lineHeight: 'normal',
              }} className="glass-panel-hover">
                <Avatar style={{ background: 'linear-gradient(135deg, #10B981 0%, #3B82F6 100%)' }} icon={<UserOutlined />} size="small" />
                <span className="user-name" style={{ fontSize: '13px', fontWeight: 500, color: '#334155' }}>
                  {user?.realName || user?.username || '用户'} <span style={{ color: '#94A3B8', fontSize: '11px', margin: '0 2px' }}>/</span> <span style={{ color: '#10B981', fontWeight: 600, fontSize: '11px' }}>{user?.roles?.join(', ') || '未知'}</span>
                </span>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: '24px', background: 'transparent', minHeight: 'auto' }}>
          <Outlet />
        </Content>
      </Layout>
      {/* Mobile overlay when sider is open */}
      {isMobileSider && !collapsed && (
        <div
          onClick={() => setCollapsed(true)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.3)',
            backdropFilter: 'blur(4px)',
            zIndex: 1000,
            transition: 'all 0.3s',
          }}
        />
      )}
    </Layout>
  );
};

export default AppLayout;
