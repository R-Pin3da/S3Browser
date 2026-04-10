import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/types'
import type {
  Connection,
  ConnectionInput,
  IpcResult,
  S3ListResult,
  TransferItem
} from '@shared/types'

type TransferCallback = (item: Partial<TransferItem> & { id: string }) => void

const api = {
    // S3 List progress events (push)
    onListProgress: (cb: (payload: { bucket: string; prefix: string; loaded: number; page: number }) => void) => {
      ipcRenderer.on('s3:list-progress', (_event, payload) => {
        cb(payload)
      })
      // Devuelve función para desuscribirse
      return () => ipcRenderer.removeAllListeners('s3:list-progress')
    },
  // ── Connections ────────────────────────────────────────────────────────────
  listConnections: (): Promise<IpcResult<Connection[]>> =>
    ipcRenderer.invoke(IPC.CONNECTIONS_LIST),

  saveConnection: (input: ConnectionInput, id?: string): Promise<IpcResult<Connection>> =>
    ipcRenderer.invoke(IPC.CONNECTIONS_SAVE, input, id),

  deleteConnection: (id: string): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.CONNECTIONS_DELETE, id),

  testConnection: (id: string): Promise<IpcResult<string[]>> =>
    ipcRenderer.invoke(IPC.CONNECTIONS_TEST, id),

  openConnection: (connectionId: string): Promise<IpcResult<string>> =>
    ipcRenderer.invoke(IPC.CONNECTION_OPEN, connectionId),

  // ── S3 Operations ──────────────────────────────────────────────────────────
  listBuckets: (connectionId: string): Promise<IpcResult<string[]>> =>
    ipcRenderer.invoke(IPC.S3_LIST_BUCKETS, connectionId),

  listObjects: (
    connectionId: string,
    bucket: string,
    prefix: string,
    continuationToken?: string
  ): Promise<IpcResult<S3ListResult>> =>
    ipcRenderer.invoke(IPC.S3_LIST_OBJECTS, connectionId, bucket, prefix, continuationToken),

  cancelListObjects: (
    connectionId: string,
    bucket: string,
    prefix: string
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_CANCEL_LIST_OBJECTS, connectionId, bucket, prefix),

  deleteObjects: (
    connectionId: string,
    bucket: string,
    keys: string[]
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_DELETE_OBJECTS, connectionId, bucket, keys),

  copyObject: (
    connectionId: string,
    sourceBucket: string,
    sourceKey: string,
    destBucket: string,
    destKey: string
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_COPY_OBJECT, connectionId, sourceBucket, sourceKey, destBucket, destKey),

  moveObject: (
    connectionId: string,
    sourceBucket: string,
    sourceKey: string,
    destBucket: string,
    destKey: string
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_MOVE_OBJECT, connectionId, sourceBucket, sourceKey, destBucket, destKey),

  createFolder: (connectionId: string, bucket: string, prefix: string): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_CREATE_FOLDER, connectionId, bucket, prefix),

  uploadFile: (
    connectionId: string,
    bucket: string,
    key: string,
    localPath: string
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_UPLOAD_FILE, connectionId, bucket, key, localPath),

  downloadFile: (
    connectionId: string,
    bucket: string,
    key: string,
    localPath?: string
  ): Promise<IpcResult> =>
    ipcRenderer.invoke(IPC.S3_DOWNLOAD_FILE, connectionId, bucket, key, localPath),

  // ── Transfer events (push: main → renderer) ────────────────────────────────
  onTransferProgress: (cb: TransferCallback): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, item: Parameters<TransferCallback>[0]) => cb(item)
    ipcRenderer.on(IPC.TRANSFER_PROGRESS, handler)
    return () => ipcRenderer.removeListener(IPC.TRANSFER_PROGRESS, handler)
  },

  onTransferComplete: (cb: TransferCallback): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, item: Parameters<TransferCallback>[0]) => cb(item)
    ipcRenderer.on(IPC.TRANSFER_COMPLETE, handler)
    return () => ipcRenderer.removeListener(IPC.TRANSFER_COMPLETE, handler)
  },

  onTransferError: (cb: TransferCallback): (() => void) => {
    const handler = (_: Electron.IpcRendererEvent, item: Parameters<TransferCallback>[0]) => cb(item)
    ipcRenderer.on(IPC.TRANSFER_ERROR, handler)
    return () => ipcRenderer.removeListener(IPC.TRANSFER_ERROR, handler)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electronAPI', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electronAPI = api
}
