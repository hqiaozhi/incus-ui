import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Divider, Form, Input } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { nextFormId } from './ids';
import { validateUserKey, type UserKeyError } from './mapping';
import type { ConfigFormValues } from './types';

interface ConfigMainSectionProps {
  mode: 'create' | 'edit';
  hasCloudInitSshKeys: boolean;
  nameLabel?: string;
  namePlaceholder?: string;
  nameRequired?: string;
  nameInvalid?: string;
  nameReadonlyHint?: string;
  children?: ReactNode;
}

const USER_KEY_ERROR_KEYS: Record<UserKeyError, string> = {
  whitespace: 'profileForm.userKeyWhitespace',
  equals: 'profileForm.userKeyEquals',
  prefix: 'profileForm.userKeyPrefix',
  duplicate: 'profileForm.userKeyDuplicate',
};

export function ConfigMainSection({
  mode,
  hasCloudInitSshKeys,
  nameLabel,
  namePlaceholder,
  nameRequired,
  nameInvalid,
  nameReadonlyHint,
  children,
}: ConfigMainSectionProps) {
  const { t } = useTranslation();
  const form = Form.useFormInstance<ConfigFormValues>();
  const itemName = Form.useWatch('name', form) ?? '';
  const customDisabled = mode === 'create' && !itemName.trim();

  const validateKey = (value: string | undefined, index: number) => {
    const items = (form.getFieldValue('userKeys') as { key?: string }[] | undefined) ?? [];
    const keys = items.map((item) => item?.key ?? '');
    const error = validateUserKey(value ?? '', keys, index);
    if (!error) return Promise.resolve();
    return Promise.reject(new Error(t(USER_KEY_ERROR_KEYS[error])));
  };

  return (
    <Card className="apple-card" title={t('profileForm.menu.main')}>
      <div className="profile-field-grid">
        <Form.Item
          name="name"
          label={nameLabel ?? t('profiles.name')}
          extra={
            mode === 'edit' ? (nameReadonlyHint ?? t('profileForm.nameReadonlyHint')) : undefined
          }
          rules={[
            { required: true, message: nameRequired ?? t('profiles.nameRequired') },
            {
              pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/,
              message: nameInvalid ?? t('instances.nameInvalid'),
            },
          ]}
        >
          <Input
            disabled={mode === 'edit'}
            placeholder={namePlaceholder ?? t('profiles.namePlaceholder')}
          />
        </Form.Item>
      </div>
      <Form.Item name="description" label={t('profiles.description')}>
        <Input.TextArea rows={3} placeholder={t('profiles.descriptionPlaceholder')} />
      </Form.Item>

      {children}

      {hasCloudInitSshKeys ? (
        <>
          <Divider />
          <div className="key-list">
            <div className="key-list-header">
              <div>
                <h3 className="section-title">{t('profileForm.sshKeysTitle')}</h3>
                <div className="form-hint">{t('profileForm.sshKeysHint')}</div>
              </div>
            </div>
            <Form.List name="sshKeys">
              {(fields, { add, remove }) => (
                <>
                  {fields.length === 0 ? (
                    <div className="form-hint">{t('profileForm.noSshKeys')}</div>
                  ) : null}
                  {fields.map((field) => (
                    <div key={field.key} className="key-list-row key-list-row-three">
                      <Form.Item
                        name={[field.name, 'name']}
                        rules={[{ required: true, message: t('profileForm.sshKeyNameRequired') }]}
                      >
                        <Input placeholder={t('profileForm.sshKeyName')} />
                      </Form.Item>
                      <Form.Item name={[field.name, 'user']}>
                        <Input placeholder={t('profileForm.sshKeyUser')} />
                      </Form.Item>
                      <Form.Item
                        name={[field.name, 'fingerprint']}
                        rules={[
                          { required: true, message: t('profileForm.sshKeyFingerprintRequired') },
                        ]}
                      >
                        <Input placeholder={t('profileForm.sshKeyFingerprint')} />
                      </Form.Item>
                      <Button
                        type="text"
                        danger
                        icon={<MinusCircleOutlined />}
                        aria-label={t('common.delete')}
                        onClick={() => remove(field.name)}
                      />
                    </div>
                  ))}
                  <Button
                    size="small"
                    icon={<PlusOutlined />}
                    disabled={customDisabled}
                    onClick={() =>
                      add({ id: nextFormId('ssh'), name: '', user: 'ubuntu', fingerprint: '' })
                    }
                  >
                    {t('profileForm.addSshKey')}
                  </Button>
                </>
              )}
            </Form.List>
          </div>
        </>
      ) : null}

      <Divider />
      <div className="key-list">
        <div className="key-list-header">
          <div>
            <h3 className="section-title">{t('profileForm.userKeysTitle')}</h3>
            <div className="form-hint">{t('profileForm.userKeysHint')}</div>
          </div>
        </div>
        <Form.List name="userKeys">
          {(fields, { add, remove }) => (
            <>
              {fields.length === 0 ? (
                <div className="form-hint">{t('profileForm.noUserKeys')}</div>
              ) : null}
              {fields.map((field) => (
                <div key={field.key} className="key-list-row">
                  <Form.Item
                    name={[field.name, 'key']}
                    rules={[
                      {
                        validator: (_, value: string | undefined) => validateKey(value, field.name),
                      },
                    ]}
                  >
                    <Input placeholder={t('profileForm.userKeyName')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'value']}>
                    <Input placeholder={t('profileForm.userKeyValue')} />
                  </Form.Item>
                  <Button
                    type="text"
                    danger
                    icon={<MinusCircleOutlined />}
                    aria-label={t('common.delete')}
                    onClick={() => remove(field.name)}
                  />
                </div>
              ))}
              <Button
                size="small"
                icon={<PlusOutlined />}
                disabled={customDisabled}
                onClick={() => add({ id: nextFormId('user'), key: '', value: '' })}
              >
                {t('profileForm.addUserKey')}
              </Button>
            </>
          )}
        </Form.List>
      </div>
    </Card>
  );
}
