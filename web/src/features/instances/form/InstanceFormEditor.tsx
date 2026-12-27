import { App, Button, Form, Select, Switch } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { ConfigFieldSection } from '@/features/configForm/ConfigFieldSection';
import { ConfigMainSection } from '@/features/configForm/ConfigMainSection';
import { ConfigSectionMenu } from '@/features/configForm/ConfigSectionMenu';
import { DevicesSection } from '@/features/configForm/DevicesSection';
import { YamlEditor } from '@/features/configForm/YamlEditor';
import { payloadToYaml } from '@/features/configForm/mapping';
import { CONFIG_SECTIONS } from '@/features/configForm/options';
import type {
  ConfigDeviceFormItem,
  ConfigSectionId,
  DeviceKind,
} from '@/features/configForm/types';
import { yamlToObject } from '@/features/configForm/yaml';
import { useImages } from '@/features/images/queries';
import { useCreateInstance, useInstances, useUpdateInstance } from '@/features/instances/queries';
import { useProfiles } from '@/features/profiles/queries';
import { useServerInfo } from '@/features/server/queries';
import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';
import type { LxdInstance } from '@/shared/types/instance';

import {
  buildInstanceCreatePayload,
  buildInstanceUpdatePayload,
  createInstanceFormState,
  normalizeInstanceYamlPayload,
  type InstanceFormValues,
  type InstancePayload,
} from './mapping';

interface InstanceFormEditorProps {
  mode: 'create' | 'edit';
  project: string;
  instance?: LxdInstance;
}

const DEVICE_SECTIONS: { id: ConfigSectionId; kind: DeviceKind }[] = [
  { id: 'disk', kind: 'disk' },
  { id: 'network', kind: 'nic' },
  { id: 'gpu', kind: 'gpu' },
  { id: 'proxy', kind: 'proxy' },
  { id: 'other', kind: 'other' },
];

export function InstanceFormEditor({ mode, project, instance }: InstanceFormEditorProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const initial = useMemo(() => createInstanceFormState(instance), [instance]);
  const [form] = Form.useForm<InstanceFormValues>();
  const [devices, setDevices] = useState<ConfigDeviceFormItem[]>(initial.devices);
  const [section, setSection] = useState<ConfigSectionId>('main');
  const [yamlMode, setYamlMode] = useState(false);
  const [yaml, setYaml] = useState('');
  const createMutation = useCreateInstance(project);
  const updateMutation = useUpdateInstance(project);
  const imagesQuery = useImages(project);
  const profilesQuery = useProfiles(project);
  const instancesQuery = useInstances(project);
  const serverInfo = useServerInfo();
  const hasCloudInitSshKeys =
    serverInfo.data?.api_extensions?.includes('cloud_init_ssh_keys') ?? false;

  const isEdit = mode === 'edit';
  const pending = createMutation.isPending || updateMutation.isPending;
  const nameValue = Form.useWatch('name', form) ?? initial.values.name;
  const imageValue = Form.useWatch('image', form) ?? '';
  const yamlDisabled = !isEdit && (!nameValue.trim() || !imageValue);

  const images = useMemo(() => imagesQuery.data ?? [], [imagesQuery.data]);
  const profiles = useMemo(() => profilesQuery.data ?? [], [profilesQuery.data]);

  const imageOptions = images.map((image) => ({
    value: image.fingerprint,
    label: `${image.aliases[0]?.name ?? image.properties?.description ?? image.fingerprint.slice(0, 12)} · ${
      image.type === 'virtual-machine' ? t('instances.typeVm') : t('instances.typeContainer')
    } · ${image.architecture}`,
  }));

  const profileOptions = profiles.map((profile) => ({
    value: profile.name,
    label: profile.description ? `${profile.name} · ${profile.description}` : profile.name,
  }));

  useEffect(() => {
    if (isEdit || instancesQuery.isLoading) return;
    const current = form.getFieldValue('name') as string | undefined;
    if (current?.trim()) return;
    form.setFieldValue(
      'name',
      nextAvailableName(
        'instance',
        (instancesQuery.data ?? []).map((item) => item.name),
      ),
    );
  }, [form, isEdit, instancesQuery.data, instancesQuery.isLoading]);

  useEffect(() => {
    if (isEdit || profiles.length === 0) return;
    const current = form.getFieldValue('profiles') as string[] | undefined;
    if (current && current.length > 0) return;
    const fallback = profiles.find((profile) => profile.name === 'default') ?? profiles[0];
    form.setFieldValue('profiles', [fallback.name]);
  }, [form, isEdit, profiles]);

  useEffect(() => {
    if (isEdit || images.length === 0) return;
    const current = form.getFieldValue('image') as string | undefined;
    if (current) return;
    const preferred =
      images.find((image) => image.aliases?.some((alias) => alias.name)) ?? images[0];
    form.setFieldValue('image', preferred.fingerprint);
    form.setFieldValue('type', preferred.type);
  }, [form, images, isEdit]);

  const handleImageChange = (fingerprint: string) => {
    const selected = images.find((image) => image.fingerprint === fingerprint);
    if (selected) form.setFieldValue('type', selected.type);
  };

  const handleCancel = () => {
    if (isEdit && instance) {
      navigate(`/instances/${encodeURIComponent(instance.name)}`);
      return;
    }
    navigate('/instances');
  };

  const handleYamlToggle = (checked: boolean) => {
    if (!checked) {
      setYamlMode(false);
      setYaml('');
      return;
    }
    const values = form.getFieldsValue(true) as InstanceFormValues;
    if (!values.name?.trim()) {
      message.warning(t('instances.nameRequired'));
      return;
    }
    if (!isEdit && !values.image) {
      message.warning(t('instances.imageRequired'));
      return;
    }
    const payload =
      isEdit && instance
        ? buildInstanceUpdatePayload(values, devices, initial.extraConfig, instance)
        : buildInstanceCreatePayload(values, devices, initial.extraConfig);
    setYaml(payloadToYaml(payload));
    setYamlMode(true);
  };

  const applyPayload = async (payload: InstancePayload) => {
    try {
      if (isEdit && instance) {
        await updateMutation.mutateAsync({
          name: instance.name,
          payload,
          etag: instance.etag,
        });
        message.success(t('instanceForm.updateSuccess'));
        navigate(`/instances/${encodeURIComponent(payload.name || instance.name)}`);
      } else {
        const startAfter = (form.getFieldValue('startAfter') as boolean | undefined) ?? true;
        await createMutation.mutateAsync({ input: payload, startAfter });
        message.success(t('instances.createSuccess'));
        navigate(`/instances/${encodeURIComponent(payload.name)}`);
      }
    } catch (error) {
      message.error(
        describeError(error, t, isEdit ? 'common.operationFailed' : 'instances.createFailed'),
      );
    }
  };

  const handleSubmit = async () => {
    if (yamlMode) {
      let parsed: Record<string, unknown>;
      try {
        parsed = yamlToObject(yaml);
      } catch (error) {
        message.error(
          t('instanceForm.yamlInvalid', {
            error: error instanceof Error ? error.message : String(error),
          }),
        );
        return;
      }
      const payload = normalizeInstanceYamlPayload(parsed, {
        mode,
        instance,
        imageFingerprint: imageValue,
      });
      if (!payload.name?.trim()) {
        message.error(t('instanceForm.yamlNameRequired'));
        return;
      }
      if (typeof payload.name === 'string') payload.name = payload.name.trim();
      if (!isEdit && !payload.source?.fingerprint) {
        message.error(t('instances.imageRequired'));
        return;
      }
      await applyPayload(payload);
      return;
    }

    let values: InstanceFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    if (isEdit && !instance) return;
    const payload =
      isEdit && instance
        ? buildInstanceUpdatePayload(values, devices, initial.extraConfig, instance)
        : buildInstanceCreatePayload(values, devices, initial.extraConfig);
    await applyPayload(payload);
  };

  const sectionStyle = (id: ConfigSectionId) => (section === id ? undefined : { display: 'none' });

  return (
    <Form<InstanceFormValues>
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
            <ConfigMainSection
              mode={mode}
              hasCloudInitSshKeys={hasCloudInitSshKeys}
              nameLabel={t('instances.name')}
              namePlaceholder={t('instances.namePlaceholder')}
              nameRequired={t('instances.nameRequired')}
              nameInvalid={t('instances.nameInvalid')}
              nameReadonlyHint={t('instanceForm.nameReadonlyHint')}
            >
              {!isEdit ? (
                <div className="profile-field-grid">
                  <Form.Item
                    name="image"
                    label={t('instances.image')}
                    extra={images.length === 0 ? t('instanceForm.noImageHint') : undefined}
                    rules={[{ required: true, message: t('instances.imageRequired') }]}
                  >
                    <Select
                      showSearch
                      optionFilterProp="label"
                      loading={imagesQuery.isLoading}
                      options={imageOptions}
                      placeholder={t('instances.imagePlaceholder')}
                      onChange={handleImageChange}
                    />
                  </Form.Item>
                  <Form.Item
                    name="type"
                    label={t('instances.type')}
                    extra={t('instanceForm.typeAutoHint')}
                  >
                    <Select
                      disabled
                      options={[
                        { value: 'container', label: t('instances.typeContainer') },
                        { value: 'virtual-machine', label: t('instances.typeVm') },
                      ]}
                    />
                  </Form.Item>
                </div>
              ) : null}
              <Form.Item
                name="profiles"
                label={t('instances.profiles')}
                extra={t('instanceForm.profilesHint')}
              >
                <Select
                  mode="multiple"
                  loading={profilesQuery.isLoading}
                  options={profileOptions}
                  placeholder={t('instanceForm.profilesPlaceholder')}
                />
              </Form.Item>
              {!isEdit ? (
                <Form.Item
                  name="startAfter"
                  label={t('instances.startAfterCreate')}
                  valuePropName="checked"
                >
                  <Switch />
                </Form.Item>
              ) : null}
            </ConfigMainSection>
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
            <span className="form-hint">{t('instanceForm.yamlDisabledHint')}</span>
          ) : null}
        </div>
        <div className="inline-actions">
          <Button onClick={handleCancel}>{t('common.cancel')}</Button>
          <Button type="primary" loading={pending} onClick={() => void handleSubmit()}>
            {isEdit ? t('instanceForm.update') : t('common.create')}
          </Button>
        </div>
      </div>
    </Form>
  );
}
