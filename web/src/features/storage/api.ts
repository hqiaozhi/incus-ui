import { incusRequest } from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdStorageBucket,
  LxdStorageBucketKey,
  LxdStoragePool,
  LxdStoragePoolResources,
  LxdStorageVolume,
  LxdVolumeSnapshot,
} from '@/shared/types/storage';

export interface CreatePoolInput {
  name: string;
  driver: string;
  source?: string;
}

export interface CreateVolumeInput {
  name: string;
  contentType: 'filesystem' | 'block';
}

export interface CreateBucketInput {
  pool: string;
  name: string;
  description?: string;
}

export interface CreateBucketKeyInput {
  name: string;
  role: 'read-only' | 'read-write';
  description?: string;
}

export async function fetchStoragePools(project: string): Promise<LxdStoragePool[]> {
  const response = await incusRequest<LxdStoragePool[]>('/1.0/storage-pools', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function fetchStoragePool(project: string, pool: string): Promise<LxdStoragePool> {
  const response = await incusRequest<LxdStoragePool>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}`,
    { project },
  );
  return response.metadata;
}

/**
 * 读取存储池的空间与索引节点用量。
 * 单节点返回单个资源对象；集群按成员名返回映射，这里统一归一化为数组。
 */
export async function fetchStoragePoolResources(
  project: string,
  pool: string,
): Promise<LxdStoragePoolResources[]> {
  const response = await incusRequest<
    | LxdStoragePoolResources
    | LxdStoragePoolResources[]
    | Record<string, LxdStoragePoolResources>
  >(`/1.0/storage-pools/${encodeURIComponent(pool)}/resources`, { project });
  const metadata = response.metadata;
  if (!metadata) {
    return [];
  }
  if (Array.isArray(metadata)) {
    return metadata;
  }
  if ('space' in metadata || 'inodes' in metadata) {
    return [metadata as LxdStoragePoolResources];
  }
  return Object.entries(metadata as Record<string, LxdStoragePoolResources>).map(
    ([memberName, resources]) => ({ ...resources, memberName }),
  );
}

export async function createStoragePool(input: CreatePoolInput): Promise<void> {
  const config: Record<string, string> = {};
  if (input.source?.trim()) {
    config.source = input.source.trim();
  }
  const response = await incusRequest('/1.0/storage-pools', {
    method: 'POST',
    body: { name: input.name, driver: input.driver, config },
  });
  await settleOperation(response);
}

export async function deleteStoragePool(name: string): Promise<void> {
  const response = await incusRequest(`/1.0/storage-pools/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  await settleOperation(response);
}

export async function fetchVolumes(project: string, pool: string): Promise<LxdStorageVolume[]> {
  const response = await incusRequest<LxdStorageVolume[]>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createVolume(
  project: string,
  pool: string,
  input: CreateVolumeInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/storage-pools/${encodeURIComponent(pool)}/volumes`, {
    method: 'POST',
    project,
    body: {
      name: input.name,
      type: 'custom',
      content_type: input.contentType,
      config: {},
    },
  });
  await settleOperation(response);
}

export async function deleteVolume(
  project: string,
  pool: string,
  volumeType: string,
  name: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/${encodeURIComponent(volumeType)}/${encodeURIComponent(name)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}

/** 支持对象存储桶的存储驱动（与 Incus 保持一致）。 */
export const BUCKET_COMPATIBLE_DRIVERS = ['dir', 'btrfs', 'lvm', 'zfs', 'cephobject'];

export function isBucketCompatibleDriver(driver: string): boolean {
  return BUCKET_COMPATIBLE_DRIVERS.includes(driver);
}

export async function fetchBuckets(project: string, pool: string): Promise<LxdStorageBucket[]> {
  const response = await incusRequest<LxdStorageBucket[]>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets`,
    { project, params: { recursion: 1 } },
  );
  return (response.metadata ?? []).map((bucket) => ({ ...bucket, pool: bucket.pool || pool }));
}

export async function fetchAllBuckets(project: string): Promise<LxdStorageBucket[]> {
  const pools = await fetchStoragePools(project);
  const compatible = pools.filter((pool) => isBucketCompatibleDriver(pool.driver));
  const results = await Promise.all(compatible.map((pool) => fetchBuckets(project, pool.name)));
  return results.flat();
}

export async function createBucket(project: string, input: CreateBucketInput): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(input.pool)}/buckets`,
    {
      method: 'POST',
      project,
      body: {
        name: input.name,
        description: input.description?.trim() ?? '',
        config: {},
      },
    },
  );
  await settleOperation(response);
}

export async function deleteBucket(project: string, pool: string, bucket: string): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets/${encodeURIComponent(bucket)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}

export async function fetchBucketKeys(
  project: string,
  pool: string,
  bucket: string,
): Promise<LxdStorageBucketKey[]> {
  const response = await incusRequest<LxdStorageBucketKey[]>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets/${encodeURIComponent(bucket)}/keys`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createBucketKey(
  project: string,
  pool: string,
  bucket: string,
  input: CreateBucketKeyInput,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets/${encodeURIComponent(bucket)}/keys`,
    {
      method: 'POST',
      project,
      body: {
        name: input.name,
        role: input.role,
        description: input.description?.trim() ?? '',
      },
    },
  );
  await settleOperation(response);
}

export async function deleteBucketKey(
  project: string,
  pool: string,
  bucket: string,
  key: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets/${encodeURIComponent(bucket)}/keys/${encodeURIComponent(key)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response);
}

/** 卷快照列表返回的名称形如 "volume/snap"，展示与删除时只保留快照部分。 */
export function snapshotShortName(fullName: string): string {
  const index = fullName.indexOf('/');
  return index === -1 ? fullName : fullName.slice(index + 1);
}

export async function fetchVolumeSnapshots(
  project: string,
  pool: string,
  volume: string,
): Promise<LxdVolumeSnapshot[]> {
  const response = await incusRequest<LxdVolumeSnapshot[]>(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(volume)}/snapshots`,
    { project, params: { recursion: 1 } },
  );
  return (response.metadata ?? []).map((snapshot) => ({
    ...snapshot,
    name: snapshotShortName(snapshot.name),
  }));
}

export async function createVolumeSnapshot(
  project: string,
  pool: string,
  volume: string,
  name: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(volume)}/snapshots`,
    { method: 'POST', project, body: { name } },
  );
  await settleOperation(response, 120_000);
}

export async function deleteVolumeSnapshot(
  project: string,
  pool: string,
  volume: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(volume)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response, 120_000);
}

export interface UpdateVolumeInput {
  description?: string;
  /** 容量上限（如 10GiB）；留空表示移除限制。 */
  size?: string;
}

/** 更新自定义卷的描述与容量上限，保留其余已有配置项。 */
export async function updateVolume(
  project: string,
  pool: string,
  name: string,
  currentConfig: Record<string, string | number | boolean | undefined> | undefined,
  input: UpdateVolumeInput,
): Promise<void> {
  const config: Record<string, string> = {};
  for (const [key, value] of Object.entries(currentConfig ?? {})) {
    if (value !== undefined && value !== null) {
      config[key] = String(value);
    }
  }
  const size = input.size?.trim();
  if (size) {
    config.size = size;
  } else {
    delete config.size;
  }
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(name)}`,
    {
      method: 'PUT',
      project,
      body: { description: input.description?.trim() ?? '', config },
    },
  );
  await settleOperation(response, 120_000);
}

/** 将卷内容恢复为指定快照。 */
export async function restoreVolumeSnapshot(
  project: string,
  pool: string,
  volume: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(volume)}`,
    { method: 'PUT', project, body: { restore: snapshotName } },
  );
  await settleOperation(response, 120_000);
}

/** 重命名卷快照。 */
export async function renameVolumeSnapshot(
  project: string,
  pool: string,
  volume: string,
  snapshotName: string,
  newName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/volumes/custom/${encodeURIComponent(volume)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'POST', project, body: { name: newName } },
  );
  await settleOperation(response, 120_000);
}

export interface UpdatePoolInput {
  description?: string;
  config: Record<string, string>;
}

export async function updateStoragePool(name: string, input: UpdatePoolInput): Promise<void> {
  const response = await incusRequest(`/1.0/storage-pools/${encodeURIComponent(name)}`, {
    method: 'PUT',
    body: { description: input.description ?? '', config: input.config },
  });
  await settleOperation(response);
}

export interface UpdateBucketInput {
  description?: string;
  config: Record<string, string>;
}

export async function updateBucket(
  project: string,
  pool: string,
  bucket: string,
  input: UpdateBucketInput,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/storage-pools/${encodeURIComponent(pool)}/buckets/${encodeURIComponent(bucket)}`,
    {
      method: 'PUT',
      project,
      body: { description: input.description ?? '', config: input.config },
    },
  );
  await settleOperation(response);
}
