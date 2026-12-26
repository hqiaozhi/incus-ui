import { Alert, Card, Input } from 'antd';
import { useTranslation } from 'react-i18next';

interface YamlEditorProps {
  value: string;
  onChange: (value: string) => void;
}

export function YamlEditor({ value, onChange }: YamlEditorProps) {
  const { t } = useTranslation();
  return (
    <Card className="apple-card" title={t('profileForm.menu.yaml')}>
      <Alert
        type="info"
        showIcon
        message={t('profileForm.yamlHint')}
        style={{ marginBottom: 12 }}
      />
      <Input.TextArea
        className="mono yaml-editor"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={24}
        spellCheck={false}
        placeholder={t('profileForm.yamlPlaceholder')}
      />
    </Card>
  );
}
