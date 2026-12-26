import { Drawer, Grid, Layout } from 'antd';
import { useState } from 'react';
import { Outlet } from 'react-router-dom';

import { SidebarContent } from '@/components/layout/SidebarContent';
import { TopBar } from '@/components/layout/TopBar';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

const { Content, Sider } = Layout;

export function AppLayout() {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [navOpen, setNavOpen] = useState(false);

  return (
    <Layout className="app-shell">
      {!isMobile ? (
        <Sider
          width={248}
          className="app-sider"
          style={{
            background: 'var(--surface-glass)',
            backdropFilter: 'blur(24px) saturate(180%)',
            borderRight: '1px solid var(--hairline)',
          }}
        >
          <SidebarContent />
        </Sider>
      ) : null}
      <Layout className="app-main">
        <TopBar onOpenNav={isMobile ? () => setNavOpen(true) : undefined} />
        <Content className="app-content">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </Content>
      </Layout>
      <Drawer
        placement="left"
        open={navOpen}
        onClose={() => setNavOpen(false)}
        width={268}
        closable={false}
        styles={{ body: { padding: 0 } }}
      >
        <SidebarContent onNavigate={() => setNavOpen(false)} />
      </Drawer>
    </Layout>
  );
}
