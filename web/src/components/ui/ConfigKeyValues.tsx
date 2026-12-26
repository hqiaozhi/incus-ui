import { useTranslation } from 'react-i18next';

import { KeyValueGrid } from './KeyValueGrid';

interface ConfigKeyValuesProps {
  config?: object | null;
  emptyText?: string;
}

export function ConfigKeyValues({ config, emptyText }: ConfigKeyValuesProps) {
  const { t } = useTranslation();
  const items = Object.entries(config ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({
      key,
      label: key,
      value: String(value ?? ''),
    }));

  return <KeyValueGrid items={items} emptyText={emptyText ?? t('common.noData')} />;
}
