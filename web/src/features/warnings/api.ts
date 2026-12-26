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

/** 更新告警状态（acknowledged / resolved）。 */
export async function updateWarningStatus(
  project: string,
  uuid: string,
  status: 'acknowledged' | 'resolved',
): Promise<void> {
  const response = await incusRequest(`/1.0/warnings/${encodeURIComponent(uuid)}`, {
    method: 'PUT',
    project,
    body: { status },
  });
  await settleOperation(response);
}

/** 删除告警记录。 */
export async function deleteWarning(project: string, uuid: string): Promise<void> {
  const response = await incusRequest(`/1.0/warnings/${encodeURIComponent(uuid)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}
