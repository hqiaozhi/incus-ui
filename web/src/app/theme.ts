import { theme as antdTheme, type ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';

const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

export function buildTheme(mode: ThemeMode): ThemeConfig {
  const isDark = mode === 'dark';
  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: isDark ? '#7AA2D6' : '#3B5B92',
      colorInfo: isDark ? '#0A84FF' : '#007AFF',
      colorSuccess: isDark ? '#30D158' : '#34C759',
      colorWarning: '#FF9F0A',
      colorError: isDark ? '#FF453A' : '#FF3B30',
      colorLink: isDark ? '#9BBBE6' : '#3B5B92',
      borderRadius: 8,
      borderRadiusLG: 12,
      borderRadiusSM: 6,
      fontFamily: FONT_FAMILY,
      fontSize: 14,
      controlHeight: 38,
      colorBgLayout: isDark ? '#0B0D12' : '#F4F6F9',
      colorBgContainer: isDark ? '#1A1D24' : '#FFFFFF',
      colorText: isDark ? '#F1F5F9' : '#1E293B',
      colorTextSecondary: isDark ? '#9CA3AF' : '#64748B',
      colorBorder: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
      colorBorderSecondary: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
      boxShadow: isDark
        ? '0 12px 32px rgba(0,0,0,0.5)'
        : '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)',
    },
    components: {
      Layout: {
        siderBg: 'transparent',
        headerBg: 'transparent',
        bodyBg: 'transparent',
      },
      Card: {
        borderRadiusLG: 12,
        paddingLG: 20,
      },
      Button: {
        borderRadius: 8,
        controlHeight: 38,
        fontWeight: 500,
        primaryShadow: isDark ? '0 4px 12px rgba(0,0,0,0.35)' : '0 4px 12px rgba(59,91,146,0.22)',
      },
      Menu: {
        itemBorderRadius: 6,
        itemHeight: 38,
        itemSelectedBg: isDark ? 'rgba(122,162,214,0.16)' : 'rgba(59,91,146,0.10)',
        itemSelectedColor: isDark ? '#A9C4E8' : '#2F4F82',
        itemHoverBg: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)',
        colorBgContainer: 'transparent',
      },
      Table: {
        headerBg: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
        headerColor: isDark ? '#9CA3AF' : '#64748B',
        headerSplitColor: 'transparent',
        rowHoverBg: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(59,91,146,0.04)',
        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
      },
      Modal: { borderRadiusLG: 12 },
      Drawer: { borderRadiusLG: 12 },
      Input: { borderRadius: 8, controlHeight: 38 },
      Select: { borderRadius: 8, controlHeight: 38 },
      Tabs: { titleFontSize: 15 },
      Tag: { borderRadiusSM: 999 },
      Descriptions: { labelBg: 'transparent' },
    },
  };
}
