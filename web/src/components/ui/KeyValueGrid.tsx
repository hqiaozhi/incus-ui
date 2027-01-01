import { Descriptions, Empty } from 'antd';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';

export interface KeyValueItem {
  key: string;
  label: ReactNode;
  value: ReactNode;
  span?: number | 'filled';
}

interface KeyValueGridProps {
  items: KeyValueItem[];
  emptyText?: string;
}

export function KeyValueGrid({ items, emptyText }: KeyValueGridProps) {
  const { t } = useTranslation();

  if (items.length === 0) {
    return (
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText ?? t('common.noData')} />
    );
  }

  return (
    <Descriptions
      bordered
      size="small"
      column={{ xs: 1, sm: 1, md: 2 }}
      items={items.map((item) => ({
        key: item.key,
        label: item.label,
        children: item.value,
        span: item.span ?? 1,
      }))}
    />
  );
}
