# IPC API Reference

All channel constants are in `src/shared/types.ts` → `IPC` object.
All handlers return `IpcResult<T> = { ok: boolean; data?: T; error?: string }`.

## Connection channels (renderer → main via invoke)

| Channel constant | Payload | Returns |
|---|---|---|
| `IPC.CONNECTIONS_LIST` | — | `IpcResult<Connection[]>` (secrets masked as `"***"`) |
| `IPC.CONNECTIONS_SAVE` | `(input: ConnectionInput, id?: string)` | `IpcResult<Connection>` |
| `IPC.CONNECTIONS_DELETE` | `(id: string)` | `IpcResult` |
| `IPC.CONNECTIONS_TEST` | `(id: string)` | `IpcResult<string[]>` (bucket names) |
| `IPC.CONNECTION_OPEN` | `(connectionId: string)` | `IpcResult<string>` (windowId) |

## S3 channels (renderer → main via invoke)

| Channel constant | Payload | Returns |
|---|---|---|
| `IPC.S3_LIST_BUCKETS` | `(connectionId)` | `IpcResult<string[]>` |
| `IPC.S3_LIST_OBJECTS` | `(connectionId, bucket, prefix, continuationToken?)` | `IpcResult<S3ListResult>` |
| `IPC.S3_DELETE_OBJECTS` | `(connectionId, bucket, keys[])` | `IpcResult` |
| `IPC.S3_COPY_OBJECT` | `(connectionId, srcBucket, srcKey, dstBucket, dstKey)` | `IpcResult` |
| `IPC.S3_CREATE_FOLDER` | `(connectionId, bucket, prefix)` | `IpcResult` |
| `IPC.S3_UPLOAD_FILE` | `(connectionId, bucket, key, localPath)` | `IpcResult` (fires async) |
| `IPC.S3_DOWNLOAD_FILE` | `(connectionId, bucket, key, localPath?)` | `IpcResult` (fires async; opens save dialog if no localPath) |

## Transfer push events (main → renderer via `webContents.send`)

| Channel constant | Payload |
|---|---|
| `IPC.TRANSFER_PROGRESS` | `Partial<TransferItem> & { id: string }` |
| `IPC.TRANSFER_COMPLETE` | `Partial<TransferItem> & { id: string }` |
| `IPC.TRANSFER_ERROR` | `Partial<TransferItem> & { id: string }` |

Subscribe via:
```ts
const unsub = window.electronAPI.onTransferProgress((item) => { ... })
// call unsub() on component unmount
```

## Key types

```ts
interface Connection {
  id: string; name: string; region: string; accessKeyId: string
  secretAccessKey: string // "***" in renderer
  endpoint?: string; pathStyle?: boolean; defaultBucket?: string
  createdAt: string; updatedAt: string
}

interface ConnectionInput {
  name: string; region: string; accessKeyId: string; secretAccessKey: string
  endpoint?: string; pathStyle?: boolean; defaultBucket?: string
}

interface S3Object {
  key: string; name: string; size: number; lastModified: string
  type: 'file' | 'folder'; etag?: string; contentType?: string
}

interface TransferItem {
  id: string; connectionId: string; type: 'upload' | 'download'
  bucket: string; key: string; localPath?: string
  status: 'pending' | 'active' | 'completed' | 'error'
  progress: number; loaded: number; total: number
  error?: string; startedAt: string
}
```
