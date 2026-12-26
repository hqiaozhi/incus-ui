import { ApiError, buildIncusUrl, incusRequest, UNAUTHORIZED_EVENT, type LxdEnvelope } from '@/lib/http';
import { settleOperation, waitForOperation } from '@/lib/operation';
import type { LxdImage, LxdImageAliasEntry } from '@/shared/types/image';
import type { LxdStorageVolume } from '@/shared/types/storage';
import { deleteVolume, fetchStoragePools, fetchVolumes } from '@/features/storage/api';

export interface PullImageInput {
  server: string;
  alias: string;
  imageType?: 'container' | 'virtual-machine';
}

export interface UpdateImageInput {
  description?: string;
  public: boolean;
  autoUpdate: boolean;
}

export interface RenameImageAliasInput {
  name: string;
  description?: string;
  target?: string;
}

export async function updateImage(
  project: string,
  fingerprint: string,
  image: { properties?: Record<string, string>; expires_at?: string; profiles?: string[] },
  input: UpdateImageInput,
): Promise<void> {
  const properties: Record<string, string> = { ...(image.properties ?? {}) };
  const description = input.description?.trim();
  if (description) {
    properties.description = description;
  } else {
    delete properties.description;
  }
  const response = await incusRequest(`/1.0/images/${encodeURIComponent(fingerprint)}`, {
    method: 'PUT',
    project,
    body: {
      public: input.public,
      auto_update: input.autoUpdate,
      properties,
      expires_at: image.expires_at ?? '',
      profiles: image.profiles ?? [],
    },
  });
  await settleOperation(response);
}

export async function renameImageAlias(
  project: string,
  oldName: string,
  input: RenameImageAliasInput,
): Promise<void> {
  const response = await incusRequest(`/1.0/images/aliases/${encodeURIComponent(oldName)}`, {
    method: 'POST',
    project,
    body: {
      name: input.name,
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
  });
  await settleOperation(response);
}

export function buildImageExportUrl(project: string, fingerprint: string): string {
  return buildIncusUrl(`/1.0/images/${encodeURIComponent(fingerprint)}/export`, { project });
}

export interface CreateImageAliasInput {
  name: string;
  target: string;
  description?: string;
}

export async function fetchImages(project: string): Promise<LxdImage[]> {
  const response = await incusRequest<LxdImage[]>('/1.0/images', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function deleteImage(project: string, fingerprint: string): Promise<void> {
  const response = await incusRequest(`/1.0/images/${encodeURIComponent(fingerprint)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export async function startPullImage(project: string, input: PullImageInput): Promise<string> {
  const response = await incusRequest('/1.0/images', {
    method: 'POST',
    project,
    body: {
      source: {
        type: 'image',
        mode: 'pull',
        alias: input.alias,
        server: input.server,
        protocol: 'simplestreams',
        ...(input.imageType ? { image_type: input.imageType } : {}),
      },
    },
  });
  return response.operation ?? '';
}

export async function pullImage(project: string, input: PullImageInput): Promise<void> {
  const operationUrl = await startPullImage(project, input);
  if (operationUrl) {
    await waitForOperation(operationUrl, 600_000);
  }
}

export async function fetchImageAliases(project: string): Promise<LxdImageAliasEntry[]> {
  const response = await incusRequest<LxdImageAliasEntry[]>('/1.0/images/aliases', {
    project,
    params: { recursion: 1 },
  });
  return response.metadata ?? [];
}

export async function createImageAlias(
  project: string,
  input: CreateImageAliasInput,
): Promise<void> {
  const response = await incusRequest('/1.0/images/aliases', {
    method: 'POST',
    project,
    body: {
      name: input.name,
      target: input.target,
      description: input.description?.trim() ?? '',
    },
  });
  await settleOperation(response);
}

export async function deleteImageAlias(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/images/aliases/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response);
}

export type UploadProgressHandler = (loaded: number, total: number) => void;

interface UploadOptions {
  body: XMLHttpRequestBodyInit;
  headers: Record<string, string>;
  onProgress?: UploadProgressHandler;
}

/** 使用 XMLHttpRequest 上传文件，以支持浏览器端上传进度回调。 */
function uploadWithProgress(url: string, options: UploadOptions): Promise<LxdEnvelope<unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.withCredentials = true;
    for (const [name, value] of Object.entries(options.headers)) {
      xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        options.onProgress?.(event.loaded, event.total);
      }
    };
    xhr.onerror = () => reject(new ApiError('Network error while uploading', 0));
    xhr.onload = () => {
      let envelope: LxdEnvelope<unknown> | null = null;
      try {
        envelope = JSON.parse(xhr.responseText) as LxdEnvelope<unknown>;
      } catch {
        // 非 JSON 响应按 HTTP 状态处理
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (envelope?.type === 'error') {
          reject(new ApiError(envelope.error || 'Operation failed', xhr.status));
          return;
        }
        resolve(
          envelope ?? {
            type: 'sync',
            status: 'Success',
            status_code: xhr.status,
            operation: '',
            error_code: 0,
            error: '',
            metadata: null,
          },
        );
        return;
      }
      if (xhr.status === 401) {
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
      reject(
        new ApiError(envelope?.error || xhr.statusText || `HTTP ${xhr.status}`, xhr.status),
      );
    };
    xhr.send(options.body);
  });
}

export interface ImportImageInput {
  /** 单文件镜像（tar/tar.gz/tar.xz 等） */
  file?: File | null;
  /** 拆分镜像的 metadata 文件 */
  metadataFile?: File | null;
  /** 拆分镜像的 rootfs 文件 */
  rootfsFile?: File | null;
  alias?: string;
  public: boolean;
}

export interface ImportImageResult {
  fingerprint: string | null;
}

/** 导入本地镜像文件；若填写了别名，导入成功后自动创建镜像别名。 */
export async function importImage(
  project: string,
  input: ImportImageInput,
  onProgress?: UploadProgressHandler,
): Promise<ImportImageResult> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Incus-public': String(input.public),
  };
  let body: XMLHttpRequestBodyInit;
  if (input.metadataFile && input.rootfsFile) {
    const form = new FormData();
    form.append('metadata', input.metadataFile);
    form.append('rootfs.img', input.rootfsFile);
    body = form;
  } else if (input.file) {
    headers['Content-Type'] = 'application/octet-stream';
    body = input.file;
  } else {
    throw new ApiError('No image file selected', 400);
  }

  const envelope = await uploadWithProgress(buildIncusUrl('/1.0/images', { project }), {
    body,
    headers,
    onProgress,
  });
  let fingerprint: string | null = null;
  if (envelope.operation) {
    const operation = await waitForOperation(envelope.operation, 600_000);
    const operationMetadata = operation?.metadata as Record<string, string> | undefined;
    fingerprint = operationMetadata?.fingerprint ?? operation?.resources?.images?.[0] ?? null;
  } else {
    const metadata = envelope.metadata as { fingerprint?: string } | null;
    fingerprint = metadata?.fingerprint ?? null;
  }

  const alias = input.alias?.trim();
  if (alias) {
    if (!fingerprint) {
      throw new ApiError('Imported image fingerprint is unavailable for alias creation', 500);
    }
    await createImageAlias(project, { name: alias, target: fingerprint });
  }
  return { fingerprint };
}

export interface UploadIsoInput {
  pool: string;
  name: string;
  file: File;
}

/** 上传 ISO 到指定存储池（以 content_type=iso 的自定义卷保存）。 */
export async function uploadIso(
  project: string,
  input: UploadIsoInput,
  onProgress?: UploadProgressHandler,
): Promise<void> {
  const envelope = await uploadWithProgress(
    buildIncusUrl(`/1.0/storage-pools/${encodeURIComponent(input.pool)}/volumes/custom`, {
      project,
    }),
    {
      body: input.file,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/octet-stream',
        'X-Incus-name': input.name,
        'X-Incus-type': 'iso',
      },
      onProgress,
    },
  );
  if (envelope.operation) {
    await waitForOperation(envelope.operation, 600_000);
  }
}

export interface IsoVolume extends LxdStorageVolume {
  pool: string;
}

/** 汇总所有存储池中的 ISO 自定义卷。 */
export async function fetchIsoVolumes(project: string): Promise<IsoVolume[]> {
  const pools = await fetchStoragePools(project);
  const groups = await Promise.all(
    pools.map(async (pool) => {
      const volumes = await fetchVolumes(project, pool.name);
      return volumes
        .filter((volume) => volume.content_type === 'iso')
        .map((volume) => ({ ...volume, pool: volume.pool || pool.name }));
    }),
  );
  return groups.flat();
}

export async function deleteIsoVolume(
  project: string,
  pool: string,
  name: string,
): Promise<void> {
  await deleteVolume(project, pool, 'custom', name);
}
