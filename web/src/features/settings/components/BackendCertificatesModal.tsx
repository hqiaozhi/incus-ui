import { Alert, Input, Modal, Spin } from 'antd';
import { useTranslation } from 'react-i18next';

import { describeError } from '@/lib/errors';
import type { BackendProfile } from '@/shared/types/app';

import { useBackendProfileCertificates } from '../queries';

interface BackendCertificatesModalProps {
  open: boolean;
  profile: BackendProfile | null;
  onClose: () => void;
}

export function BackendCertificatesModal({
  open,
  profile,
  onClose,
}: BackendCertificatesModalProps) {
  const { t } = useTranslation();
  const certificatesQuery = useBackendProfileCertificates(profile?.id, open && Boolean(profile));
  const data = certificatesQuery.data;

  return (
    <Modal
      open={open}
      title={
        profile
          ? t('certificates.certViewTitleWithUrl', { url: profile.backend_url })
          : t('certificates.certViewTitle')
      }
      width={720}
      footer={null}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="detail-stack">
        <Alert type="info" showIcon message={t('certificates.certViewHint')} />
        {certificatesQuery.isLoading ? (
          <div className="query-state">
            <Spin />
          </div>
        ) : certificatesQuery.isError ? (
          <Alert
            type="error"
            showIcon
            message={describeError(certificatesQuery.error, t, 'common.operationFailed')}
          />
        ) : data ? (
          <>
            <div>
              <div className="pem-label">{t('settings.clientCertPem')}</div>
              <Input.TextArea className="mono" readOnly value={data.client_cert_pem} rows={5} />
            </div>
            <div>
              <div className="pem-label">{t('settings.clientKeyPem')}</div>
              <Input.TextArea className="mono" readOnly value={data.client_key_pem} rows={5} />
            </div>
            <div>
              <div className="pem-label">{t('settings.serverCertPem')}</div>
              <Input.TextArea className="mono" readOnly value={data.server_cert_pem} rows={5} />
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
