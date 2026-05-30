# Frontend MVP Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the first usable frontend shell for the Enterprise Energy & Carbon Management Center, including project scaffolding, theme, routing, login, protected layout, MVP page placeholders, and responsive behavior.

**Architecture:** Create a standalone `frontend/` React application using Vite. Keep the first milestone focused on the UI shell and navigable MVP pages, with mock data and API boundaries prepared for later backend integration. Pages should follow the approved prototype review in `docs/prototype/原型页面评审与落地建议.md`.

**Tech Stack:** React 18, Vite 5, TypeScript, Ant Design 5, Ant Design Icons, React Router 6, TanStack Query 5, Axios, Zustand, Vitest, Testing Library.

---

## Scope

This plan implements the first frontend milestone only:

1. Frontend project initialization.
2. Shared theme tokens based on `docs/prototype/lumina_energy_management/DESIGN.md`.
3. Login page based on prototype `_17`.
4. Standard backend layout based on `_7`, `_11`, and `_33`.
5. Route map and placeholder pages for the approved MVP page set.
6. Responsive desktop/tablet/mobile behavior.

This plan does not implement full CRUD behavior, real chart data, Excel/PDF generation, or instrument ingestion APIs. Those should be separate plans after the shell is stable.

## File Structure

Create these files under `frontend/`:

| Path | Responsibility |
|------|----------------|
| `frontend/package.json` | Frontend scripts and dependencies |
| `frontend/index.html` | Vite HTML entry |
| `frontend/vite.config.ts` | Vite + Vitest config |
| `frontend/tsconfig.json` | TypeScript config |
| `frontend/src/main.tsx` | React bootstrap |
| `frontend/src/App.tsx` | App providers and router |
| `frontend/src/app/theme.ts` | Ant Design theme tokens |
| `frontend/src/app/queryClient.ts` | TanStack Query client |
| `frontend/src/app/routes.tsx` | Route definitions |
| `frontend/src/app/navigation.tsx` | Side menu metadata |
| `frontend/src/styles/global.css` | Global styles and responsive shell helpers |
| `frontend/src/store/authStore.ts` | Minimal auth state |
| `frontend/src/components/AppLayout.tsx` | Authenticated app shell |
| `frontend/src/components/ProtectedRoute.tsx` | Route guard |
| `frontend/src/components/PageHeader.tsx` | Reusable page heading |
| `frontend/src/pages/LoginPage.tsx` | Login screen |
| `frontend/src/pages/DashboardPage.tsx` | 首页看板 placeholder |
| `frontend/src/pages/company/CompanyInfoPage.tsx` | 企业基础信息 placeholder |
| `frontend/src/pages/org/OrgStructurePage.tsx` | 组织架构 placeholder |
| `frontend/src/pages/energy/EnergyConfigPage.tsx` | 能源配置 placeholder |
| `frontend/src/pages/energy/EnergyEntryPage.tsx` | 能耗数据录入 placeholder |
| `frontend/src/pages/energy/CollectionMonitorPage.tsx` | 采集状态总览 placeholder |
| `frontend/src/pages/energy/CollectionRecordsPage.tsx` | 采集记录查询 placeholder |
| `frontend/src/pages/energy/EnergyAnalysisPage.tsx` | 能耗统计分析 placeholder |
| `frontend/src/pages/alerts/AlertListPage.tsx` | 预警列表 placeholder |
| `frontend/src/pages/alerts/AlertRulesPage.tsx` | 预警规则配置 placeholder |
| `frontend/src/pages/reports/ReportCenterPage.tsx` | 报表中心 placeholder |
| `frontend/src/pages/system/UserPermissionPage.tsx` | 用户与权限 placeholder |
| `frontend/src/pages/carbon/CarbonPlanningPage.tsx` | 二期碳排占位页 |
| `frontend/src/test/setup.ts` | Test setup |
| `frontend/src/**/*.test.tsx` | Focused component tests |

---

### Task 1: Scaffold Frontend Project

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/index.html`
- Create: `frontend/vite.config.ts`
- Create: `frontend/tsconfig.json`
- Create: `frontend/src/test/setup.ts`

- [ ] **Step 1: Create the frontend directory**

Run:

```powershell
New-Item -ItemType Directory -Force -Path frontend,frontend\src,frontend\src\test
```

Expected: directories exist.

- [ ] **Step 2: Create `package.json`**

Create `frontend/package.json`:

```json
{
  "name": "ipcc-frontend",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 127.0.0.1",
    "build": "tsc -b && vite build",
    "preview": "vite preview --host 127.0.0.1",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint \"src/**/*.{ts,tsx}\""
  },
  "dependencies": {
    "@ant-design/icons": "^5.6.1",
    "@tanstack/react-query": "^5.62.7",
    "antd": "^5.22.5",
    "axios": "^1.7.9",
    "echarts": "^5.5.1",
    "echarts-for-react": "^3.0.2",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0",
    "zustand": "^5.0.2"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@testing-library/user-event": "^14.5.2",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "jsdom": "^25.0.1",
    "typescript": "^5.7.2",
    "vite": "^5.4.11",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 3: Create Vite and TypeScript config**

Create `frontend/vite.config.ts`:

```ts
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
});
```

Create `frontend/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["DOM", "DOM.Iterable", "ES2020"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Node",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx"
  },
  "include": ["src"],
  "references": []
}
```

Create `frontend/index.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>企业能碳管理中心</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Create `frontend/src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 4: Install dependencies**

Run:

```powershell
npm.cmd install
```

Expected: `frontend/package-lock.json` is generated and install exits successfully.

- [ ] **Step 5: Commit**

```powershell
git add frontend/package.json frontend/package-lock.json frontend/index.html frontend/vite.config.ts frontend/tsconfig.json frontend/src/test/setup.ts
git commit -m "chore: scaffold frontend app"
```

---

### Task 2: Add App Providers and Theme

**Files:**
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/app/theme.ts`
- Create: `frontend/src/app/queryClient.ts`
- Create: `frontend/src/styles/global.css`
- Test: `frontend/src/App.test.tsx`

- [ ] **Step 1: Write the failing smoke test**

Create `frontend/src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the login page by default', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: '欢迎回来' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```powershell
npm.cmd test -- App.test.tsx
```

Expected: FAIL because `src/App.tsx` does not exist.

- [ ] **Step 3: Implement providers and basic App**

Create `frontend/src/app/theme.ts`:

```ts
import type { ThemeConfig } from 'antd';

export const appTheme: ThemeConfig = {
  token: {
    colorPrimary: '#0057b3',
    colorInfo: '#0f6fde',
    colorSuccess: '#00a870',
    colorWarning: '#d97706',
    colorError: '#ba1a1a',
    colorText: '#191c1e',
    colorTextSecondary: '#414753',
    colorBorder: '#c1c6d6',
    colorBgLayout: '#f7f9fc',
    colorBgContainer: '#ffffff',
    borderRadius: 8,
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  components: {
    Layout: {
      siderBg: '#0A2558',
      headerBg: '#f7f9fc',
      bodyBg: '#f7f9fc',
    },
    Menu: {
      darkItemBg: '#0A2558',
      darkItemSelectedBg: '#0f6fde',
      darkItemColor: '#b1c5ff',
      darkItemHoverBg: '#2f4579',
      itemBorderRadius: 8,
    },
    Card: {
      borderRadiusLG: 16,
    },
  },
};
```

Create `frontend/src/app/queryClient.ts`:

```ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
```

Create `frontend/src/styles/global.css`:

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #f7f9fc;
  color: #191c1e;
}

.page-shell {
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 24px;
}

@media (max-width: 768px) {
  .page-shell {
    padding: 16px;
  }
}
```

Create `frontend/src/App.tsx`:

```tsx
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClientProvider } from '@tanstack/react-query';
import { appTheme } from './app/theme';
import { queryClient } from './app/queryClient';
import LoginPage from './pages/LoginPage';

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={appTheme}>
      <QueryClientProvider client={queryClient}>
        <LoginPage />
      </QueryClientProvider>
    </ConfigProvider>
  );
}
```

Create `frontend/src/main.tsx`:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import 'antd/dist/reset.css';
import './styles/global.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

Create a temporary `frontend/src/pages/LoginPage.tsx` so the smoke test can pass:

```tsx
import { Typography } from 'antd';

export default function LoginPage() {
  return <Typography.Title level={2}>欢迎回来</Typography.Title>;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:

```powershell
npm.cmd test -- App.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src
git commit -m "feat: add frontend app providers"
```

---

### Task 3: Build Login Page and Auth Store

**Files:**
- Modify: `frontend/src/pages/LoginPage.tsx`
- Create: `frontend/src/store/authStore.ts`
- Test: `frontend/src/pages/LoginPage.test.tsx`

- [ ] **Step 1: Write failing login test**

Create `frontend/src/pages/LoginPage.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import LoginPage from './LoginPage';
import { useAuthStore } from '../store/authStore';

describe('LoginPage', () => {
  it('logs in with username and password', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('用户名'), 'admin');
    await user.type(screen.getByLabelText('密码'), 'Admin@2026!');
    await user.click(screen.getByRole('button', { name: '登录' }));

    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.realName).toBe('系统管理员');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```powershell
npm.cmd test -- LoginPage.test.tsx
```

Expected: FAIL because `authStore` does not exist.

- [ ] **Step 3: Implement auth store**

Create `frontend/src/store/authStore.ts`:

```ts
import { create } from 'zustand';

export type AuthUser = {
  username: string;
  realName: string;
};

type AuthState = {
  isAuthenticated: boolean;
  user: AuthUser | null;
  login: (username: string, password: string) => boolean;
  logout: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  user: null,
  login: (username, password) => {
    if (username.trim() === '' || password.trim() === '') {
      return false;
    }

    set({
      isAuthenticated: true,
      user: {
        username,
        realName: username === 'admin' ? '系统管理员' : username,
      },
    });
    return true;
  },
  logout: () => set({ isAuthenticated: false, user: null }),
}));
```

- [ ] **Step 4: Implement login page**

Replace `frontend/src/pages/LoginPage.tsx`:

```tsx
import { LockOutlined, ThunderboltOutlined, UserOutlined } from '@ant-design/icons';
import { Button, Card, Form, Input, Typography, message } from 'antd';
import { useAuthStore } from '../store/authStore';

type LoginForm = {
  username: string;
  password: string;
};

export default function LoginPage() {
  const login = useAuthStore((state) => state.login);

  const handleFinish = (values: LoginForm) => {
    const ok = login(values.username, values.password);
    if (!ok) {
      message.error('请输入用户名和密码');
    }
  };

  return (
    <main className="login-page">
      <section className="login-hero">
        <div className="login-brand">
          <div className="login-logo">
            <ThunderboltOutlined />
          </div>
          <div>
            <Typography.Title level={1}>企业能碳管理中心</Typography.Title>
            <Typography.Text>Enterprise Energy & Carbon</Typography.Text>
          </div>
        </div>
        <div className="login-feature-list">
          <div>实时能耗监测</div>
          <div>仪表采集对接</div>
          <div>智能预警管控</div>
        </div>
      </section>

      <section className="login-panel">
        <Card className="login-card">
          <Typography.Title level={2}>欢迎回来</Typography.Title>
          <Typography.Paragraph type="secondary">
            使用系统账号登录企业能碳管理中心。
          </Typography.Paragraph>
          <Form<LoginForm> layout="vertical" onFinish={handleFinish}>
            <Form.Item label="用户名" name="username" rules={[{ required: true, message: '请输入用户名' }]}>
              <Input prefix={<UserOutlined />} placeholder="admin" />
            </Form.Item>
            <Form.Item label="密码" name="password" rules={[{ required: true, message: '请输入密码' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="Admin@2026!" />
            </Form.Item>
            <Button block type="primary" htmlType="submit">
              登录
            </Button>
          </Form>
        </Card>
      </section>
    </main>
  );
}
```

Append to `frontend/src/styles/global.css`:

```css
.login-page {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(360px, 0.9fr);
  min-height: 100vh;
  background: #f7f9fc;
}

.login-hero {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px;
  color: #ffffff;
  background: #0a2558;
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 16px;
}

.login-brand h1,
.login-brand .ant-typography {
  color: #ffffff;
}

.login-logo {
  display: grid;
  width: 56px;
  height: 56px;
  place-items: center;
  border-radius: 16px;
  background: #0f6fde;
  font-size: 28px;
}

.login-feature-list {
  display: grid;
  gap: 16px;
  max-width: 420px;
  font-size: 20px;
  font-weight: 600;
}

.login-panel {
  display: grid;
  place-items: center;
  padding: 24px;
}

.login-card {
  width: 100%;
  max-width: 420px;
}

@media (max-width: 768px) {
  .login-page {
    grid-template-columns: 1fr;
  }

  .login-hero {
    min-height: 260px;
    padding: 32px 24px;
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run:

```powershell
npm.cmd test -- LoginPage.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add frontend/src/pages/LoginPage.tsx frontend/src/pages/LoginPage.test.tsx frontend/src/store/authStore.ts frontend/src/styles/global.css
git commit -m "feat: add login page"
```

---

### Task 4: Add Routing, Protected Route, and App Layout

**Files:**
- Create: `frontend/src/app/navigation.tsx`
- Create: `frontend/src/app/routes.tsx`
- Create: `frontend/src/components/AppLayout.tsx`
- Create: `frontend/src/components/ProtectedRoute.tsx`
- Create: `frontend/src/components/PageHeader.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/components/AppLayout.test.tsx`

- [ ] **Step 1: Write failing layout test**

Create `frontend/src/components/AppLayout.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import AppLayout from './AppLayout';

describe('AppLayout', () => {
  it('renders unified product name and MVP navigation', () => {
    render(
      <MemoryRouter>
        <AppLayout />
      </MemoryRouter>,
    );

    expect(screen.getByText('能碳管理中心')).toBeInTheDocument();
    expect(screen.getByText('首页看板')).toBeInTheDocument();
    expect(screen.getByText('基础台账')).toBeInTheDocument();
    expect(screen.getByText('能源数据')).toBeInTheDocument();
    expect(screen.getByText('报表分析')).toBeInTheDocument();
    expect(screen.getByText('预警跟踪')).toBeInTheDocument();
    expect(screen.getByText('碳排核算')).toBeInTheDocument();
    expect(screen.getByText('系统管理')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```powershell
npm.cmd test -- AppLayout.test.tsx
```

Expected: FAIL because `AppLayout.tsx` does not exist.

- [ ] **Step 3: Add navigation metadata**

Create `frontend/src/app/navigation.tsx`:

```tsx
import {
  AlertOutlined,
  BarChartOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';

export const menuItems: MenuProps['items'] = [
  { key: '/', icon: <DashboardOutlined />, label: '首页看板' },
  {
    key: '/master-data',
    icon: <DatabaseOutlined />,
    label: '基础台账',
    children: [
      { key: '/company', label: '企业基础信息' },
      { key: '/org', label: '组织架构' },
      { key: '/energy-config', label: '能源配置' },
    ],
  },
  {
    key: '/energy',
    icon: <BarChartOutlined />,
    label: '能源数据',
    children: [
      { key: '/energy-entry', label: '能耗数据录入' },
      { key: '/collection-monitor', label: '采集状态总览' },
      { key: '/collection-records', label: '采集记录查询' },
      { key: '/energy-analysis', label: '能耗统计分析' },
    ],
  },
  { key: '/reports', icon: <FileTextOutlined />, label: '报表分析' },
  {
    key: '/alerts',
    icon: <AlertOutlined />,
    label: '预警跟踪',
    children: [
      { key: '/alerts/list', label: '预警列表' },
      { key: '/alerts/rules', label: '预警规则配置' },
    ],
  },
  { key: '/carbon', icon: <ExperimentOutlined />, label: '碳排核算' },
  { key: '/system/users', icon: <SettingOutlined />, label: '系统管理' },
];
```

- [ ] **Step 4: Add layout components**

Create `frontend/src/components/PageHeader.tsx`:

```tsx
import { Typography } from 'antd';

type PageHeaderProps = {
  title: string;
  description?: string;
};

export default function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <div className="page-header">
      <Typography.Title level={2}>{title}</Typography.Title>
      {description ? <Typography.Paragraph type="secondary">{description}</Typography.Paragraph> : null}
    </div>
  );
}
```

Create `frontend/src/components/AppLayout.tsx`:

```tsx
import { LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Avatar, Button, Layout, Menu, Space, Typography } from 'antd';
import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { menuItems } from '../app/navigation';
import { useAuthStore } from '../store/authStore';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Layout className="app-layout">
      <Sider
        breakpoint="lg"
        collapsed={collapsed}
        collapsedWidth={72}
        width={280}
        className="app-sider"
        onBreakpoint={setCollapsed}
      >
        <div className="app-brand">
          <div className="app-brand-icon">
            <ThunderboltOutlined />
          </div>
          {!collapsed ? (
            <div>
              <Typography.Text className="app-brand-title">能碳管理中心</Typography.Text>
              <Typography.Text className="app-brand-subtitle">Enterprise Energy & Carbon</Typography.Text>
            </div>
          ) : null}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed((value) => !value)}
            aria-label="切换菜单"
          />
          <Space>
            <Avatar>{user?.realName?.slice(0, 1) ?? '管'}</Avatar>
            <Typography.Text>{user?.realName ?? '系统管理员'}</Typography.Text>
            <Button icon={<LogoutOutlined />} onClick={handleLogout}>
              退出
            </Button>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
```

Create `frontend/src/components/ProtectedRoute.tsx`:

```tsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

export default function ProtectedRoute() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}
```

Append to `frontend/src/styles/global.css`:

```css
.app-layout {
  min-height: 100vh;
}

.app-sider {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: auto;
}

.app-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 72px;
  padding: 16px;
  color: #ffffff;
}

.app-brand-icon {
  display: grid;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 12px;
  background: #0f6fde;
}

.app-brand-title,
.app-brand-subtitle {
  display: block;
  color: #ffffff;
}

.app-brand-title {
  font-weight: 700;
  font-size: 18px;
}

.app-brand-subtitle {
  color: #b1c5ff;
  font-size: 12px;
}

.app-header {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 64px;
  padding: 0 24px;
  border-bottom: 1px solid #c1c6d6;
}

.app-content {
  min-width: 0;
}

.page-header {
  margin-bottom: 24px;
}

@media (max-width: 768px) {
  .app-sider {
    position: fixed;
    z-index: 20;
  }

  .app-header {
    padding: 0 16px;
  }
}
```

- [ ] **Step 5: Add route definitions**

Create `frontend/src/app/routes.tsx`:

```tsx
import { createBrowserRouter } from 'react-router-dom';
import AppLayout from '../components/AppLayout';
import ProtectedRoute from '../components/ProtectedRoute';
import LoginPage from '../pages/LoginPage';
import DashboardPage from '../pages/DashboardPage';
import CompanyInfoPage from '../pages/company/CompanyInfoPage';
import OrgStructurePage from '../pages/org/OrgStructurePage';
import EnergyConfigPage from '../pages/energy/EnergyConfigPage';
import EnergyEntryPage from '../pages/energy/EnergyEntryPage';
import CollectionMonitorPage from '../pages/energy/CollectionMonitorPage';
import CollectionRecordsPage from '../pages/energy/CollectionRecordsPage';
import EnergyAnalysisPage from '../pages/energy/EnergyAnalysisPage';
import AlertListPage from '../pages/alerts/AlertListPage';
import AlertRulesPage from '../pages/alerts/AlertRulesPage';
import ReportCenterPage from '../pages/reports/ReportCenterPage';
import UserPermissionPage from '../pages/system/UserPermissionPage';
import CarbonPlanningPage from '../pages/carbon/CarbonPlanningPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <DashboardPage /> },
          { path: '/company', element: <CompanyInfoPage /> },
          { path: '/org', element: <OrgStructurePage /> },
          { path: '/energy-config', element: <EnergyConfigPage /> },
          { path: '/energy-entry', element: <EnergyEntryPage /> },
          { path: '/collection-monitor', element: <CollectionMonitorPage /> },
          { path: '/collection-records', element: <CollectionRecordsPage /> },
          { path: '/energy-analysis', element: <EnergyAnalysisPage /> },
          { path: '/alerts/list', element: <AlertListPage /> },
          { path: '/alerts/rules', element: <AlertRulesPage /> },
          { path: '/reports', element: <ReportCenterPage /> },
          { path: '/system/users', element: <UserPermissionPage /> },
          { path: '/carbon', element: <CarbonPlanningPage /> },
        ],
      },
    ],
  },
]);
```

Replace `frontend/src/App.tsx`:

```tsx
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { appTheme } from './app/theme';
import { queryClient } from './app/queryClient';
import { router } from './app/routes';

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={appTheme}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ConfigProvider>
  );
}
```

- [ ] **Step 6: Run layout test**

Run:

```powershell
npm.cmd test -- AppLayout.test.tsx
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add frontend/src/app frontend/src/components frontend/src/App.tsx frontend/src/styles/global.css
git commit -m "feat: add frontend routing layout"
```

---

### Task 5: Add MVP Placeholder Pages

**Files:**
- Create the page files listed in the File Structure section
- Test: `frontend/src/app/routes.test.tsx`

- [ ] **Step 1: Write failing route coverage test**

Create `frontend/src/app/routes.test.tsx`:

```tsx
import { describe, expect, it } from 'vitest';
import { menuItems } from './navigation';

const collectKeys = (items: NonNullable<typeof menuItems>): string[] =>
  items.flatMap((item) => {
    if (!item || typeof item !== 'object' || !('key' in item)) {
      return [];
    }
    const key = String(item.key);
    const children = 'children' in item && Array.isArray(item.children) ? collectKeys(item.children) : [];
    return [key, ...children];
  });

describe('navigation', () => {
  it('contains the approved first batch MVP routes', () => {
    expect(collectKeys(menuItems)).toEqual(
      expect.arrayContaining([
        '/',
        '/company',
        '/org',
        '/energy-config',
        '/energy-entry',
        '/collection-monitor',
        '/collection-records',
        '/energy-analysis',
        '/alerts/list',
        '/alerts/rules',
        '/reports',
        '/system/users',
        '/carbon',
      ]),
    );
  });
});
```

- [ ] **Step 2: Run test to verify it passes or fails for missing imports**

Run:

```powershell
npm.cmd test -- routes.test.tsx
```

Expected: PASS for navigation metadata. The app build will still fail until page files exist.

- [ ] **Step 3: Add page component helper pattern**

Create each page with the following pattern, changing the title and description exactly as listed below.

Example for `frontend/src/pages/DashboardPage.tsx`:

```tsx
import { Card, Col, Row, Statistic } from 'antd';
import PageHeader from '../components/PageHeader';

export default function DashboardPage() {
  return (
    <div className="page-shell">
      <PageHeader title="首页看板" description="集团级能耗总览、趋势、结构、排名与近期预警。" />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="本月总能耗" value={12840} suffix="tce" />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="本年累计能耗" value={93200} suffix="tce" />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="万元产值能耗" value={0.42} precision={2} suffix="tce/万元" />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="未处理预警" value={12} suffix="条" />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
```

Create `frontend/src/pages/company/CompanyInfoPage.tsx`:

```tsx
import { Card, Descriptions } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function CompanyInfoPage() {
  return (
    <div className="page-shell">
      <PageHeader title="企业基础信息" description="维护企业主体、能源消费基础信息和碳排放管理基础信息。" />
      <Card>
        <Descriptions bordered column={{ xs: 1, md: 2 }}>
          <Descriptions.Item label="企业名称">XX制造集团股份有限公司</Descriptions.Item>
          <Descriptions.Item label="统一社会信用代码">91330102XXXXXXX</Descriptions.Item>
          <Descriptions.Item label="所属行业">制造业 / 通用设备制造</Descriptions.Item>
          <Descriptions.Item label="所属电网">华东电网</Descriptions.Item>
          <Descriptions.Item label="能源管理部门">集团能源环保部</Descriptions.Item>
          <Descriptions.Item label="能源计量点">42 个</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}
```

Create `frontend/src/pages/org/OrgStructurePage.tsx`:

```tsx
import { Card, Col, Row, Tree, Typography } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function OrgStructurePage() {
  return (
    <div className="page-shell">
      <PageHeader title="组织架构" description="维护集团、子公司、工厂、车间层级和组织详情。" />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="组织结构树">
            <Tree
              defaultExpandAll
              treeData={[
                {
                  title: 'XX制造集团',
                  key: 'group',
                  children: [
                    { title: '华东制造公司', key: 'east', children: [{ title: '杭州工厂', key: 'hz' }] },
                  ],
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={16}>
          <Card title="组织详情">
            <Typography.Paragraph>杭州工厂 / 工厂级组织 / 启用</Typography.Paragraph>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
```

Create the remaining placeholder pages:

`frontend/src/pages/energy/EnergyConfigPage.tsx`

```tsx
import { Card, Table } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function EnergyConfigPage() {
  return (
    <div className="page-shell">
      <PageHeader title="能源配置" description="维护能源品类、单位换算和计量点台账。" />
      <Card title="能源品类配置">
        <Table
          rowKey="code"
          pagination={false}
          dataSource={[{ code: 'ELEC', name: '电力', unit: 'kWh' }, { code: 'GAS', name: '天然气', unit: 'm3' }]}
          columns={[
            { title: '编码', dataIndex: 'code' },
            { title: '名称', dataIndex: 'name' },
            { title: '标准单位', dataIndex: 'unit' },
          ]}
        />
      </Card>
    </div>
  );
}
```

`frontend/src/pages/energy/EnergyEntryPage.tsx`

```tsx
import { Button, Card, DatePicker, Form, InputNumber, Select } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function EnergyEntryPage() {
  return (
    <div className="page-shell">
      <PageHeader title="能耗数据录入" description="支持手工录入、批量录入和提交审核。" />
      <Card title="新增能耗记录">
        <Form layout="vertical">
          <Form.Item label="计量点"><Select options={[{ value: 'MP001', label: '总配电室电表' }]} /></Form.Item>
          <Form.Item label="统计日期"><DatePicker style={{ width: '100%' }} /></Form.Item>
          <Form.Item label="原始读数"><InputNumber style={{ width: '100%' }} min={0} /></Form.Item>
          <Button type="primary">提交审核</Button>
        </Form>
      </Card>
    </div>
  );
}
```

`frontend/src/pages/energy/CollectionMonitorPage.tsx`

```tsx
import { Badge, Card, Table } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function CollectionMonitorPage() {
  return (
    <div className="page-shell">
      <PageHeader title="采集状态总览" description="查看计量点在线状态、最近采集时间、来源系统和异常情况。" />
      <Card>
        <Table
          rowKey="code"
          dataSource={[{ code: 'MP001', name: '总配电室电表', status: 'online', lastAt: '2026-05-19 10:00' }]}
          columns={[
            { title: '计量点编码', dataIndex: 'code' },
            { title: '计量点名称', dataIndex: 'name' },
            { title: '状态', dataIndex: 'status', render: () => <Badge status="success" text="在线" /> },
            { title: '最近采集时间', dataIndex: 'lastAt' },
          ]}
        />
      </Card>
    </div>
  );
}
```

`frontend/src/pages/energy/CollectionRecordsPage.tsx`

```tsx
import { Card, DatePicker, Form, Select, Table } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function CollectionRecordsPage() {
  return (
    <div className="page-shell">
      <PageHeader title="采集记录查询" description="按计量点、时间范围和接收状态查询原始采集数据。" />
      <Card>
        <Form layout="inline" style={{ marginBottom: 16 }}>
          <Form.Item label="计量点"><Select style={{ width: 180 }} options={[{ value: 'MP001', label: '总配电室电表' }]} /></Form.Item>
          <Form.Item label="时间范围"><DatePicker.RangePicker /></Form.Item>
        </Form>
        <Table
          rowKey="id"
          dataSource={[{ id: '1', period: '2026-05-19 10:00', value: 1280, status: '接收成功' }]}
          columns={[
            { title: '采集时间', dataIndex: 'period' },
            { title: '原始值', dataIndex: 'value' },
            { title: '接收状态', dataIndex: 'status' },
          ]}
        />
      </Card>
    </div>
  );
}
```

`frontend/src/pages/energy/EnergyAnalysisPage.tsx`

```tsx
import { Card, Col, Row } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function EnergyAnalysisPage() {
  return (
    <div className="page-shell">
      <PageHeader title="能耗统计分析" description="展示品类趋势、结构占比、组织对比和汇总表。" />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}><Card title="各品类月度能耗趋势">图表区域</Card></Col>
        <Col xs={24} lg={12}><Card title="本期能源品类占比">图表区域</Card></Col>
        <Col span={24}><Card title="各组织能耗汇总表">表格区域</Card></Col>
      </Row>
    </div>
  );
}
```

`frontend/src/pages/alerts/AlertListPage.tsx`

```tsx
import { Button, Card, Table, Tag } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function AlertListPage() {
  return (
    <div className="page-shell">
      <PageHeader title="预警列表" description="查看、筛选、处理和关闭能耗异常预警。" />
      <Card>
        <Table
          rowKey="id"
          dataSource={[{ id: 'A001', title: '用电量突增预警', level: '严重', org: '杭州工厂' }]}
          columns={[
            { title: '预警编号', dataIndex: 'id' },
            { title: '预警标题', dataIndex: 'title' },
            { title: '级别', dataIndex: 'level', render: (value) => <Tag color="red">{value}</Tag> },
            { title: '组织', dataIndex: 'org' },
            { title: '操作', render: () => <Button type="link">处理</Button> },
          ]}
        />
      </Card>
    </div>
  );
}
```

`frontend/src/pages/alerts/AlertRulesPage.tsx`

```tsx
import { Button, Card, Table } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function AlertRulesPage() {
  return (
    <div className="page-shell">
      <PageHeader title="预警规则配置" description="按组织、能源品类和阈值配置异常检测规则。" />
      <Card extra={<Button type="primary">新建规则</Button>}>
        <Table
          rowKey="id"
          dataSource={[{ id: 'R001', name: '电力突增规则', target: '杭州工厂', enabled: '启用' }]}
          columns={[
            { title: '规则编号', dataIndex: 'id' },
            { title: '规则名称', dataIndex: 'name' },
            { title: '监测对象', dataIndex: 'target' },
            { title: '状态', dataIndex: 'enabled' },
          ]}
        />
      </Card>
    </div>
  );
}
```

`frontend/src/pages/reports/ReportCenterPage.tsx`

```tsx
import { Button, Card, Col, Row, Tag } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function ReportCenterPage() {
  return (
    <div className="page-shell">
      <PageHeader title="报表分析" description="生成月度、年度和明细报表，首期支持 Excel/PDF 本地导出。" />
      <Row gutter={[16, 16]}>
        {['月度能耗汇总报表', '年度能耗趋势分析', '计量点能耗明细报表'].map((name) => (
          <Col xs={24} md={8} key={name}>
            <Card title={name}>
              <Tag color="green">Excel</Tag>
              <Tag color="red">PDF</Tag>
              <Button style={{ marginTop: 16 }} block type="primary">生成报表</Button>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}
```

`frontend/src/pages/system/UserPermissionPage.tsx`

```tsx
import { Card, Col, Row, Table, Tag } from 'antd';
import PageHeader from '../../components/PageHeader';

export default function UserPermissionPage() {
  return (
    <div className="page-shell">
      <PageHeader title="用户与权限" description="维护用户、角色和组织数据范围。" />
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="用户列表">
            <Table
              rowKey="username"
              dataSource={[{ username: 'admin', realName: '系统管理员', role: 'ADMIN' }]}
              columns={[
                { title: '账号', dataIndex: 'username' },
                { title: '姓名', dataIndex: 'realName' },
                { title: '角色', dataIndex: 'role', render: (value) => <Tag color="blue">{value}</Tag> },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="权限范围">集团本部及下级组织</Card>
        </Col>
      </Row>
    </div>
  );
}
```

`frontend/src/pages/carbon/CarbonPlanningPage.tsx`

```tsx
import { Card, Result } from 'antd';

export default function CarbonPlanningPage() {
  return (
    <div className="page-shell">
      <Card>
        <Result
          status="info"
          title="碳排核算为二期能力"
          subTitle="首期保留入口和基础信息占位，复杂活动数据、排放因子和核算结果将在二期实现。"
        />
      </Card>
    </div>
  );
}
```

- [ ] **Step 4: Run build**

Run:

```powershell
npm.cmd run build
```

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src
git commit -m "feat: add frontend mvp pages"
```

---

### Task 6: Verify Responsive Shell

**Files:**
- Modify: `frontend/src/styles/global.css`
- Test manually with browser at desktop, tablet, and mobile widths

- [ ] **Step 1: Add responsive safeguards**

Append to `frontend/src/styles/global.css`:

```css
.ant-card,
.ant-table-wrapper,
.ant-form {
  min-width: 0;
}

.ant-table-wrapper {
  overflow-x: auto;
}

@media (max-width: 390px) {
  .login-brand {
    align-items: flex-start;
  }

  .login-feature-list {
    font-size: 16px;
  }

  .page-header h2 {
    font-size: 22px;
  }

  .ant-space {
    row-gap: 8px;
  }
}
```

- [ ] **Step 2: Run local dev server**

Run:

```powershell
npm.cmd run dev
```

Expected: Vite prints a local URL, usually `http://127.0.0.1:5173/`.

- [ ] **Step 3: Browser verification**

Open the Vite URL in the in-app browser and verify:

1. Desktop `1440px`: sidebar, header, content cards fit without overlap.
2. Tablet `768px`: content stacks cleanly, sidebar can collapse.
3. Mobile `390px`: login page stacks vertically; authenticated pages remain readable with horizontal table scrolling where needed.

- [ ] **Step 4: Production build**

Run:

```powershell
npm.cmd run build
```

Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add frontend/src/styles/global.css
git commit -m "feat: improve frontend responsive shell"
```

---

## Self-Review

Spec coverage:

1. Approved prototype pages are represented in routing and placeholders.
2. Instrument collection pages missing from Stitch are added as first-class MVP pages.
3. Mobile support is handled through responsive layout and verification steps.
4. Carbon pages are explicitly scoped as second-phase placeholders.

Implementation risks:

1. Dependency install requires network access.
2. Browser verification may require using the Codex Browser plugin against the Vite localhost URL.
3. Backend integration is intentionally deferred; auth uses local mock state in this milestone.

Completion criteria:

1. `npm.cmd test` passes in `frontend/`.
2. `npm.cmd run build` passes in `frontend/`.
3. Vite dev server opens and key pages are navigable.
4. Login, layout, menu, MVP pages, collection pages, report page, and carbon placeholder render without visible overlap at 1440px, 768px, and 390px widths.

