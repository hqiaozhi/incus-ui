import { useTranslation } from 'react-i18next';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';
import type { LxdNetworkAcl, LxdNetworkAclRule } from '@/shared/types/network';

function RuleList({ rules }: { rules: LxdNetworkAclRule[] }) {
  const { t } = useTranslation();
  if (rules.length === 0) {
    return <span className="page-subtitle">{t('networks.aclNoRules')}</span>;
  }
  return (
    <div className="address-list">
      {rules.map((rule, index) => (
        <span key={index} className="mono">
          {[
            rule.action,
            rule.state,
            rule.protocol,
            rule.source,
            rule.destination,
            rule.destination_port,
          ]
            .filter(Boolean)
            .join(' ')}
        </span>
      ))}
    </div>
  );
}

export function AclDetails({ acl }: { acl: LxdNetworkAcl }) {
  const { t } = useTranslation();
  const hasConfig = Object.keys(acl.config ?? {}).length > 0;

  return (
    <div className="detail-stack">
      {acl.description ? <span className="page-subtitle">{acl.description}</span> : null}
      <div className="overview-columns">
        <div>
          <h4 className="section-title">{t('networks.aclIngress')}</h4>
          <RuleList rules={acl.ingress ?? []} />
        </div>
        <div>
          <h4 className="section-title">{t('networks.aclEgress')}</h4>
          <RuleList rules={acl.egress ?? []} />
        </div>
      </div>
      {hasConfig ? (
        <div>
          <h4 className="section-title">{t('networks.config')}</h4>
          <ConfigKeyValues config={acl.config} emptyText={t('networks.noConfig')} />
        </div>
      ) : null}
    </div>
  );
}
