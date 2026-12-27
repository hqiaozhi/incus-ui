import { App, Button, Form, Switch } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { useCreateProfile, useProfiles, useUpdateProfile } from '@/features/profiles/queries';
import { useServerInfo } from '@/features/server/queries';
import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';
import type { LxdProfile } from '@/shared/types/profile';

import { ConfigFieldSection } from '@/features/configForm/ConfigFieldSection';
import { ConfigMainSection } from '@/features/configForm/ConfigMainSection';
import { ConfigSectionMenu } from '@/features/configForm/ConfigSectionMenu';
import { DevicesSection } from '@/features/configForm/DevicesSection';
import { YamlEditor } from '@/features/configForm/YamlEditor';
import { payloadToYaml } from '@/features/configForm/mapping';
import { CONFIG_SECTIONS } from '@/features/configForm/options';
import type {
  ConfigDeviceFormItem,
  ConfigFormValues,
  ConfigPayload,
  ConfigSectionId,
  DeviceKind,
} from '@/features/configForm/types';
import { yamlToObject } from '@/features/configForm/yaml';

import { buildProfilePayload, createProfileFormState } from './profileMapping';

interface ProfileFormEditorProps {
  mode: 'create' | 'edit';
  project: string;
  profile?: LxdProfile;
}

const DEVICE_SECTIONS: { id: ConfigSectionId; kind: DeviceKind }[] = [
  { id: 'disk', kind: 'disk' },
  { id: 'network', kind: 'nic' },
  { id: 'gpu', kind: 'gpu' },
  { id: 'proxy', kind: 'proxy' },
  { id: 'other', kind: 'other' },
];

export function ProfileFormEditor({ mode, project, profile }: ProfileFormEditorProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const initial = useMemo(() => createProfileFormState(profile), [profile]);
  const [form] = Form.useForm<ConfigFormValues>();
  const [devices, setDevices] = useState<ConfigDeviceFormItem[]>(initial.devices);
  const [section, setSection] = useState<ConfigSectionId>('main');
  const [yamlMode, setYamlMode] = useState(false);
  const [yaml, setYaml] = useState('');
  const createMutation = useCreateProfile(project);
  const updateMutation = useUpdateProfile(project);
  const profilesQuery = useProfiles(project);
  const serverInfo = useServerInfo();
  const hasCloudInitSshKeys =
    serverInfo.data?.api_extensions?.includes('cloud_init_ssh_keys') ?? false;

  const isEdit = mode === 'edit';
  const pending = createMutation.isPending || updateMutation.isPending;
  const nameValue = Form.useWatch('name', form) ?? initial.values.name;
  const yamlDisabled = !isEdit && !nameValue.trim();

  useEffect(() => {
    if (isEdit || profilesQuery.isLoading) return;
    const current = form.getFieldValue('name') as string | undefined;
    if (current?.trim()) return;
    form.setFieldValue(
      'name',
      nextAvailableName(
        'profile',
        (profilesQuery.data ?? []).map((profile) => profile.name),
      ),
    );
  }, [form, isEdit, profilesQuery.data, profilesQuery.isLoading]);

  const handleCancel = () => {
    if (isEdit && profile) {
      navigate(`/profiles/${encodeURIComponent(profile.name)}`);
      return;
    }
    navigate('/profiles');
  };

  const handleYamlToggle = (checked: boolean) => {
    if (!checked) {
      setYamlMode(false);
      setYaml('');
      return;
    }
    const values = form.getFieldsValue(true) as ConfigFormValues;
    if (!values.name?.trim()) {
      message.warning(t('profiles.nameRequired'));
      return;
    }
    const payload = buildProfilePayload(values, devices, initial.extraConfig);
    setYaml(payloadToYaml(payload));
    setYamlMode(true);
  };

  const handleSubmit = async () => {
    let payload: ConfigPayload;
    if (yamlMode) {
      let parsed: Record<string, unknown>;
      try {
        parsed = yamlToObject(yaml);
      } catch (error) {
        message.error(
          t('profileForm.yamlInvalid', {
            error: error instanceof Error ? error.message : String(error),
          }),
        );
        return;
      }
      payload = parsed as ConfigPayload;
      if (!payload.name && profile) payload.name = profile.name;
      if (typeof payload.name === 'string') {
        payload.name = payload.name.trim();
      }
      if (!payload.name?.trim()) {
        message.error(t('profileForm.yamlNameRequired'));
        return;
      }
      if (!payload.config || typeof payload.config !== 'object') payload.config = {};
      if (!payload.devices || typeof payload.devices !== 'object') payload.devices = {};
      if (typeof payload.description !== 'string') {
        payload.description = payload.description ? String(payload.description) : '';
      }
      if (isEdit && profile?.etag && !payload.etag) payload.etag = profile.etag;
    } else {
      let values: ConfigFormValues;
      try {
        values = await form.validateFields();
      } catch {
        return;
      }
      payload = buildProfilePayload(values, devices, initial.extraConfig, profile);
    }

    try {
      if (isEdit && profile) {
        await updateMutation.mutateAsync({ name: profile.name, payload });
        message.success(t('profileForm.updateSuccess'));
        navigate(`/profiles/${encodeURIComponent(profile.name)}`);
      } else {
        await createMutation.mutateAsync(payload);
        message.success(t('profileForm.createSuccess'));
        navigate(`/profiles/${encodeURIComponent(payload.name)}`);
      }
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const sectionStyle = (id: ConfigSectionId) => (section === id ? undefined : { display: 'none' });

  return (
    <Form<ConfigFormValues>
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={initial.values}
    >
      <div className="profile-form-layout" style={yamlMode ? { display: 'none' } : undefined}>
        <div className="profile-form-menu">
          <ConfigSectionMenu active={section} devices={devices} onChange={setSection} />
        </div>
        <div className="profile-form-content">
          <div style={sectionStyle('main')}>
            <ConfigMainSection mode={mode} hasCloudInitSshKeys={hasCloudInitSshKeys} />
          </div>
          {DEVICE_SECTIONS.map((item) => (
            <div key={item.id} style={sectionStyle(item.id)}>
              <DevicesSection
                kind={item.kind}
                devices={devices}
                project={project}
                onChange={setDevices}
              />
            </div>
          ))}
          {CONFIG_SECTIONS.map((def) => (
            <div key={def.id} style={sectionStyle(def.id)}>
              <ConfigFieldSection section={def} />
            </div>
          ))}
        </div>
      </div>

      {yamlMode ? <YamlEditor value={yaml} onChange={setYaml} /> : null}

      <div className="apple-card profile-form-footer">
        <div className="profile-form-yaml-switch">
          <Switch checked={yamlMode} disabled={yamlDisabled} onChange={handleYamlToggle} />
          <span>{t('profileForm.yamlMode')}</span>
          {yamlDisabled ? (
            <span className="form-hint">{t('profileForm.yamlDisabledHint')}</span>
          ) : null}
        </div>
        <div className="inline-actions">
          <Button onClick={handleCancel}>{t('common.cancel')}</Button>
          <Button type="primary" loading={pending} onClick={() => void handleSubmit()}>
            {isEdit ? t('profileForm.update') : t('common.create')}
          </Button>
        </div>
      </div>
    </Form>
  );
}
