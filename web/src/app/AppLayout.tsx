import { Drawer, Grid, Layout } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation } from 'react-router-dom';

import { SidebarContent } from '@/components/layout/SidebarContent';
import { TopBar } from '@/components/layout/TopBar';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PageHeaderSlotContext } from '@/components/ui/pageHeaderSlot';

const SIDER_WIDTH_KEY = 'incus-ui:sider-width';
const SIDER_COLLAPSED_KEY = 'incus-ui:sider-collapsed';
const SIDER_DEFAULT_WIDTH = 248;
const SIDER_MIN_WIDTH = 200;
const SIDER_MAX_WIDTH = 380;
const SIDER_COLLAPSED_WIDTH = 64;
const SIDER_KEYBOARD_STEP = 12;

function clampWidth(value: number): number {
  return Math.min(SIDER_MAX_WIDTH, Math.max(SIDER_MIN_WIDTH, value));
}

function readStoredWidth(): number {
  try {
    const parsed = Number(window.localStorage.getItem(SIDER_WIDTH_KEY));
    return Number.isFinite(parsed) && parsed > 0 ? clampWidth(parsed) : SIDER_DEFAULT_WIDTH;
  } catch {
    return SIDER_DEFAULT_WIDTH;
  }
}

function readStoredCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDER_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

interface DragState {
  pointerId: number;
  startX: number;
  startWidth: number;
}

export function AppLayout() {
  const { t } = useTranslation();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.lg;
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readStoredCollapsed);
  const [siderWidth, setSiderWidth] = useState(readStoredWidth);
  const [resizing, setResizing] = useState(false);
  const [headerSlot, setHeaderSlot] = useState<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [pathname]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDER_WIDTH_KEY, String(siderWidth));
    } catch {
      // 本地存储不可用时忽略持久化
    }
  }, [siderWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDER_COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // 本地存储不可用时忽略持久化
    }
  }, [collapsed]);

  const toggleCollapsed = useCallback(() => setCollapsed((value) => !value), []);

  const handleResizeStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || collapsed) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: siderWidth,
    };
    setResizing(true);
  };

  const handleResizeMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    setSiderWidth(clampWidth(drag.startWidth + (event.clientX - drag.startX)));
  };

  const stopResize = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    setResizing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleResizeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? SIDER_KEYBOARD_STEP : -SIDER_KEYBOARD_STEP;
    setSiderWidth((value) => clampWidth(value + delta));
  };

  const siderWidthVar = isMobile ? 0 : collapsed ? SIDER_COLLAPSED_WIDTH : siderWidth;

  return (
    <Layout
      hasSider
      className={`app-shell${resizing ? ' app-shell--resizing' : ''}`}
      style={{ '--sider-width': `${siderWidthVar}px` } as CSSProperties}
    >
      {!isMobile ? (
        <aside
          className={`app-sider${collapsed ? ' app-sider--collapsed' : ''}`}
          style={{ width: collapsed ? SIDER_COLLAPSED_WIDTH : siderWidth }}
        >
          <SidebarContent collapsed={collapsed} />
          {!collapsed ? (
            <>
              {/* 可聚焦的 ARIA 分隔栏：支持指针拖动与方向键调整侧边栏宽度 */}
              {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
              <div
                className="sider-resizer"
                role="separator"
                aria-orientation="vertical"
                aria-label={t('common.resizeSidebar')}
                aria-valuemin={SIDER_MIN_WIDTH}
                aria-valuemax={SIDER_MAX_WIDTH}
                aria-valuenow={Math.round(siderWidth)}
                tabIndex={0}
                onPointerDown={handleResizeStart}
                onPointerMove={handleResizeMove}
                onPointerUp={stopResize}
                onPointerCancel={stopResize}
                onDoubleClick={() => setSiderWidth(SIDER_DEFAULT_WIDTH)}
                onKeyDown={handleResizeKeyDown}
              />
              {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
            </>
          ) : null}
        </aside>
      ) : null}
      <Layout className="app-main">
        <TopBar
          collapsed={collapsed}
          onOpenNav={isMobile ? () => setNavOpen(true) : undefined}
          onToggleSidebar={isMobile ? undefined : toggleCollapsed}
        />
        <div className="page-header-slot" ref={setHeaderSlot} />
        <main className="app-content" ref={scrollRef}>
          <PageHeaderSlotContext.Provider value={headerSlot}>
            <div className="app-content-inner">
              <ErrorBoundary>
                <Outlet />
              </ErrorBoundary>
            </div>
          </PageHeaderSlotContext.Provider>
        </main>
      </Layout>
      <Drawer
        placement="left"
        open={navOpen}
        onClose={() => setNavOpen(false)}
        size={268}
        closable={false}
        styles={{ body: { padding: 0 } }}
      >
        <SidebarContent onNavigate={() => setNavOpen(false)} />
      </Drawer>
    </Layout>
  );
}
