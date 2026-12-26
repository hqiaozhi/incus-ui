import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdCertificate, LxdCertificateType } from '@/shared/types/certificate';

import { pemToBase64 } from './pem';

export interface AddCertificateInput {
  name: string;
  type: LxdCertificateType;
  description?: string;
  restricted: boolean;
  projects?: string[];
  certificate: string;
}

export async function fetchCertificates(): Promise<LxdCertificate[]> {
  const response = await incusRequest<LxdCertificate[]>('/1.0/certificates', {
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function addCertificate(input: AddCertificateInput): Promise<void> {
  const response = await incusRequest('/1.0/certificates', {
    method: 'POST',
    body: {
      name: input.name,
      type: input.type,
      description: input.description?.trim() ?? '',
      restricted: input.restricted,
      projects: input.restricted ? (input.projects ?? []) : [],
      certificate: pemToBase64(input.certificate),
    },
  });
  await settleOperation(response);
}

export async function deleteCertificate(fingerprint: string): Promise<void> {
  const response = await incusRequest(`/1.0/certificates/${encodeURIComponent(fingerprint)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}
