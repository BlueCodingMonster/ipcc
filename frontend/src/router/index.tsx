import React, { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';

// 懒加载页面
const Login = React.lazy(() => import('../pages/Login'));
const Dashboard = React.lazy(() => import('../pages/Dashboard'));
const Org = React.lazy(() => import('../pages/System/Org'));
const EnergyConfig = React.lazy(() => import('../pages/System/EnergyConfig'));
const Permission = React.lazy(() => import('../pages/System/Permission'));
const Info = React.lazy(() => import('../pages/System/Info'));
const Equipment = React.lazy(() => import('../pages/System/Equipment'));
const Audit = React.lazy(() => import('../pages/System/Audit'));
const Instrument = React.lazy(() => import('../pages/System/Instrument'));
const EnergyEntry = React.lazy(() => import('../pages/Energy/Entry'));
const EnergyAnalysis = React.lazy(() => import('../pages/Energy/Analysis'));
const EnergyTarget = React.lazy(() => import('../pages/Energy/Target'));
const ProductionValueEntry = React.lazy(() => import('../pages/Energy/Production'));
const AlertList = React.lazy(() => import('../pages/Alert/List'));
const AlertRules = React.lazy(() => import('../pages/Alert/Rules'));
const Report = React.lazy(() => import('../pages/Report'));
const CarbonAccounting = React.lazy(() => import('../pages/Carbon/Accounting'));
const CarbonFactor = React.lazy(() => import('../pages/Carbon/Factor'));

// 路由守卫：校验是否已登录
const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <Suspense fallback={<div>Loading...</div>}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        path: 'dashboard',
        element: <Suspense fallback={<div>Loading...</div>}><Dashboard /></Suspense>,
      },
      {
        path: 'energy/entry',
        element: <Suspense fallback={<div>Loading...</div>}><EnergyEntry /></Suspense>,
      },
      {
        path: 'energy/analysis',
        element: <Suspense fallback={<div>Loading...</div>}><EnergyAnalysis /></Suspense>,
      },
      {
        path: 'energy/production',
        element: <Suspense fallback={<div>Loading...</div>}><ProductionValueEntry /></Suspense>,
      },
      {
        path: 'energy/target',
        element: <Suspense fallback={<div>Loading...</div>}><EnergyTarget /></Suspense>,
      },
      {
        path: 'alert/list',
        element: <Suspense fallback={<div>Loading...</div>}><AlertList /></Suspense>,
      },
      {
        path: 'alert/rules',
        element: <Suspense fallback={<div>Loading...</div>}><AlertRules /></Suspense>,
      },
      {
        path: 'report',
        element: <Suspense fallback={<div>Loading...</div>}><Report /></Suspense>,
      },
      {
        path: 'carbon/accounting',
        element: <Suspense fallback={<div>Loading...</div>}><CarbonAccounting /></Suspense>,
      },
      {
        path: 'carbon/factor',
        element: <Suspense fallback={<div>Loading...</div>}><CarbonFactor /></Suspense>,
      },
      {
        path: 'system/org',
        element: <Suspense fallback={<div>Loading...</div>}><Org /></Suspense>,
      },
      {
        path: 'system/energy-config',
        element: <Suspense fallback={<div>Loading...</div>}><EnergyConfig /></Suspense>,
      },
      {
        path: 'system/permission',
        element: <Suspense fallback={<div>Loading...</div>}><Permission /></Suspense>,
      },
      {
        path: 'system/info',
        element: <Suspense fallback={<div>Loading...</div>}><Info /></Suspense>,
      },
      {
        path: 'system/equipment',
        element: <Suspense fallback={<div>Loading...</div>}><Equipment /></Suspense>,
      },
      {
        path: 'system/audit',
        element: <Suspense fallback={<div>Loading...</div>}><Audit /></Suspense>,
      },
      {
        path: 'system/instrument',
        element: <Suspense fallback={<div>Loading...</div>}><Instrument /></Suspense>,
      },
    ],
  },
]);

export default router;
