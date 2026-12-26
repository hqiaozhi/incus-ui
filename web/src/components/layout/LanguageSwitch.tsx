import { GlobalOutlined } from '@ant-design/icons';
import { Button, Dropdown, type MenuProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { persistLanguage, type AppLanguage } from '@/lib/i18n';

export function LanguageSwitch() {
  const { t, i18n } = useTranslation();
  const current: AppLanguage = i18n.language === 'en-US' ? 'en-US' : 'zh-CN';
  const items: MenuProps['items'] = [
    { key: 'zh-CN', label: t('language.zh') },
    { key: 'en-US', label: t('language.en') },
  ];

  const handleClick: MenuProps['onClick'] = ({ key }) => {
    const next = key as AppLanguage;
    void i18n.changeLanguage(next);
    persistLanguage(next);
  };

  return (
    <Dropdown menu={{ items, selectedKeys: [current], onClick: handleClick }} trigger={['click']}>
      <Button type="text" icon={<GlobalOutlined />} aria-label={t('language.label')}>
        {current === 'en-US' ? 'EN' : '中文'}
      </Button>
    </Dropdown>
  );
}
