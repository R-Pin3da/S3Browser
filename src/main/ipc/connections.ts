import { ipcMain } from 'electron'
import { IPC } from '@shared/types'
import type { Connection, ConnectionInput, IpcResult } from '@shared/types'
import {
  listConnections,
  saveConnection,
  deleteConnection,
  getConnectionWithSecret
} from '../store/connections'
import { listBuckets } from '../s3/operations'
import { invalidateClient } from '../s3/client'
import { openConnectionWindow } from '../windows'

export function registerConnectionHandlers(): void {
  ipcMain.handle(IPC.CONNECTIONS_LIST, (): IpcResult<ReturnType<typeof listConnections>> => {
    try {
      return { ok: true, data: listConnections() }
    } catch (err: unknown) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(
    IPC.CONNECTIONS_SAVE,
    (_e, input: ConnectionInput, id?: string): IpcResult<Connection> => {
      try {
        const conn = saveConnection(input, id)
        if (id) invalidateClient(id) // refresh cached client with new credentials
        return { ok: true, data: conn }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(IPC.CONNECTIONS_DELETE, (_e, id: string): IpcResult => {
    try {
      invalidateClient(id)
      deleteConnection(id)
      return { ok: true }
    } catch (err: unknown) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(IPC.CONNECTIONS_TEST, async (_e, id: string): Promise<IpcResult<string[]>> => {
    try {
      // Get full connection to validate credentials
      const conn = getConnectionWithSecret(id)
      if (!conn) return { ok: false, error: 'Connection not found' }

      // Force fresh client with current credentials
      invalidateClient(id)
      const buckets = await listBuckets(id)
      return { ok: true, data: buckets }
    } catch (err: unknown) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(IPC.CONNECTION_OPEN, (_e, connectionId: string): IpcResult<string> => {
    try {
      const windowId = openConnectionWindow(connectionId)
      return { ok: true, data: windowId }
    } catch (err: unknown) {
      return { ok: false, error: String(err) }
    }
  })
}
