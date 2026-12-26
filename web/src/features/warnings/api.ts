import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type { LxdWarning } from '@/shared/types/warning';

export async function fetchWarnings(project: string): Promise<LxdWarning[]> {
  const response = await incusRequest<LxdWarning[]>('/1.0/warnings', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function acknowledgeWarning(project: string, uuid: string): Promise<void> {
  const response = await incusRequest(`/1.0/warnings/${encodeURIComponent(uuid)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}
