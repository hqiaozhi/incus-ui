import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { App, Button, Form, Input, Modal, Select } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { LxdNetworkAcl, LxdNetworkAclRule } from '@/shared/types/network';

import { useProjectContext } from '../../projects/projectContext';
import { useUpdateNetworkAcl } from '../queries';

interface EditNetworkAclModalProps {
  acl: LxdNetworkAcl;
  onClose: () => void;
}

interface RuleFormValues {
  action?: 'allow' | 'reject' | 'drop';
  state?: 'enabled' | 'disabled' | 'logged';
  protocol?: 'any' | 'tcp' | 'udp' | 'icmp4' | 'icmp6';
  source?: string;
  destination?: string;
  source_port?: string;
  destination_port?: string;
  description?: string;
}

interface AclFormValues {
  description?: string;
  ingress: RuleFormValues[];
  egress: RuleFormValues[];
}

function rulesToForm(rules: LxdNetworkAclRule[] | undefined): RuleFormValues[] {
  return (rules ?? []).map((rule) => ({
    action: rule.action,
    state: rule.state ?? 'enabled',
    protocol: rule.protocol ?? 'any',
    source: rule.source ?? '',
    destination: rule.destination ?? '',
    source_port: rule.source_port ?? '',
    destination_port: rule.destination_port ?? '',
    description: rule.description ?? '',
  }));
}

function formToRules(rules: RuleFormValues[] | undefined): LxdNetworkAclRule[] {
  return (rules ?? []).map((rule) => {
    const entry: LxdNetworkAclRule = {
      action: rule.action ?? 'allow',
      state: rule.state ?? 'enabled',
    };
    if (rule.protocol && rule.protocol !== 'any') {
      entry.protocol = rule.protocol;
    }
    if (rule.source?.trim()) {
      entry.source = rule.source.trim();
    }
    if (rule.destination?.trim()) {
      entry.destination = rule.destination.trim();
    }
    if (rule.source_port?.trim()) {
      entry.source_port = rule.source_port.trim();
    }
    if (rule.destination_port?.trim()) {
      entry.destination_port = rule.destination_port.trim();
    }
    if (rule.description?.trim()) {
      entry.description = rule.description.trim();
    }
    return entry;
  });
}

interface AclRuleSectionProps {
  name: 'ingress' | 'egress';
  label: string;
}

function AclRuleSection({ name, label }: AclRuleSectionProps) {
  const { t } = useTranslation();
  const actionOptions = [
    { value: 'allow', label: t('networks.aclActionAllow') },
    { value: 'reject', label: t('networks.aclActionReject') },
    { value: 'drop', label: t('networks.aclActionDrop') },
  ];
  const stateOptions = [
    { value: 'enabled', label: t('networks.aclStateEnabled') },
    { value: 'disabled', label: t('networks.aclStateDisabled') },
    { value: 'logged', label: t('networks.aclStateLogged') },
  ];
  const protocolOptions = [
    { value: 'any', label: t('networks.aclProtocolAny') },
    { value: 'tcp', label: 'TCP' },
    { value: 'udp', label: 'UDP' },
    { value: 'icmp4', label: 'ICMPv4' },
    { value: 'icmp6', label: 'ICMPv6' },
  ];

  return (
    <div className="acl-rule-section">
      <div className="acl-rule-section-title">{label}</div>
      <Form.List name={name}>
        {(fields, { add, remove }) => (
          <div className="acl-rule-list">
            {fields.map((field) => (
              <div key={field.key} className="acl-rule-item">
                <div className="acl-rule-head">
                  <Form.Item
                    name={[field.name, 'action']}
                    rules={[{ required: true, message: t('networks.aclRuleActionRequired') }]}
                    style={{ marginBottom: 0, width: 120 }}
                  >
                    <Select options={actionOptions} />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'state']}
                    style={{ marginBottom: 0, width: 120 }}
                  >
                    <Select options={stateOptions} />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'protocol']}
                    style={{ marginBottom: 0, width: 130 }}
                  >
                    <Select options={protocolOptions} />
                  </Form.Item>
                  <div className="acl-rule-spacer" />
                  <Button
                    size="small"
                    danger
                    type="text"
                    icon={<DeleteOutlined />}
                    aria-label={t('common.delete')}
                    onClick={() => remove(field.name)}
                  />
                </div>
                <div className="acl-rule-grid">
                  <Form.Item name={[field.name, 'source']} style={{ marginBottom: 0 }}>
                    <Input placeholder={t('networks.aclRuleSourcePlaceholder')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'destination']} style={{ marginBottom: 0 }}>
                    <Input placeholder={t('networks.aclRuleDestinationPlaceholder')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'source_port']} style={{ marginBottom: 0 }}>
                    <Input placeholder={t('networks.aclRuleSourcePortPlaceholder')} />
                  </Form.Item>
                  <Form.Item name={[field.name, 'destination_port']} style={{ marginBottom: 0 }}>
                    <Input placeholder={t('networks.aclRuleDestinationPortPlaceholder')} />
                  </Form.Item>
                  <Form.Item
                    name={[field.name, 'description']}
                    style={{ marginBottom: 0, gridColumn: '1 / -1' }}
                  >
                    <Input placeholder={t('networks.aclRuleDescriptionPlaceholder')} />
                  </Form.Item>
                </div>
              </div>
            ))}
            <Button
              size="small"
              icon={<PlusOutlined />}
              onClick={() => add({ action: 'allow', state: 'enabled', protocol: 'any' })}
            >
              {t('networks.aclRuleAdd')}
            </Button>
          </div>
        )}
      </Form.List>
    </div>
  );
}

export function EditNetworkAclModal({ acl, onClose }: EditNetworkAclModalProps) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { project } = useProjectContext();
  const [form] = Form.useForm<AclFormValues>();
  const updateMutation = useUpdateNetworkAcl(project);

  const handleSave = async () => {
    const values = await form.validateFields();
    try {
      await updateMutation.mutateAsync({
        name: acl.name,
        input: {
          description: values.description,
          config: acl.config ?? {},
          ingress: formToRules(values.ingress),
          egress: formToRules(values.egress),
        },
      });
      message.success(t('networks.aclUpdateSuccess'));
      onClose();
    } catch (error) {
      message.error(describeError(error, t, 'common.operationFailed'));
    }
  };

  return (
    <Modal
      open
      width={720}
      title={t('networks.aclEditTitle')}
      okText={t('common.save')}
      cancelText={t('common.cancel')}
      confirmLoading={updateMutation.isPending}
      onOk={() => void handleSave()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form<AclFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        className="modal-form"
        initialValues={{
          description: acl.description ?? '',
          ingress: rulesToForm(acl.ingress),
          egress: rulesToForm(acl.egress),
        }}
      >
        <Form.Item label={t('networks.aclName')}>
          <Input value={acl.name} disabled />
        </Form.Item>
        <Form.Item name="description" label={t('networks.aclDescription')}>
          <Input placeholder={t('networks.aclDescriptionPlaceholder')} />
        </Form.Item>
        <AclRuleSection name="ingress" label={t('networks.aclIngress')} />
        <AclRuleSection name="egress" label={t('networks.aclEgress')} />
      </Form>
    </Modal>
  );
}
