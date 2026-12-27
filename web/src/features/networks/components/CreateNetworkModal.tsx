import { App, AutoComplete, Form, Input, Modal, Select, Switch } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import { nextAvailableName } from '@/lib/naming';

import { useProjectContext } from '../../projects/projectContext';
import { useCreateNetwork, useNetworks } from '../queries';
import type { CreatableNetworkType } from '../api';

interface CreateNetworkModalProps {
  open: boolean;
  onClose: () => void;
}

interface NetworkFormValues {
  name: string;
  type: CreatableNetworkType;
  ipv4Mode: 'auto' | 'none';
  ipv4Nat: boolean;
  ipv6Mode: 'auto' | 'none';
  parent: string;
}

const INITIAL_VALUES: NetworkFormValues = {
  name: '',
  type: 'bridge',
  ipv4Mode: 'auto',
  ipv4Nat: true,
  ipv6Mode: 'none',
  parent: '',
};

export function CreateNetworkModal({ open, onClose }: CreateNetworkModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<NetworkFormValues>();
  const createMutation = useCreateNetwork(project);
  const networksQuery = useNetworks(project);
  const parentOptions = (networksQuery.data ?? [])
    .filter((network) => !network.managed && network.type !== 'loopback')
    .map((network) => ({ value: network.name, label: `${network.name} (${network.type})` }));
  const type = Form.useWatch('type', form) ?? 'bridge';
  const hasIpConfig = type === 'bridge' || type === 'ovn';
  const needsParent = type === 'macvlan' || type === 'sriov' || type === 'physical';
  const defaultName = useMemo(
    () =>
      nextAvailableName(
        'network',
        (networksQuery.data ?? []).map((network) => network.name),
      ),
    [networksQuery.data],
  );
  const parentDefault = parentOptions[0]?.value ?? '';

  const handleCreate = async () => {
    const values = await form.validateFields();
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        type: values.type,
        ipv4Mode: values.ipv4Mode,
        ipv4Nat: values.ipv4Nat,
        ipv6Mode: values.ipv6Mode,
        parent: values.parent?.trim(),
      });
      message.success(t('networks.createSuccess'));
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  const typeOptions: { value: CreatableNetworkType; label: string }[] = [
    { value: 'bridge', label: t('networks.typeBridge') },
    { value: 'ovn', label: t('networks.typeOvn') },
    { value: 'macvlan', label: t('networks.typeMacvlan') },
    { value: 'sriov', label: t('networks.typeSriov') },
    { value: 'physical', label: t('networks.typePhysical') },
  ];

  return (
    <Modal
      open={open}
      title={t('networks.createTitle')}
      okText={t('common.create')}
      cancelText={t('common.cancel')}
      confirmLoading={createMutation.isPending}
      onOk={() => void handleCreate()}
      onCancel={() => {
        form.resetFields();
        onClose();
      }}
      destroyOnHidden
    >
      <Form<NetworkFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{ ...INITIAL_VALUES, name: defaultName }}
        onValuesChange={(changed: Partial<NetworkFormValues>) => {
          if (changed.type) {
            form.setFieldsValue({
              ipv4Mode: 'auto',
              ipv4Nat: true,
              ipv6Mode: 'none',
              parent: '',
            });
            if (
              changed.type === 'macvlan' ||
              changed.type === 'sriov' ||
              changed.type === 'physical'
            ) {
              form.setFieldValue('parent', parentDefault);
            }
          }
        }}
      >
        <Form.Item
          name="name"
          label={t('networks.name')}
          rules={[
            { required: true, message: t('networks.nameRequired') },
            { pattern: /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/, message: t('instances.nameInvalid') },
          ]}
        >
          <Input placeholder={t('networks.namePlaceholder')} />
        </Form.Item>
        <Form.Item name="type" label={t('networks.type')}>
          <Select options={typeOptions} />
        </Form.Item>
        {needsParent ? (
          <Form.Item
            name="parent"
            label={t('networks.parent')}
            extra={t('networks.parentHint')}
            rules={[{ required: true, message: t('networks.parentRequired') }]}
          >
            <AutoComplete
              allowClear
              options={parentOptions}
              filterOption={(input, option) =>
                String(option?.value ?? '')
                  .toLowerCase()
                  .includes(input.toLowerCase())
              }
              placeholder={t('networks.parentPlaceholder')}
            />
          </Form.Item>
        ) : null}
        {hasIpConfig ? (
          <Form.Item name="ipv4Mode" label={t('networks.ipv4Mode')}>
            <Select
              options={[
                { value: 'auto', label: t('networks.ipv4Auto') },
                { value: 'none', label: t('networks.ipv4None') },
              ]}
            />
          </Form.Item>
        ) : null}
        {type === 'bridge' ? (
          <Form.Item name="ipv4Nat" label={t('networks.ipv4Nat')} valuePropName="checked">
            <Switch />
          </Form.Item>
        ) : null}
        {hasIpConfig ? (
          <Form.Item name="ipv6Mode" label={t('networks.ipv6Mode')} style={{ marginBottom: 0 }}>
            <Select
              options={[
                { value: 'auto', label: t('networks.ipv6Auto') },
                { value: 'none', label: t('networks.ipv6None') },
              ]}
            />
          </Form.Item>
        ) : null}
      </Form>
    </Modal>
  );
}
