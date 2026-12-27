/* eslint-disable react-refresh/only-export-components -- 路由模块只导出 router，懒加载页面无需 Fast Refresh */
import { Spin } from 'antd';
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';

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
const InstanceFormPage = lazy(() =>
  import('@/pages/InstanceFormPage').then((m) => ({ default: m.InstanceFormPage })),
);
const ProfilesPage = lazy(() =>
  import('@/pages/ProfilesPage').then((m) => ({ default: m.ProfilesPage })),
);
const ProfileDetailPage = lazy(() =>
  import('@/pages/ProfileDetailPage').then((m) => ({ default: m.ProfileDetailPage })),
);
const ProfileFormPage = lazy(() =>
  import('@/pages/ProfileFormPage').then((m) => ({ default: m.ProfileFormPage })),
);
const ProjectsPage = lazy(() =>
  import('@/pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })),
);
const ProjectDetailPage = lazy(() =>
  import('@/pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })),
);
const ProjectFormPage = lazy(() =>
  import('@/pages/ProjectFormPage').then((m) => ({ default: m.ProjectFormPage })),
);
const NetworksPage = lazy(() =>
  import('@/pages/NetworksPage').then((m) => ({ default: m.NetworksPage })),
);
const NetworkAclsPage = lazy(() =>
  import('@/pages/NetworkAclsPage').then((m) => ({ default: m.NetworkAclsPage })),
);
const NetworkIpamPage = lazy(() =>
  import('@/pages/NetworkIpamPage').then((m) => ({ default: m.NetworkIpamPage })),
);
const NetworkDetailPage = lazy(() =>
  import('@/pages/NetworkDetailPage').then((m) => ({ default: m.NetworkDetailPage })),
);
const NetworkZonesPage = lazy(() =>
  import('@/pages/NetworkZonesPage').then((m) => ({ default: m.NetworkZonesPage })),
);
const NetworkIntegrationsPage = lazy(() =>
  import('@/pages/NetworkIntegrationsPage').then((m) => ({
    default: m.NetworkIntegrationsPage,
  })),
);
const StoragePoolsPage = lazy(() =>
  import('@/pages/StoragePoolsPage').then((m) => ({ default: m.StoragePoolsPage })),
);
const StoragePoolDetailPage = lazy(() =>
  import('@/pages/StoragePoolDetailPage').then((m) => ({ default: m.StoragePoolDetailPage })),
);
const StorageVolumesPage = lazy(() =>
  import('@/pages/StorageVolumesPage').then((m) => ({ default: m.StorageVolumesPage })),
);
const StorageBucketsPage = lazy(() =>
  import('@/pages/StorageBucketsPage').then((m) => ({ default: m.StorageBucketsPage })),
);
const ImagesPage = lazy(() =>
  import('@/pages/ImagesPage').then((m) => ({ default: m.ImagesPage })),
);
const ClusterMembersPage = lazy(() =>
  import('@/pages/ClusterMembersPage').then((m) => ({ default: m.ClusterMembersPage })),
);
const ClusterGroupsPage = lazy(() =>
  import('@/pages/ClusterGroupsPage').then((m) => ({ default: m.ClusterGroupsPage })),
);
const OperationsPage = lazy(() =>
  import('@/pages/OperationsPage').then((m) => ({ default: m.OperationsPage })),
);
const WarningsPage = lazy(() =>
  import('@/pages/WarningsPage').then((m) => ({ default: m.WarningsPage })),
);
const SettingsIndexPage = lazy(() =>
  import('@/pages/SettingsIndexPage').then((m) => ({ default: m.SettingsIndexPage })),
);
const BackendSettingsPage = lazy(() =>
  import('@/pages/BackendSettingsPage').then((m) => ({ default: m.BackendSettingsPage })),
);
const ImageSettingsPage = lazy(() =>
  import('@/pages/ImageSettingsPage').then((m) => ({ default: m.ImageSettingsPage })),
);
const SystemInfoPage = lazy(() =>
  import('@/pages/SystemInfoPage').then((m) => ({ default: m.SystemInfoPage })),
);
const UsersPage = lazy(() => import('@/pages/UsersPage').then((m) => ({ default: m.UsersPage })));
const AuditLogsPage = lazy(() =>
  import('@/pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
);
const CertificatesPage = lazy(() =>
  import('@/pages/CertificatesPage').then((m) => ({ default: m.CertificatesPage })),
);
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
          { path: '/instances/create', element: renderLazy(InstanceFormPage) },
          { path: '/instances/:name/edit', element: renderLazy(InstanceFormPage) },
          { path: '/instances/:name', element: renderLazy(InstanceDetailPage) },
          { path: '/profiles', element: renderLazy(ProfilesPage) },
          { path: '/profiles/create', element: renderLazy(ProfileFormPage) },
          { path: '/profiles/:name/edit', element: renderLazy(ProfileFormPage) },
          { path: '/profiles/:name', element: renderLazy(ProfileDetailPage) },
          { path: '/projects', element: renderLazy(ProjectsPage) },
          { path: '/projects/create', element: renderLazy(ProjectFormPage) },
          { path: '/projects/:name/edit', element: renderLazy(ProjectFormPage) },
          { path: '/projects/:name', element: renderLazy(ProjectDetailPage) },
          { path: '/networks', element: renderLazy(NetworksPage) },
          { path: '/networks/acls', element: renderLazy(NetworkAclsPage) },
          { path: '/networks/ipam', element: renderLazy(NetworkIpamPage) },
          { path: '/networks/zones', element: renderLazy(NetworkZonesPage) },
          { path: '/networks/integrations', element: renderLazy(NetworkIntegrationsPage) },
          { path: '/networks/:name', element: renderLazy(NetworkDetailPage) },
          { path: '/storage', element: <Navigate to="/storage/pools" replace /> },
          { path: '/storage/pools', element: renderLazy(StoragePoolsPage) },
          { path: '/storage/volumes', element: renderLazy(StorageVolumesPage) },
          { path: '/storage/buckets', element: renderLazy(StorageBucketsPage) },
          { path: '/storage/:pool', element: renderLazy(StoragePoolDetailPage) },
          { path: '/images', element: <Navigate to="/images/local" replace /> },
          { path: '/images/local', element: renderLazy(ImagesPage) },
          { path: '/images/remote', element: renderLazy(ImagesPage) },
          { path: '/images/iso', element: renderLazy(ImagesPage) },
          { path: '/cluster', element: <Navigate to="/cluster/members" replace /> },
          { path: '/cluster/members', element: renderLazy(ClusterMembersPage) },
          { path: '/cluster/groups', element: renderLazy(ClusterGroupsPage) },
          { path: '/operations', element: renderLazy(OperationsPage) },
          { path: '/warnings', element: renderLazy(WarningsPage) },
          { path: '/settings', element: renderLazy(SettingsIndexPage) },
          {
            path: '/settings/backend',
            element: <RequireAdmin>{renderLazy(BackendSettingsPage)}</RequireAdmin>,
          },
          {
            path: '/settings/images',
            element: <RequireAdmin>{renderLazy(ImageSettingsPage)}</RequireAdmin>,
          },
          { path: '/settings/system', element: renderLazy(SystemInfoPage) },
          {
            path: '/settings/certs',
            element: <RequireAdmin>{renderLazy(CertificatesPage)}</RequireAdmin>,
          },
          {
            path: '/settings/users',
            element: <RequireAdmin>{renderLazy(UsersPage)}</RequireAdmin>,
          },
          {
            path: '/settings/audit',
            element: <RequireAdmin>{renderLazy(AuditLogsPage)}</RequireAdmin>,
          },
          { path: '/users', element: <Navigate to="/settings/users" replace /> },
          { path: '*', element: renderLazy(NotFoundPage) },
        ],
      },
    ],
  },
]);
