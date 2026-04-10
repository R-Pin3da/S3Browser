// Shared types used across main and renderer processes

export interface Connection {
  id: string
  name: string
  region: string
  accessKeyId: string
  secretAccessKey: string // stored encrypted, sent as placeholder to renderer
  endpoint?: string // custom endpoint for S3-compatible services (MinIO, R2, etc.)
  pathStyle?: boolean // forcePathStyle - required for MinIO
  defaultBucket?: string
  defaultPath?: string // startup path: bucket or bucket/prefix
  createdAt: string
  updatedAt: string
}

// Safe version sent to renderer - no secret
export interface ConnectionSafe {
  id: string
  name: string
  region: string
  accessKeyId: string
  endpoint?: string
  pathStyle?: boolean
  defaultBucket?: string
  defaultPath?: string
  createdAt: string
  updatedAt: string
}

// Used when creating/editing a connection - includes secret
export interface ConnectionInput {
  name: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  endpoint?: string
  pathStyle?: boolean
  defaultBucket?: string
  defaultPath?: string
}

export interface S3Object {
  key: string
  name: string
  size: number
  lastModified: string
  etag?: string
  type: 'file' | 'folder'
  contentType?: string
}

export interface S3ListResult {
  objects: S3Object[]
  prefixes: string[] // common prefixes (folders)
  continuationToken?: string
  isTruncated: boolean
  bucket: string
  prefix: string
}

export interface TransferItem {
  id: string
  connectionId: string
  type: 'upload' | 'download'
  bucket: string
  key: string
  localPath?: string
  status: 'pending' | 'active' | 'completed' | 'error'
  progress: number // 0-100
  loaded: number
  total: number
  error?: string
  startedAt: string
}

export interface IpcResult<T = void> {
  ok: boolean
  data?: T
  error?: string
}

// IPC channel names as const for type safety
export const IPC = {
  // Connections
  CONNECTIONS_LIST: 'connections:list',
  CONNECTIONS_SAVE: 'connections:save',
  CONNECTIONS_DELETE: 'connections:delete',
  CONNECTIONS_TEST: 'connections:test',
  CONNECTION_OPEN: 'connection:open',

  // S3 operations
  S3_LIST_BUCKETS: 's3:list-buckets',
  S3_LIST_OBJECTS: 's3:list-objects',
  S3_CANCEL_LIST_OBJECTS: 's3:cancel-list-objects',
  S3_DELETE_OBJECTS: 's3:delete-objects',
  S3_COPY_OBJECT: 's3:copy-object',
  S3_MOVE_OBJECT: 's3:move-object',
  S3_CREATE_FOLDER: 's3:create-folder',
  S3_UPLOAD_FILE: 's3:upload-file',
  S3_DOWNLOAD_FILE: 's3:download-file',
  S3_HEAD_OBJECT: 's3:head-object',

  // Push events (main → renderer)
  TRANSFER_PROGRESS: 'transfer:progress',
  TRANSFER_COMPLETE: 'transfer:complete',
  TRANSFER_ERROR: 'transfer:error'
} as const
