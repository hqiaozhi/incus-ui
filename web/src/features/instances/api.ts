import {
  ApiError,
  authenticatedFetch,
  buildIncusUrl,
  incusRequest,
  refreshAccessToken,
  UNAUTHORIZED_EVENT,
  type LxdEnvelope,
} from '@/lib/http';
import { settleOperation } from '@/lib/operation';
import type {
  LxdInstance,
  LxdInstanceAction,
  LxdInstanceBackup,
  LxdInstanceSnapshot,
} from '@/shared/types/instance';

export interface CreateInstanceInput {
  name: string;
  type: 'container' | 'virtual-machine';
  description?: string;
  profiles: string[];
  config: Record<string, string>;
  devices: Record<string, Record<string, string>>;
  source?: { type: 'image'; fingerprint: string };
}

export interface UpdateInstanceInput {
  name?: string;
  description?: string;
  type?: 'container' | 'virtual-machine';
  profiles?: string[];
  config?: Record<string, string>;
  devices?: Record<string, Record<string, string>>;
  ephemeral?: boolean;
  stateful?: boolean;
  architecture?: string;
  [key: string]: unknown;
}

export interface CreateBackupInput {
  name: string;
  instanceOnly: boolean;
  optimizedStorage: boolean;
}

export async function fetchInstances(project: string): Promise<LxdInstance[]> {
  const response = await incusRequest<LxdInstance[]>('/1.0/instances', {
    project,
    params: { recursion: 2 },
  });
  return response.metadata ?? [];
}

export async function fetchInstance(project: string, name: string): Promise<LxdInstance> {
  const response = await incusRequest<LxdInstance>(`/1.0/instances/${encodeURIComponent(name)}`, {
    project,
    params: { recursion: 2 },
  });
  return { ...response.metadata, etag: response.etag ?? response.metadata.etag };
}

export async function createInstance(project: string, input: CreateInstanceInput): Promise<void> {
  const response = await incusRequest('/1.0/instances', {
    method: 'POST',
    project,
    body: input,
  });
  await settleOperation(response, 180_000);
}

export async function updateInstance(
  project: string,
  name: string,
  payload: UpdateInstanceInput,
  etag?: string,
): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}`, {
    method: 'PUT',
    project,
    body: payload,
    headers: etag ? { 'If-Match': etag } : undefined,
  });
  await settleOperation(response, 120_000);
}

export interface InstanceActionOptions {
  force?: boolean;
  stateful?: boolean;
  timeout?: number;
}

export async function instanceAction(
  project: string,
  name: string,
  action: LxdInstanceAction,
  options: InstanceActionOptions = {},
): Promise<void> {
  // Incus 的实例状态变更接口只接受 PUT，POST 会返回 501 Not Implemented。
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}/state`, {
    method: 'PUT',
    project,
    body: {
      action,
      timeout: options.timeout ?? 30,
      stateful: options.stateful ?? false,
      force: options.force ?? false,
    },
  });
  await settleOperation(response, 120_000);
}

export async function deleteInstance(project: string, name: string): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    project,
  });
  await settleOperation(response, 120_000);
}

export async function fetchSnapshots(
  project: string,
  name: string,
): Promise<LxdInstanceSnapshot[]> {
  const response = await incusRequest<LxdInstanceSnapshot[]>(
    `/1.0/instances/${encodeURIComponent(name)}/snapshots`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
  stateful: boolean,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots`,
    { method: 'POST', project, body: { name: snapshotName, stateful } },
  );
  await settleOperation(response, 120_000);
}

export async function deleteSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response, 60_000);
}

export async function restoreSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
): Promise<void> {
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(instanceName)}`, {
    method: 'PUT',
    project,
    body: { restore: snapshotName, stateful: false },
  });
  await settleOperation(response, 180_000);
}

export async function renameSnapshot(
  project: string,
  instanceName: string,
  snapshotName: string,
  newName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/snapshots/${encodeURIComponent(snapshotName)}`,
    { method: 'POST', project, body: { name: newName } },
  );
  await settleOperation(response, 60_000);
}

export async function fetchBackups(
  project: string,
  instanceName: string,
): Promise<LxdInstanceBackup[]> {
  const response = await incusRequest<LxdInstanceBackup[]>(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups`,
    { project, params: { recursion: 1 } },
  );
  return response.metadata ?? [];
}

export async function createBackup(
  project: string,
  instanceName: string,
  input: CreateBackupInput,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups`,
    {
      method: 'POST',
      project,
      body: {
        name: input.name,
        instance_only: input.instanceOnly,
        optimized_storage: input.optimizedStorage,
      },
    },
  );
  await settleOperation(response, 600_000);
}

export async function deleteBackup(
  project: string,
  instanceName: string,
  backupName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups/${encodeURIComponent(backupName)}`,
    { method: 'DELETE', project },
  );
  await settleOperation(response, 120_000);
}

export async function renameBackup(
  project: string,
  instanceName: string,
  backupName: string,
  newName: string,
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups/${encodeURIComponent(backupName)}`,
    { method: 'POST', project, body: { name: newName } },
  );
  await settleOperation(response, 120_000);
}

/** 生成备份导出下载地址（GET /1.0/instances/{name}/backups/{backup}/export）。 */
export function buildBackupExportUrl(
  project: string,
  instanceName: string,
  backupName: string,
): string {
  return buildIncusUrl(
    `/1.0/instances/${encodeURIComponent(instanceName)}/backups/${encodeURIComponent(backupName)}/export`,
    { project },
  );
}

export interface CopyInstanceInput {
  name: string;
  targetProject?: string;
}

export interface MoveInstanceInput {
  name?: string;
  targetProject?: string;
  targetPool?: string;
}

export interface PublishInstanceImageInput {
  alias?: string;
  description?: string;
  public?: boolean;
}

/** 复制实例到指定名称（可跨项目）。 */
export async function copyInstance(
  project: string,
  sourceName: string,
  input: CopyInstanceInput,
): Promise<void> {
  const targetProject = input.targetProject?.trim() || project;
  const response = await incusRequest('/1.0/instances', {
    method: 'POST',
    project: targetProject,
    body: {
      name: input.name.trim(),
      source: {
        type: 'copy',
        source: sourceName,
        project,
      },
    },
  });
  await settleOperation(response, 600_000);
}

/** 重命名/移动实例到新名称、目标项目或目标存储池。 */
export async function moveInstance(
  project: string,
  name: string,
  input: MoveInstanceInput,
): Promise<void> {
  const body: Record<string, unknown> = {
    name: input.name?.trim() || name,
  };
  if (input.targetProject && input.targetProject !== project) {
    body.project = input.targetProject;
  }
  if (input.targetPool?.trim()) {
    body.pool = input.targetPool.trim();
  }
  const response = await incusRequest(`/1.0/instances/${encodeURIComponent(name)}`, {
    method: 'POST',
    project,
    body,
  });
  await settleOperation(response, 600_000);
}

/** 将实例发布为本地镜像。 */
export async function publishInstanceImage(
  project: string,
  instanceName: string,
  input: PublishInstanceImageInput,
): Promise<void> {
  const description = input.description?.trim();
  const properties: Record<string, string> = {};
  if (description) {
    properties.description = description;
  }
  const aliases = input.alias?.trim()
    ? [{ name: input.alias.trim(), description: description ?? '' }]
    : undefined;
  const response = await incusRequest('/1.0/images', {
    method: 'POST',
    project,
    body: {
      public: input.public ?? false,
      properties,
      aliases,
      source: {
        type: 'instance',
        name: instanceName,
        project,
      },
    },
  });
  await settleOperation(response, 600_000);
}

/** 使用本地镜像重建实例（会清空实例现有数据）。 */
export async function rebuildInstance(
  project: string,
  instanceName: string,
  source: { fingerprint: string },
): Promise<void> {
  const response = await incusRequest(
    `/1.0/instances/${encodeURIComponent(instanceName)}/rebuild`,
    {
      method: 'POST',
      project,
      body: {
        source: {
          type: 'image',
          fingerprint: source.fingerprint,
          project,
        },
      },
    },
  );
  await settleOperation(response, 600_000);
}

export interface ImportInstanceBackupInput {
  file: File;
  name?: string;
  pool?: string;
}

/** 上传备份压缩包并导入为新实例。 */
export function importInstanceBackup(
  project: string,
  input: ImportInstanceBackupInput,
  onProgress?: (loaded: number, total: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const send = (retried: boolean) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', buildIncusUrl('/1.0/instances', { project }));
      xhr.withCredentials = true;
      if (input.name?.trim()) {
        xhr.setRequestHeader('X-Incus-name', input.name.trim());
      }
      if (input.pool?.trim()) {
        xhr.setRequestHeader('X-Incus-pool', input.pool.trim());
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress?.(event.loaded, event.total);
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
        if (xhr.status === 401 && !retried) {
          void refreshAccessToken().then((refreshed) => {
            if (refreshed) {
              send(true);
              return;
            }
            window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
            reject(new ApiError(envelope?.error || 'unauthorized', 401));
          });
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          if (xhr.status === 401) {
            window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
          }
          reject(
            new ApiError(envelope?.error || xhr.statusText || `HTTP ${xhr.status}`, xhr.status),
          );
          return;
        }
        if (envelope?.type === 'error') {
          reject(new ApiError(envelope.error || 'Operation failed', xhr.status));
          return;
        }
        const settled = envelope ?? {
          type: 'sync' as const,
          status: 'Success',
          status_code: xhr.status,
          operation: '',
          error_code: 0,
          error: '',
          metadata: null,
        };
        settleOperation(settled, 600_000).then(() => resolve(), reject);
      };
      xhr.send(input.file);
    };
    send(false);
  });
}

/** 生成实例文件下载地址（GET /1.0/instances/{name}/files?path=...）。 */
export function buildInstanceFileUrl(
  project: string,
  instanceName: string,
  filePath: string,
): string {
  return buildIncusUrl(`/1.0/instances/${encodeURIComponent(instanceName)}/files`, {
    project,
    params: { path: filePath },
  });
}

async function instanceFileFetch(
  project: string,
  instanceName: string,
  filePath: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = buildInstanceFileUrl(project, instanceName, filePath);
  const response = await authenticatedFetch(url, init);
  if (!response.ok) {
    let message = response.statusText || `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === 'string' && payload.error) {
        message = payload.error;
      }
    } catch {
      // 非 JSON 错误体时忽略
    }
    throw new ApiError(message, response.status);
  }
  return response;
}

/** 列出实例目录下的文件名列表。 */
export async function listInstanceDirectory(
  project: string,
  instanceName: string,
  dirPath: string,
): Promise<string[]> {
  const response = await instanceFileFetch(project, instanceName, dirPath);
  const text = await response.text();
  try {
    const payload = JSON.parse(text) as { metadata?: unknown };
    if (Array.isArray(payload.metadata)) {
      return payload.metadata.filter((entry): entry is string => typeof entry === 'string');
    }
  } catch {
    // 非目录响应
  }
  throw new ApiError('所选路径不是目录', 400);
}

export type InstancePathType = 'directory' | 'file' | 'symlink';

export interface InstanceFileMetadata {
  type: InstancePathType;
  mode: string | null;
  uid: string | null;
  gid: string | null;
  modified: string | null;
  target: string | null;
}

/** 读取实例路径元数据（Incus HEAD 返回的 X-Incus-* 响应头）。 */
export async function getInstanceFileMetadata(
  project: string,
  instanceName: string,
  filePath: string,
): Promise<InstanceFileMetadata> {
  const response = await instanceFileFetch(project, instanceName, filePath, {
    method: 'HEAD',
  });
  const incusType = response.headers.get('x-incus-type')?.toLowerCase();
  const contentType = response.headers.get('content-type') ?? '';
  const metadata: InstanceFileMetadata = {
    type:
      incusType === 'directory' || incusType === 'file' || incusType === 'symlink'
        ? incusType
        : contentType.includes('application/json')
          ? 'directory'
          : 'file',
    mode: response.headers.get('x-incus-mode'),
    uid: response.headers.get('x-incus-uid'),
    gid: response.headers.get('x-incus-gid'),
    modified: response.headers.get('x-incus-modified'),
    target: response.headers.get('x-incus-target'),
  };
  await response.body?.cancel().catch(() => undefined);
  return metadata;
}

/** 读取实例软连接指向的目标路径（Incus 返回解析后的绝对路径）。 */
export async function readInstanceSymlinkTarget(
  project: string,
  instanceName: string,
  linkPath: string,
): Promise<string> {
  const response = await instanceFileFetch(project, instanceName, linkPath);
  const target = (await response.text()).trim();
  if (!target) {
    throw new ApiError('Symlink target is empty', 400);
  }
  return target;
}

/** 在实例内创建软连接。 */
export async function createInstanceSymlink(
  project: string,
  instanceName: string,
  linkPath: string,
  target: string,
): Promise<void> {
  await instanceFileFetch(project, instanceName, linkPath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Incus-type': 'symlink',
      'X-Incus-write': 'overwrite',
    },
    body: target,
  });
}

/** 读取实例文件内容（文本文件返回可读文本，二进制返回 null）。 */
export interface InstanceFileContent {
  size: number;
  text: string | null;
  blob: Blob;
}

export async function readInstanceFile(
  project: string,
  instanceName: string,
  filePath: string,
): Promise<InstanceFileContent> {
  const response = await instanceFileFetch(project, instanceName, filePath);
  const blob = await response.blob();
  if (blob.size > 256 * 1024) {
    return { size: blob.size, text: null, blob };
  }
  const text = await blob.text();
  const isText = !text.includes('\u0000');
  return { size: blob.size, text: isText ? text : null, blob };
}

/** 在实例内创建目录。 */
export async function createInstanceDirectory(
  project: string,
  instanceName: string,
  dirPath: string,
): Promise<void> {
  await instanceFileFetch(project, instanceName, dirPath, {
    method: 'POST',
    headers: { 'X-Incus-type': 'directory' },
  });
}

/** 上传文件到实例指定路径。 */
export async function uploadInstanceFile(
  project: string,
  instanceName: string,
  filePath: string,
  file: File | Blob,
): Promise<void> {
  await instanceFileFetch(project, instanceName, filePath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Incus-type': 'file',
      'X-Incus-mode': '0644',
      'X-Incus-uid': '0',
      'X-Incus-gid': '0',
    },
    body: file,
  });
}

/** 删除实例内的文件或目录。 */
export async function deleteInstanceFile(
  project: string,
  instanceName: string,
  filePath: string,
): Promise<void> {
  await instanceFileFetch(project, instanceName, filePath, { method: 'DELETE' });
}

export interface OperationSocketInfo {
  operation: string;
  fds: Record<string, string>;
}

interface OperationSocketEnvelope {
  metadata?: {
    fds?: Record<string, string>;
  };
}

async function startInstanceSocket(
  project: string,
  instanceName: string,
  path: string,
  body: Record<string, unknown>,
): Promise<OperationSocketInfo> {
  const response = await incusRequest<OperationSocketEnvelope>(
    `/1.0/instances/${encodeURIComponent(instanceName)}${path}`,
    {
      method: 'POST',
      project,
      params: { wait: 10 },
      body,
    },
  );
  const fds = response.metadata?.metadata?.fds ?? {};
  if (!response.operation || Object.keys(fds).length === 0) {
    throw new ApiError('Incus did not return websocket secrets', 500);
  }
  return { operation: response.operation, fds };
}

export interface InstanceExecInput {
  command: string[];
  environment: Record<string, string>;
  interactive: boolean;
}

/** 在实例内执行命令（交互式终端会创建 PTY 并返回 WebSocket 密钥）。 */
export async function connectInstanceExec(
  project: string,
  instanceName: string,
  input: InstanceExecInput,
): Promise<OperationSocketInfo> {
  return startInstanceSocket(project, instanceName, '/exec', {
    command: input.command,
    'wait-for-websocket': true,
    interactive: input.interactive,
    environment: input.environment,
  });
}

/** 连接实例文本控制台（force 为 true 时接管已有控制台会话）。 */
export async function connectInstanceConsole(
  project: string,
  instanceName: string,
  force: boolean,
): Promise<OperationSocketInfo> {
  return startInstanceSocket(project, instanceName, '/console', {
    'wait-for-websocket': true,
    type: 'console',
    force,
  });
}

/** 读取实例控制台当前缓冲区文本（非 JSON 信封）。 */
export async function fetchInstanceConsoleBuffer(
  project: string,
  instanceName: string,
): Promise<string> {
  const url = buildIncusUrl(`/1.0/instances/${encodeURIComponent(instanceName)}/console`, {
    project,
  });
  const response = await authenticatedFetch(url);
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(text || response.statusText || `HTTP ${response.status}`, response.status);
  }
  const text = await response.text();
  if (text.startsWith('{')) {
    try {
      const payload = JSON.parse(text) as { metadata?: unknown };
      if (typeof payload.metadata === 'string') {
        return payload.metadata;
      }
    } catch {
      // 非 JSON 时按原始文本返回
    }
  }
  return text;
}

export async function fetchInstanceLogs(project: string, instanceName: string): Promise<string[]> {
  const response = await incusRequest<string[]>(
    `/1.0/instances/${encodeURIComponent(instanceName)}/logs`,
    { project },
  );
  return response.metadata ?? [];
}

/** 日志文件接口返回纯文本，不是 JSON 信封。 */
export async function fetchInstanceLog(
  project: string,
  instanceName: string,
  filename: string,
): Promise<string> {
  const url = buildIncusUrl(
    `/1.0/instances/${encodeURIComponent(instanceName)}/logs/${encodeURIComponent(filename)}`,
    { project },
  );
  const response = await authenticatedFetch(url);
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(text || response.statusText || `HTTP ${response.status}`, response.status);
  }
  return response.text();
}
