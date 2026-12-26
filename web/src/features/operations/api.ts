import { incusRequest } from '@/lib/http';
import type { LxdOperationList } from '@/shared/types/operation';

export async function fetchOperations(project: string): Promise<LxdOperationList> {
  const response = await incusRequest<LxdOperationList>('/1.0/operations', {
    project,
    params: { recursion: 1 },
  });
  const metadata = response.metadata ?? {};
  return {
    running: metadata.running ?? [],
    success: metadata.success ?? [],
    failure: metadata.failure ?? [],
  };
}

export async function cancelOperation(id: string): Promise<void> {
  await incusRequest(`/1.0/operations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
