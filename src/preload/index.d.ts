import type {
  Connection,
  ConnectionInput,
  IpcResult,
  S3ListResult,
  TransferItem
} from '../shared/types'

type TransferCallback = (item: Partial<TransferItem> & { id: string }) => void

declare global {
  interface Window {
    electronAPI: {
      // Connections
      listConnections: () => Promise<IpcResult<Connection[]>>
      saveConnection: (input: ConnectionInput, id?: string) => Promise<IpcResult<Connection>>
      deleteConnection: (id: string) => Promise<IpcResult>
      testConnection: (id: string) => Promise<IpcResult<string[]>>
      openConnection: (connectionId: string) => Promise<IpcResult<string>>

      // S3
      /**
       * Suscribe a eventos de progreso de listado S3 (push desde main)
       * Devuelve función para desuscribirse
       */
      onListProgress: (
        cb: (payload: { bucket: string; prefix: string; loaded: number; page: number }) => void
      ) => () => void
      listBuckets: (connectionId: string) => Promise<IpcResult<string[]>>
      listObjects: (
        connectionId: string,
        bucket: string,
        prefix: string,
        continuationToken?: string
      ) => Promise<IpcResult<S3ListResult>>
      cancelListObjects: (
        connectionId: string,
        bucket: string,
        prefix: string
      ) => Promise<IpcResult>
      deleteObjects: (connectionId: string, bucket: string, keys: string[]) => Promise<IpcResult>
      copyObject: (
        connectionId: string,
        sourceBucket: string,
        sourceKey: string,
        destBucket: string,
        destKey: string
      ) => Promise<IpcResult>
      moveObject: (
        connectionId: string,
        sourceBucket: string,
        sourceKey: string,
        destBucket: string,
        destKey: string
      ) => Promise<IpcResult>
      createFolder: (connectionId: string, bucket: string, prefix: string) => Promise<IpcResult>
      uploadFile: (
        connectionId: string,
        bucket: string,
        key: string,
        localPath: string
      ) => Promise<IpcResult>
      downloadFile: (
        connectionId: string,
        bucket: string,
        key: string,
        localPath?: string
      ) => Promise<IpcResult>

      // Transfer events — return unsubscribe fn
      onTransferProgress: (cb: TransferCallback) => () => void
      onTransferComplete: (cb: TransferCallback) => () => void
      onTransferError: (cb: TransferCallback) => () => void
    }
  }
}
