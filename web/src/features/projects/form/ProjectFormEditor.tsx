import { App, Button, Card, Form, Input, Select, Switch } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { fetchProfile, updateProfile } from '@/features/profiles/api';
import { useNetworks } from '@/features/networks/queries';
import { useCreateProject, useProjects, useUpdateProject } from '@/features/projects/queries';
import { useStoragePools } from '@/features/storage/queries';
import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';
import type { LxdProject } from '@/shared/types/project';

import { buildProjectConfig, createProjectFormState, type ProjectFormValues } from './mapping';
import {
  PROJECT_FEATURES,
  PROJECT_SECTION_DEFS,
  projectFieldsForSection,
  type ProjectSectionId,
} from './options';
import { ProjectFieldSection } from './ProjectFieldSection';
import { ProjectSectionMenu } from './ProjectSectionMenu';

interface ProjectFormEditorProps {
  mode: 'create' | 'edit';
  project?: LxdProject;
}

export function ProjectFormEditor({ mode, project }: ProjectFormEditorProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const isEdit = mode === 'edit';
  const initial = useMemo(() => createProjectFormState(project), [project]);
  const [form] = Form.useForm<ProjectFormValues>();
  const [section, setSection] = useState<ProjectSectionId>('main');
  const createMutation = useCreateProject();
  const updateMutation = useUpdateProject(project?.name ?? '');
  const projectsQuery = useProjects();
  const poolsQuery = useStoragePools('default');
  const networksQuery = useNetworks('default');
  const restricted = Form.useWatch('restricted', form) ?? initial.values.restricted;
  const featuresProfiles =
    Form.useWatch(['features', 'features.profiles'], form) ??
    initial.values.features['features.profiles'];
  const pending = createMutation.isPending || updateMutation.isPending;

  const pools = useMemo(() => poolsQuery.data ?? [], [poolsQuery.data]);
  const networks = useMemo(
    () =>
      (networksQuery.data ?? []).filter((network) => network.managed || network.type === 'bridge'),
    [networksQuery.data],
  );

  useEffect(() => {
    if (isEdit || projectsQuery.isLoading) return;
    const current = form.getFieldValue('name') as string | undefined;
    if (current?.trim()) return;
    form.setFieldValue(
      'name',
      nextAvailableName(
        'project',
        (projectsQuery.data ?? []).map((item) => item.name),
      ),
    );
  }, [form, isEdit, projectsQuery.data, projectsQuery.isLoading]);

  useEffect(() => {
    if (isEdit || !pools.length) return;
    if (!form.getFieldValue('defaultPool')) {
      form.setFieldValue('defaultPool', pools[0]?.name ?? '');
    }
  }, [form, isEdit, pools]);

  useEffect(() => {
    if (isEdit || !networks.length) return;
    if (!form.getFieldValue('defaultNetwork')) {
      form.setFieldValue('defaultNetwork', networks[0]?.name ?? '');
    }
  }, [form, isEdit, networks]);

  const handleCancel = () => {
    if (isEdit && project) {
      navigate(`/projects/${encodeURIComponent(project.name)}`);
      return;
    }
    navigate('/projects');
  };

  const attachDefaultProfile = async (name: string, values: ProjectFormValues) => {
    if (!values.features?.['features.profiles']) return;
    if (!values.defaultPool && !values.defaultNetwork) return;
    const profile = await fetchProfile(name, 'default');
    const devices: Record<string, Record<string, string>> = {};
    for (const [deviceName, device] of Object.entries(profile.devices ?? {})) {
      devices[deviceName] = { ...device } as Record<string, string>;
    }
    if (values.defaultPool) {
      devices.root = { type: 'disk', path: '/', pool: values.defaultPool };
    }
    if (values.defaultNetwork) {
      devices.eth0 = { type: 'nic', network: values.defaultNetwork, name: 'eth0' };
    }
    const config: Record<string, string> = {};
    for (const [key, value] of Object.entries(profile.config ?? {})) {
      if (value !== undefined) config[key] = value;
    }
    await updateProfile(name, 'default', {
      name: profile.name,
      description: profile.description ?? '',
      config,
      devices,
      ...(profile.etag ? { etag: profile.etag } : {}),
    });
  };

  const handleSubmit = async () => {
    let values: ProjectFormValues;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const name = values.name.trim();
    const config = buildProjectConfig(values, initial.extraConfig);
    try {
      if (isEdit && project) {
        await updateMutation.mutateAsync({
          description: values.description.trim(),
          config,
        });
        message.success(t('projectForm.updateSuccess'));
        navigate(`/projects/${encodeURIComponent(project.name)}`);
        return;
      }
      await createMutation.mutateAsync({ name, description: values.description.trim(), config });
      let attachFailed = false;
      try {
        await attachDefaultProfile(name, values);
      } catch {
        attachFailed = true;
      }
      if (attachFailed) {
        message.warning(t('projectForm.createAttachFailed'));
      } else {
        message.success(t('projects.createSuccess'));
      }
      navigate(`/projects/${encodeURIComponent(name)}`);
    } catch (error) {
      message.error(
        describeError(error, t, isEdit ? 'common.operationFailed' : 'projectForm.createFailed'),
      );
    }
  };

  const sectionStyle = (id: ProjectSectionId) => (section === id ? undefined : { display: 'none' });

  return (
    <Form<ProjectFormValues>
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={initial.values}
    >
      <div className="profile-form-layout">
        <div className="profile-form-menu">
          <ProjectSectionMenu active={section} onChange={setSection} />
        </div>
        <div className="profile-form-content">
          <div style={sectionStyle('main')}>
            <Card className="apple-card" title={t('profileForm.menu.main')}>
              <div className="profile-field-grid">
                <Form.Item
                  name="name"
                  label={t('projects.name')}
                  extra={isEdit ? t('projectForm.nameReadonlyHint') : undefined}
                  rules={[
                    { required: true, message: t('projects.nameRequired') },
                    { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
                  ]}
                >
                  <Input disabled={isEdit} placeholder={t('projects.namePlaceholder')} />
                </Form.Item>
                {!isEdit ? (
                  <>
                    <Form.Item
                      name="defaultPool"
                      label={t('projectForm.defaultPool')}
                      extra={t('projectForm.defaultPoolHint')}
                    >
                      <Select
                        allowClear
                        disabled={!featuresProfiles}
                        loading={poolsQuery.isLoading}
                        options={pools.map((pool) => ({ value: pool.name, label: pool.name }))}
                        placeholder={t('projectForm.defaultPoolPlaceholder')}
                      />
                    </Form.Item>
                    <Form.Item
                      name="defaultNetwork"
                      label={t('projectForm.defaultNetwork')}
                      extra={t('projectForm.defaultNetworkHint')}
                    >
                      <Select
                        allowClear
                        disabled={!featuresProfiles}
                        loading={networksQuery.isLoading}
                        options={networks.map((network) => ({
                          value: network.name,
                          label: `${network.name} · ${network.type}`,
                        }))}
                        placeholder={t('projectForm.defaultNetworkPlaceholder')}
                      />
                    </Form.Item>
                  </>
                ) : null}
              </div>
              <Form.Item name="description" label={t('projects.description')}>
                <Input.TextArea rows={3} placeholder={t('projects.descriptionPlaceholder')} />
              </Form.Item>
              <div className="project-switch-grid">
                {PROJECT_FEATURES.map((feature) => (
                  <Form.Item
                    key={feature.key}
                    name={['features', feature.key]}
                    label={t(feature.labelKey)}
                    valuePropName="checked"
                  >
                    <Switch />
                  </Form.Item>
                ))}
              </div>
              <Form.Item
                name="restricted"
                label={t('projectForm.restricted')}
                extra={t('projectForm.restrictedDescription')}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Card>
          </div>
          {PROJECT_SECTION_DEFS.map((def) => (
            <div key={def.id} style={sectionStyle(def.id)}>
              <ProjectFieldSection
                titleKey={def.titleKey}
                fields={projectFieldsForSection(def.id)}
                disabled={def.restricted && !restricted}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="apple-card profile-form-footer">
        <div />
        <div className="inline-actions">
          <Button onClick={handleCancel}>{t('common.cancel')}</Button>
          <Button type="primary" loading={pending} onClick={() => void handleSubmit()}>
            {isEdit ? t('projectForm.update') : t('common.create')}
          </Button>
        </div>
      </div>
    </Form>
  );
}
