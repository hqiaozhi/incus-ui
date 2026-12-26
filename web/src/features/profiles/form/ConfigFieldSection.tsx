import { AutoComplete, Card, Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';

import type { ConfigFieldDef, ConfigSectionDef, SelectOption } from './options';

function resolveOptions(options: SelectOption[], translate: (key: string) => string) {
  return options.map((option) => ({
    value: option.value,
    label: option.labelKey ? translate(option.labelKey) : (option.label ?? option.value),
  }));
}

export function ConfigFieldSection({ section }: { section: ConfigSectionDef }) {
  const { t } = useTranslation();
  const translate = (key: string) => t(key);

  const renderControl = (field: ConfigFieldDef) => {
    const control = field.control;
    const placeholder = field.hasPlaceholder
      ? t(`profileForm.fields.${field.name}Placeholder`)
      : undefined;
    if (control.kind === 'select') {
      return <Select options={resolveOptions(control.options, translate)} />;
    }
    if (control.kind === 'autocomplete') {
      return (
        <AutoComplete
          options={resolveOptions(control.options, translate)}
          placeholder={placeholder}
          allowClear
          filterOption={(input, option) => {
            const text = String(option?.value ?? '');
            const label = String(option?.label ?? '');
            return (
              text.toLowerCase().includes(input.toLowerCase()) ||
              label.toLowerCase().includes(input.toLowerCase())
            );
          }}
        />
      );
    }
    if (control.kind === 'textarea') {
      return (
        <Input.TextArea
          rows={control.rows ?? 6}
          placeholder={placeholder}
          className={control.mono ? 'mono' : undefined}
        />
      );
    }
    return <Input type={control.inputType} placeholder={placeholder} />;
  };

  return (
    <Card className="apple-card" title={t(section.labelKey)}>
      <div className="profile-field-grid">
        {section.fields.map((field) => (
          <Form.Item
            key={field.name}
            name={['fields', field.name]}
            label={t(`profileForm.fields.${field.name}`)}
            extra={field.hasHint ? t(`profileForm.fields.${field.name}Hint`) : undefined}
            className={field.control.kind === 'textarea' ? 'profile-field-wide' : undefined}
          >
            {renderControl(field)}
          </Form.Item>
        ))}
      </div>
    </Card>
  );
}
