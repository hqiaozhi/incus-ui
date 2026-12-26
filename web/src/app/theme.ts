import { theme as antdTheme, type ThemeConfig } from 'antd';

export type ThemeMode = 'light' | 'dark';

const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

export function buildTheme(mode: ThemeMode): ThemeConfig {
  const isDark = mode === 'dark';
  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: isDark ? '#0A84FF' : '#007AFF',
      colorInfo: isDark ? '#0A84FF' : '#007AFF',
      colorSuccess: isDark ? '#30D158' : '#34C759',
      colorWarning: '#FF9F0A',
      colorError: isDark ? '#FF453A' : '#FF3B30',
      colorLink: isDark ? '#4DA3FF' : '#007AFF',
      borderRadius: 12,
      borderRadiusLG: 16,
      borderRadiusSM: 8,
      fontFamily: FONT_FAMILY,
      fontSize: 14,
      controlHeight: 38,
      colorBgLayout: isDark ? '#0B0B0D' : '#F5F5F7',
      colorBgContainer: isDark ? '#1C1C1E' : '#FFFFFF',
      colorText: isDark ? '#F5F5F7' : '#1D1D1F',
      colorTextSecondary: isDark ? '#A1A1A6' : '#6E6E73',
      colorBorder: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)',
      colorBorderSecondary: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
      boxShadow: isDark ? '0 12px 32px rgba(0,0,0,0.5)' : '0 10px 30px rgba(0,0,0,0.06)',
    },
    components: {
      Layout: {
        siderBg: 'transparent',
        headerBg: 'transparent',
        bodyBg: 'transparent',
      },
      Card: {
        borderRadiusLG: 20,
        paddingLG: 20,
      },
      Button: {
        borderRadius: 10,
        controlHeight: 38,
        fontWeight: 500,
        primaryShadow: '0 6px 16px rgba(0,122,255,0.24)',
      },
      Menu: {
        itemBorderRadius: 10,
        itemHeight: 40,
        itemSelectedBg: isDark ? 'rgba(10,132,255,0.18)' : 'rgba(0,122,255,0.10)',
        itemSelectedColor: isDark ? '#4DA3FF' : '#007AFF',
        itemHoverBg: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
        colorBgContainer: 'transparent',
      },
      Table: {
        headerBg: 'transparent',
        headerColor: isDark ? '#A1A1A6' : '#6E6E73',
        headerSplitColor: 'transparent',
        rowHoverBg: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
        borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
      },
      Modal: { borderRadiusLG: 20 },
      Drawer: { borderRadiusLG: 20 },
      Input: { borderRadius: 10, controlHeight: 38 },
      Select: { borderRadius: 10, controlHeight: 38 },
      Tabs: { titleFontSize: 15 },
      Tag: { borderRadiusSM: 999 },
      Descriptions: { labelBg: 'transparent' },
    },
  };
}
