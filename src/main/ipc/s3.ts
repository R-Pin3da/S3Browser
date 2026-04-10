import { ipcMain, BrowserWindow, dialog } from 'electron'
import { IPC } from '@shared/types'
import type { IpcResult, S3ListResult } from '@shared/types'
import {
  listBuckets,
  listObjects,
  cancelListObjects,
  deleteObjects,
  copyObject,
  moveObject,
  createFolder,
  uploadFile,
  downloadFile
} from '../s3/operations'

export function registerS3Handlers(): void {
  ipcMain.handle(
    IPC.S3_LIST_BUCKETS,
    async (_e, connectionId: string): Promise<IpcResult<string[]>> => {
      try {
        const data = await listBuckets(connectionId)
        return { ok: true, data }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_LIST_OBJECTS,
    async (
      _e,
      connectionId: string,
      bucket: string,
      prefix: string,
      continuationToken?: string
    ): Promise<IpcResult<S3ListResult>> => {
      try {
        const win = BrowserWindow.fromWebContents(_e.sender) || undefined
        const data = await listObjects(connectionId, bucket, prefix, continuationToken, win)
        return { ok: true, data }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_CANCEL_LIST_OBJECTS,
    async (_e, connectionId: string, bucket: string, prefix: string): Promise<IpcResult> => {
      try {
        cancelListObjects(connectionId, bucket, prefix)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_DELETE_OBJECTS,
    async (_e, connectionId: string, bucket: string, keys: string[]): Promise<IpcResult> => {
      try {
        await deleteObjects(connectionId, bucket, keys)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_COPY_OBJECT,
    async (
      _e,
      connectionId: string,
      sourceBucket: string,
      sourceKey: string,
      destBucket: string,
      destKey: string
    ): Promise<IpcResult> => {
      try {
        await copyObject(connectionId, sourceBucket, sourceKey, destBucket, destKey)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_MOVE_OBJECT,
    async (
      _e,
      connectionId: string,
      sourceBucket: string,
      sourceKey: string,
      destBucket: string,
      destKey: string
    ): Promise<IpcResult> => {
      try {
        await moveObject(connectionId, sourceBucket, sourceKey, destBucket, destKey)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_CREATE_FOLDER,
    async (_e, connectionId: string, bucket: string, prefix: string): Promise<IpcResult> => {
      try {
        await createFolder(connectionId, bucket, prefix)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_UPLOAD_FILE,
    async (
      _e,
      connectionId: string,
      bucket: string,
      key: string,
      localPath: string
    ): Promise<IpcResult> => {
      try {
        const win = BrowserWindow.fromWebContents(_e.sender)
        if (!win) return { ok: false, error: 'No window found' }
        // Run async, do not await — progress events are pushed to renderer
        uploadFile(connectionId, bucket, key, localPath, win).catch(console.error)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )

  ipcMain.handle(
    IPC.S3_DOWNLOAD_FILE,
    async (
      _e,
      connectionId: string,
      bucket: string,
      key: string,
      localPath?: string
    ): Promise<IpcResult> => {
      try {
        const win = BrowserWindow.fromWebContents(_e.sender)
        if (!win) return { ok: false, error: 'No window found' }

        let targetPath = localPath
        if (!targetPath) {
          const fileName = key.split('/').pop() ?? 'download'
          const result = await dialog.showSaveDialog(win, {
            defaultPath: fileName,
            title: 'Save file'
          })
          if (result.canceled || !result.filePath) return { ok: false, error: 'Cancelled' }
          targetPath = result.filePath
        }

        // Run async — progress events pushed to renderer
        downloadFile(connectionId, bucket, key, targetPath, win).catch(console.error)
        return { ok: true }
      } catch (err: unknown) {
        return { ok: false, error: String(err) }
      }
    }
  )
}
