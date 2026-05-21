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
const EnergyEntry = React.lazy(() => import('../pages/Energy/Entry'));
const EnergyAnalysis = React.lazy(() => import('../pages/Energy/Analysis'));
const EnergyTarget = React.lazy(() => import('../pages/Energy/Target'));
const ProductionValueEntry = React.lazy(() => import('../pages/Energy/Production'));
const AlertList = React.lazy(() => import('../pages/Alert/List'));
const AlertRules = React.lazy(() => import('../pages/Alert/Rules'));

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
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <Dashboard />
          </Suspense>
        ),
      },
      {
        path: 'energy/entry',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <EnergyEntry />
          </Suspense>
        ),
      },
      {
        path: 'system/org',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <Org />
          </Suspense>
        ),
      },
      {
        path: 'system/energy-config',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <EnergyConfig />
          </Suspense>
        ),
      },
      {
        path: 'system/permission',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <Permission />
          </Suspense>
        ),
      },
      {
        path: 'system/info',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <Info />
          </Suspense>
        ),
      },
      {
        path: 'energy/analysis',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <EnergyAnalysis />
          </Suspense>
        ),
      },
      {
        path: 'energy/production',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <ProductionValueEntry />
          </Suspense>
        ),
      },
      {
        path: 'energy/target',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <EnergyTarget />
          </Suspense>
        ),
      },
      {
        path: 'alert/list',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <AlertList />
          </Suspense>
        ),
      },
      {
        path: 'alert/rules',
        element: (
          <Suspense fallback={<div>Loading...</div>}>
            <AlertRules />
          </Suspense>
        ),
      },
    ],
  },
]);

export default router;
