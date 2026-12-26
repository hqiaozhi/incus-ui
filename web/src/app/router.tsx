/* eslint-disable react-refresh/only-export-components -- 路由模块只导出 router，懒加载页面无需 Fast Refresh */
import { Spin } from 'antd';
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter } from 'react-router-dom';

import { LoginPage } from '@/pages/LoginPage';

import { AppLayout } from './AppLayout';
import { RequireAdmin, RequireAuth } from './guards';

const OverviewPage = lazy(() =>
  import('@/pages/OverviewPage').then((m) => ({ default: m.OverviewPage })),
);
const InstancesPage = lazy(() =>
  import('@/pages/InstancesPage').then((m) => ({ default: m.InstancesPage })),
);
const InstanceDetailPage = lazy(() =>
  import('@/pages/InstanceDetailPage').then((m) => ({ default: m.InstanceDetailPage })),
);
const ProfilesPage = lazy(() =>
  import('@/pages/ProfilesPage').then((m) => ({ default: m.ProfilesPage })),
);
const ProfileDetailPage = lazy(() =>
  import('@/pages/ProfileDetailPage').then((m) => ({ default: m.ProfileDetailPage })),
);
const ProjectsPage = lazy(() =>
  import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const ProjectDetailPage = lazy(() =>
  import('@/pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })),
);
const NetworksPage = lazy(() =>
  import('@/pages/NetworksPage').then((m) => ({ default: m.NetworksPage })),
);
const StoragePoolsPage = lazy(() =>
  import('@/pages/StoragePoolsPage').then((m) => ({ default: m.StoragePoolsPage })),
);
const StoragePoolDetailPage = lazy(() =>
  import('@/pages/StoragePoolDetailPage').then((m) => ({ default: m.StoragePoolDetailPage })),
);
const ImagesPage = lazy(() =>
  import('@/pages/ImagesPage').then((m) => ({ default: m.ImagesPage })),
);
const WarningsPage = lazy(() =>
  import('@/pages/WarningsPage').then((m) => ({ default: m.WarningsPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const UsersPage = lazy(() => import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })));
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

function renderLazy(Component: LazyExoticComponent<ComponentType>) {
  return (
    <Suspense
      fallback={
        <div className="query-state">
          <Spin />
        </div>
      }
    >
      <Component />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: renderLazy(OverviewPage) },
          { path: '/instances', element: renderLazy(InstancesPage) },
          { path: '/instances/:name', element: renderLazy(InstanceDetailPage) },
          { path: '/profiles', element: renderLazy(ProfilesPage) },
          { path: '/profiles/:name', element: renderLazy(ProfileDetailPage) },
          { path: '/projects', element: renderLazy(ProjectsPage) },
          { path: '/projects/:name', element: renderLazy(ProjectDetailPage) },
          { path: '/networks', element: renderLazy(NetworksPage) },
          { path: '/storage', element: renderLazy(StoragePoolsPage) },
          { path: '/storage/:pool', element: renderLazy(StoragePoolDetailPage) },
          { path: '/images', element: renderLazy(ImagesPage) },
          { path: '/warnings', element: renderLazy(WarningsPage) },
          { path: '/settings', element: renderLazy(SettingsPage) },
          {
            path: '/users',
            element: <RequireAdmin>{renderLazy(UsersPage)}</RequireAdmin>,
          },
          { path: '*', element: renderLazy(NotFoundPage) },
        ],
      },
    ],
  },
]);
