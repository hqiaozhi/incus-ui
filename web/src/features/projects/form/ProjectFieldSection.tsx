import { Card, Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';

import type { ProjectFieldDef, ProjectFieldKind } from './options';

interface ProjectFieldSectionProps {
  titleKey: string;
  fields: ProjectFieldDef[];
  disabled?: boolean;
}

const SELECT_OPTIONS: Record<
  Exclude<ProjectFieldKind, 'text' | 'number' | 'textarea'>,
  { value: string; labelKey: string }[]
> = {
  allowBlock: [
    { value: 'allow', labelKey: 'projectForm.optionAllow' },
    { value: 'block', labelKey: 'projectForm.optionBlock' },
  ],
  allowBlockManaged: [
    { value: 'allow', labelKey: 'projectForm.optionAllow' },
    { value: 'block', labelKey: 'projectForm.optionBlock' },
    { value: 'managed', labelKey: 'projectForm.optionManaged' },
  ],
  allowIsolatedUnprivileged: [
    { value: 'allow', labelKey: 'projectForm.optionAllow' },
    { value: 'isolated', labelKey: 'projectForm.optionIsolated' },
    { value: 'unprivileged', labelKey: 'projectForm.optionUnprivileged' },
  ],
};

export function ProjectFieldSection({ titleKey, fields, disabled }: ProjectFieldSectionProps) {
  const { t } = useTranslation();

  return (
    <Card className="apple-card" title={t(titleKey)}>
      {disabled ? (
        <div className="form-hint" style={{ marginBottom: 16 }}>
          {t('projectForm.restrictedHint')}
        </div>
      ) : null}
      <div className="profile-field-grid">
        {fields.map((field) => (
          <Form.Item key={field.key} name={['config', field.key]} label={t(field.labelKey)}>
            {disabled ? (
              <Input disabled />
            ) : field.kind === 'number' ? (
              <Input type="number" min={0} />
            ) : field.kind === 'textarea' ? (
              <Input.TextArea rows={2} />
            ) : field.kind === 'text' ? (
              <Input />
            ) : (
              <Select
                allowClear
                options={SELECT_OPTIONS[field.kind].map((option) => ({
                  value: option.value,
                  label: t(option.labelKey),
                }))}
              />
            )}
          </Form.Item>
        ))}
      </div>
    </Card>
  );
}
