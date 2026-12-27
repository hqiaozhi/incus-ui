import { Alert, AutoComplete, Form, Input, Modal, Select } from 'antd';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { LxdNetwork, LxdNetworkAcl } from '@/shared/types/network';
import type { LxdStoragePool } from '@/shared/types/storage';

import {
  dedupeDeviceName,
  OTHER_DEVICE_BOOL_KEYS,
  OTHER_DEVICE_FIELDS,
  OTHER_DEVICE_TYPES,
} from './devices';
import { nextFormId } from './ids';
import type { DeviceKind, ConfigDeviceFormItem } from './types';

interface DeviceFormModalProps {
  open: boolean;
  kind: DeviceKind;
  item: ConfigDeviceFormItem | null;
  devices: ConfigDeviceFormItem[];
  pools: LxdStoragePool[];
  networks: LxdNetwork[];
  acls: LxdNetworkAcl[];
  onCancel: () => void;
  onSubmit: (item: ConfigDeviceFormItem) => void;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function getInitialValues(
  kind: DeviceKind,
  item: ConfigDeviceFormItem | null,
  devices: ConfigDeviceFormItem[],
  pools: LxdStoragePool[],
  networks: LxdNetwork[],
): Record<string, unknown> {
  const names = devices.filter((device) => device.id !== item?.id).map((device) => device.name);
  if (item) {
    const fields = item.fields;
    if (kind === 'disk') {
      return {
        name: item.name,
        path: fields.path ?? '',
        pool: fields.pool ?? '',
        source: fields.source ?? '',
        size: fields.size ?? '',
        readonly: fields.readonly ?? '',
        recursive: fields.recursive ?? '',
        required: fields.required ?? '',
        shift: fields.shift ?? '',
        limitsRead: fields['limits.read'] ?? '',
        limitsWrite: fields['limits.write'] ?? '',
      };
    }
    if (kind === 'nic') {
      return {
        name: item.name,
        network: fields.network ?? '',
        parent: fields.parent ?? '',
        nictype: fields.nictype ?? '',
        hwaddr: fields.hwaddr ?? '',
        ipv4: fields['ipv4.address'] ?? '',
        ipv6: fields['ipv6.address'] ?? '',
        acls: fields['security.acls']
          ? fields['security.acls']
              .split(',')
              .map((part) => part.trim())
              .filter(Boolean)
          : [],
        egress: fields['security.acls.default.egress.action'] ?? '',
        ingress: fields['security.acls.default.ingress.action'] ?? '',
      };
    }
    if (kind === 'gpu') {
      return {
        name: item.name,
        gputype: fields.gputype ?? 'physical',
        id: fields.id ?? '',
        pci: fields.pci ?? '',
        vendorid: fields.vendorid ?? '',
        productid: fields.productid ?? '',
      };
    }
    if (kind === 'proxy') {
      return {
        name: item.name,
        bind: fields.bind ?? 'host',
        nat: fields.nat ?? 'false',
        listenType: fields.listenType ?? 'tcp',
        listenAddr: fields.listenAddr ?? '',
        listenPort: fields.listenPort ?? '',
        connectType: fields.connectType ?? 'tcp',
        connectAddr: fields.connectAddr ?? '',
        connectPort: fields.connectPort ?? '',
      };
    }
    const values: Record<string, unknown> = { name: item.name, deviceType: item.deviceType };
    for (const key of OTHER_DEVICE_FIELDS[item.deviceType] ?? []) {
      values[`field_${key}`] = fields[key] ?? '';
    }
    return values;
  }

  if (kind === 'disk') {
    return {
      name: dedupeDeviceName('disk-device', names),
      path: '/data',
      pool: pools[0]?.name ?? '',
      source: '',
      size: '',
    };
  }
  if (kind === 'nic') {
    return {
      name: dedupeDeviceName('eth', names),
      network: (networks.find((network) => network.managed) ?? networks[0])?.name ?? '',
      parent: '',
      nictype: '',
      hwaddr: '',
    };
  }
  if (kind === 'gpu') {
    return {
      name: dedupeDeviceName('gpu', names),
      gputype: 'physical',
      id: '',
      pci: '',
      vendorid: '',
      productid: '',
    };
  }
  if (kind === 'proxy') {
    return {
      name: dedupeDeviceName('proxy', names),
      bind: 'host',
      nat: 'false',
      listenType: 'tcp',
      listenAddr: '',
      listenPort: '',
      connectType: 'tcp',
      connectAddr: '127.0.0.1',
      connectPort: '',
    };
  }
  return { name: dedupeDeviceName('custom-device', names), deviceType: 'usb' };
}

function buildItem(
  kind: DeviceKind,
  raw: Record<string, unknown>,
  item: ConfigDeviceFormItem | null,
): ConfigDeviceFormItem {
  const name = text(raw.name);
  const base = {
    id: item?.id ?? nextFormId('dev'),
    name,
    originalName: item?.originalName ?? item?.name,
  };

  if (kind === 'disk') {
    return {
      ...base,
      kind,
      deviceType: 'disk',
      bare: item?.bare ?? {},
      fields: {
        path: text(raw.path),
        pool: text(raw.pool),
        source: text(raw.source),
        size: text(raw.size),
        readonly: text(raw.readonly),
        recursive: text(raw.recursive),
        required: text(raw.required),
        shift: text(raw.shift),
        'limits.read': text(raw.limitsRead),
        'limits.write': text(raw.limitsWrite),
      },
    };
  }
  if (kind === 'nic') {
    const acls = Array.isArray(raw.acls)
      ? raw.acls.map((v) => String(v).trim()).filter(Boolean)
      : [];
    return {
      ...base,
      kind,
      deviceType: 'nic',
      bare: item?.bare ?? {},
      fields: {
        network: text(raw.network),
        parent: text(raw.parent),
        nictype: text(raw.nictype),
        hwaddr: text(raw.hwaddr),
        'ipv4.address': text(raw.ipv4),
        'ipv6.address': text(raw.ipv6),
        'security.acls': acls.join(','),
        'security.acls.default.egress.action': text(raw.egress),
        'security.acls.default.ingress.action': text(raw.ingress),
      },
    };
  }
  if (kind === 'gpu') {
    return {
      ...base,
      kind,
      deviceType: 'gpu',
      bare: item?.bare ?? {},
      fields: {
        gputype: text(raw.gputype) || 'physical',
        id: text(raw.id),
        pci: text(raw.pci),
        vendorid: text(raw.vendorid),
        productid: text(raw.productid),
      },
    };
  }
  if (kind === 'proxy') {
    const bind = text(raw.bind) || 'host';
    const nat = bind === 'instance' ? '' : text(raw.nat);
    const listenType = text(raw.listenType) || 'tcp';
    return {
      ...base,
      kind,
      deviceType: 'proxy',
      bare: item?.bare ?? {},
      fields: {
        bind,
        nat,
        listenType,
        listenAddr: text(raw.listenAddr),
        listenPort: text(raw.listenPort),
        connectType: nat === 'true' ? listenType : text(raw.connectType) || 'tcp',
        connectAddr: text(raw.connectAddr),
        connectPort: text(raw.connectPort),
      },
    };
  }

  const deviceType = text(raw.deviceType) || 'usb';
  if (!(OTHER_DEVICE_TYPES as readonly string[]).includes(deviceType)) {
    return { ...(item as ConfigDeviceFormItem), name };
  }
  const fields: Record<string, string> = {};
  for (const key of OTHER_DEVICE_FIELDS[deviceType] ?? []) fields[key] = text(raw[`field_${key}`]);
  const resetBare = item && item.deviceType !== deviceType;
  return {
    ...base,
    kind,
    deviceType,
    bare: resetBare ? {} : (item?.bare ?? {}),
    fields,
  };
}

export function DeviceFormModal({
  open,
  kind,
  item,
  devices,
  pools,
  networks,
  acls,
  onCancel,
  onSubmit,
}: DeviceFormModalProps) {
  const { t } = useTranslation();
  const [form] = Form.useForm<Record<string, unknown>>();
  const initialValues = useMemo(
    () => getInitialValues(kind, item, devices, pools, networks),
    [kind, item, devices, pools, networks],
  );
  const bind = Form.useWatch('bind', form);
  const nat = Form.useWatch('nat', form);
  const deviceType = text(Form.useWatch('deviceType', form)) || 'usb';
  const otherUnsupported =
    kind === 'other' &&
    item !== null &&
    !(OTHER_DEVICE_TYPES as readonly string[]).includes(item.deviceType);
  const otherFields = OTHER_DEVICE_FIELDS[otherUnsupported ? '' : deviceType] ?? [];
  const deviceYesNo = [
    { value: '', label: t('profileForm.common.deviceDefault') },
    { value: 'true', label: t('profileForm.common.yes') },
    { value: 'false', label: t('profileForm.common.no') },
  ];
  const allowDeny = [
    { value: '', label: t('profileForm.common.inherit') },
    { value: 'allow', label: t('profileForm.common.allow') },
    { value: 'deny', label: t('profileForm.common.deny') },
  ];
  const existingNames = devices
    .filter((device) => device.id !== item?.id)
    .map((device) => device.name);
  const managedNetworks = networks.filter((network) => network.managed);
  const hostInterfaces = networks
    .filter((network) => !network.managed && network.type !== 'loopback')
    .map((network) => ({ value: network.name, label: `${network.name} (${network.type})` }));
  const nictypeOptions = ['bridged', 'macvlan', 'p2p', 'physical', 'sriov', 'ipvlan', 'routed'].map(
    (value) => ({ value, label: value }),
  );

  const handleValuesChange = (changed: Record<string, unknown>) => {
    if (kind === 'proxy' && changed.bind === 'instance') form.setFieldValue('nat', '');
    if (kind === 'nic') {
      if ('network' in changed && text(changed.network)) {
        form.setFieldsValue({ parent: '', nictype: '' });
      }
      if ('parent' in changed && text(changed.parent)) {
        if (text(form.getFieldValue('network'))) {
          form.setFieldValue('network', undefined);
        }
        if (!text(form.getFieldValue('nictype'))) {
          form.setFieldValue('nictype', 'macvlan');
        }
      }
    }
    if (kind === 'other' && 'deviceType' in changed) {
      const cleared: Record<string, unknown> = {};
      for (const key of Object.keys(form.getFieldsValue())) {
        if (key.startsWith('field_')) cleared[key] = undefined;
      }
      form.setFieldsValue(cleared);
    }
  };

  const handleOk = async () => {
    let raw: Record<string, unknown>;
    try {
      raw = (await form.validateFields()) as Record<string, unknown>;
    } catch {
      return;
    }
    onSubmit(buildItem(kind, raw, item));
  };

  const nameRules = [
    { required: true, message: t('profileForm.device.nameRequired') },
    { max: 63, message: t('profileForm.device.nameInvalid') },
    { pattern: /^[A-Za-z0-9/\-:_.]+$/, message: t('profileForm.device.nameInvalid') },
    {
      validator: (_: unknown, value: string) =>
        value && existingNames.includes(value.trim())
          ? Promise.reject(new Error(t('profileForm.device.nameDuplicate')))
          : Promise.resolve(),
    },
  ];

  return (
    <Modal
      open={open}
      title={item ? t('profileForm.editDevice') : t('profileForm.addDevice')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      onOk={() => void handleOk()}
      onCancel={onCancel}
      destroyOnHidden
      width={660}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={initialValues}
        onValuesChange={handleValuesChange}
      >
        <div className="profile-field-grid">
          <Form.Item name="name" label={t('profileForm.device.name')} rules={nameRules}>
            <Input placeholder={t('profileForm.device.namePlaceholder')} />
          </Form.Item>

          {kind === 'disk' ? (
            <>
              <Form.Item
                name="path"
                label={t('profileForm.device.diskPath')}
                rules={[{ required: true, message: t('profileForm.device.diskPathRequired') }]}
              >
                <Input placeholder="/data" />
              </Form.Item>
              <Form.Item name="pool" label={t('profileForm.device.diskPool')}>
                <Select
                  allowClear
                  options={pools.map((pool) => ({ value: pool.name, label: pool.name }))}
                  placeholder={t('profileForm.common.optional')}
                />
              </Form.Item>
              <Form.Item
                name="source"
                label={t('profileForm.device.diskSource')}
                extra={t('profileForm.device.diskSourceHint')}
                rules={[
                  {
                    validator: (_: unknown, value: string) =>
                      text(value) || text(form.getFieldValue('pool'))
                        ? Promise.resolve()
                        : Promise.reject(new Error(t('profileForm.device.sourceOrPoolRequired'))),
                  },
                ]}
              >
                <Input placeholder={t('profileForm.device.diskSourcePlaceholder')} />
              </Form.Item>
              <Form.Item name="size" label={t('profileForm.device.diskSize')}>
                <Input placeholder="10GiB" />
              </Form.Item>
              {(
                [
                  ['readonly', 'diskReadonly'],
                  ['recursive', 'diskRecursive'],
                  ['required', 'diskRequired'],
                  ['shift', 'diskShift'],
                ] as const
              ).map(([name, labelKey]) => (
                <Form.Item key={name} name={name} label={t(`profileForm.device.${labelKey}`)}>
                  <Select options={deviceYesNo} />
                </Form.Item>
              ))}
              <Form.Item name="limitsRead" label={t('profileForm.device.diskLimitsRead')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Form.Item name="limitsWrite" label={t('profileForm.device.diskLimitsWrite')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
            </>
          ) : null}

          {kind === 'nic' ? (
            <>
              <Form.Item
                name="network"
                label={t('profileForm.device.network')}
                rules={[
                  {
                    validator: (_: unknown, value: string) =>
                      text(value) || text(form.getFieldValue('parent'))
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error(t('profileForm.device.networkOrParentRequired')),
                          ),
                  },
                ]}
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={managedNetworks.map((network) => ({
                    value: network.name,
                    label: `${network.name} (${network.type})`,
                  }))}
                  placeholder={t('profileForm.common.selectNetwork')}
                />
              </Form.Item>
              <Form.Item
                name="parent"
                label={t('profileForm.device.parent')}
                extra={t('profileForm.device.parentHint')}
              >
                <AutoComplete
                  allowClear
                  options={hostInterfaces}
                  filterOption={(input, option) =>
                    String(option?.value ?? '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                  placeholder={t('profileForm.device.parentPlaceholder')}
                />
              </Form.Item>
              <Form.Item
                name="nictype"
                label={t('profileForm.device.nictype')}
                extra={t('profileForm.device.nictypeHint')}
                dependencies={['network', 'parent']}
                rules={[
                  {
                    validator: (_: unknown, value: string) => {
                      const network = text(form.getFieldValue('network'));
                      const parent = text(form.getFieldValue('parent'));
                      if (parent && !network && !text(value)) {
                        return Promise.reject(new Error(t('profileForm.device.nictypeRequired')));
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <Select allowClear options={nictypeOptions} />
              </Form.Item>
              <Form.Item name="hwaddr" label={t('profileForm.device.hwaddr')}>
                <Input placeholder={t('profileForm.device.hwaddrPlaceholder')} />
              </Form.Item>
              <Form.Item name="ipv4" label={t('profileForm.device.ipv4')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Form.Item name="ipv6" label={t('profileForm.device.ipv6')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Form.Item name="acls" label={t('profileForm.device.acls')}>
                <Select
                  mode="tags"
                  options={acls.map((acl) => ({ value: acl.name, label: acl.name }))}
                  placeholder={t('profileForm.common.optional')}
                />
              </Form.Item>
              <Form.Item name="egress" label={t('profileForm.device.egressAction')}>
                <Select options={allowDeny} />
              </Form.Item>
              <Form.Item name="ingress" label={t('profileForm.device.ingressAction')}>
                <Select options={allowDeny} />
              </Form.Item>
            </>
          ) : null}

          {kind === 'gpu' ? (
            <>
              <Form.Item name="gputype" label={t('profileForm.device.gpuType')}>
                <Select
                  options={[
                    { value: 'physical', label: 'physical' },
                    { value: 'mdev', label: 'mdev' },
                    { value: 'mig', label: 'mig' },
                    { value: 'sriov', label: 'sriov' },
                  ]}
                />
              </Form.Item>
              <Form.Item name="id" label={t('profileForm.device.gpuId')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Form.Item name="pci" label={t('profileForm.device.pci')}>
                <Input placeholder="0000:01:00.0" />
              </Form.Item>
              <Form.Item name="vendorid" label={t('profileForm.device.vendorid')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Form.Item name="productid" label={t('profileForm.device.productid')}>
                <Input placeholder={t('profileForm.common.optional')} />
              </Form.Item>
              <Alert
                className="profile-field-wide"
                type="info"
                showIcon
                message={t('profileForm.device.gpuHint')}
              />
            </>
          ) : null}

          {kind === 'proxy' ? (
            <>
              <Form.Item name="bind" label={t('profileForm.device.bind')}>
                <Select
                  options={[
                    { value: 'host', label: t('profileForm.device.bindHost') },
                    { value: 'instance', label: t('profileForm.device.bindInstance') },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="nat"
                label={t('profileForm.device.nat')}
                extra={bind === 'instance' ? undefined : t('profileForm.device.natHint')}
              >
                <Select
                  disabled={bind === 'instance'}
                  options={[
                    { value: 'false', label: t('profileForm.common.disabled') },
                    { value: 'true', label: t('profileForm.common.enabled') },
                  ]}
                />
              </Form.Item>
              <div className="profile-field-wide">
                <div className="section-title">{t('profileForm.device.listen')}</div>
                <div className="proxy-address-row">
                  <Form.Item name="listenType" label={t('profileForm.device.proxyType')}>
                    <Select
                      options={[
                        { value: 'tcp', label: 'tcp' },
                        { value: 'udp', label: 'udp' },
                        { value: 'unix', label: 'unix' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    name="listenAddr"
                    label={t('profileForm.device.proxyAddress')}
                    rules={[
                      { required: true, message: t('profileForm.device.proxyListenRequired') },
                    ]}
                  >
                    <Input placeholder="0.0.0.0" />
                  </Form.Item>
                  <Form.Item name="listenPort" label={t('profileForm.device.proxyPort')}>
                    <Input placeholder="80" />
                  </Form.Item>
                </div>
              </div>
              <div className="profile-field-wide">
                <div className="section-title">{t('profileForm.device.connect')}</div>
                <div className="proxy-address-row">
                  <Form.Item name="connectType" label={t('profileForm.device.proxyType')}>
                    <Select
                      disabled={nat === 'true'}
                      options={[
                        { value: 'tcp', label: 'tcp' },
                        { value: 'udp', label: 'udp' },
                        { value: 'unix', label: 'unix' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    name="connectAddr"
                    label={t('profileForm.device.proxyAddress')}
                    rules={[
                      { required: true, message: t('profileForm.device.proxyConnectRequired') },
                    ]}
                  >
                    <Input placeholder="127.0.0.1" />
                  </Form.Item>
                  <Form.Item name="connectPort" label={t('profileForm.device.proxyPort')}>
                    <Input placeholder="8080" />
                  </Form.Item>
                </div>
              </div>
            </>
          ) : null}

          {kind === 'other' ? (
            <>
              {otherUnsupported ? (
                <Alert
                  className="profile-field-wide"
                  type="warning"
                  showIcon
                  message={t('profileForm.device.otherUnsupported', {
                    type: item?.deviceType ?? '',
                  })}
                />
              ) : (
                <Form.Item name="deviceType" label={t('profileForm.device.otherType')}>
                  <Select
                    options={OTHER_DEVICE_TYPES.map((type) => ({
                      value: type,
                      label: type,
                    }))}
                  />
                </Form.Item>
              )}
              {otherFields.map((key) =>
                OTHER_DEVICE_BOOL_KEYS.has(key) ? (
                  <Form.Item
                    key={key}
                    name={`field_${key}`}
                    label={t(`profileForm.deviceKeys.${key}`)}
                  >
                    <Select options={deviceYesNo} />
                  </Form.Item>
                ) : (
                  <Form.Item
                    key={key}
                    name={`field_${key}`}
                    label={t(`profileForm.deviceKeys.${key}`)}
                  >
                    <Input placeholder={t('profileForm.common.optional')} />
                  </Form.Item>
                ),
              )}
            </>
          ) : null}
        </div>
      </Form>
    </Modal>
  );
}
