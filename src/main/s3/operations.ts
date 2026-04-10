import {
  ListBucketsCommand,
  type ListBucketsCommandOutput,
  ListObjectsV2Command,
  type ListObjectsV2CommandOutput,
  DeleteObjectsCommand,
  CopyObjectCommand,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand
} from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import { createReadStream, createWriteStream } from 'fs'
import { pipeline } from 'stream/promises'
import { Readable } from 'stream'
import type { BrowserWindow } from 'electron'
import type { S3ListResult, S3Object, TransferItem } from '@shared/types'
import { IPC } from '@shared/types'
import { getS3Client } from './client'
import { v4 as uuidv4 } from 'uuid'

const S3_LIST_TIMEOUT_MS = 30000

type ListingSession = {
  allContents: Array<{
    Key?: string
    Size?: number
    LastModified?: Date
    ETag?: string
  }>
  prefixSet: Set<string>
  nextContinuationToken?: string
  truncated: boolean
  seenContinuationTokens: Set<string>
  pageCount: number
  abortController?: AbortController
  promise?: Promise<S3ListResult>
}

const listingSessions = new Map<string, ListingSession>()

function listingSessionKey(connectionId: string, bucket: string, prefix: string): string {
  return `${connectionId}:::${bucket}:::${prefix}`
}

function isAbortError(error: unknown): boolean {
  const message = String(error)
  return (
    message.includes('AbortError') ||
    message.includes('aborted') ||
    message.includes('canceled')
  )
}

async function withTimeout<T>(promise: Promise<T>, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), S3_LIST_TIMEOUT_MS)
  })

  try {
    return await Promise.race([promise, timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

// ── Buckets ──────────────────────────────────────────────────────────────────

export async function listBuckets(connectionId: string): Promise<string[]> {
  const client = getS3Client(connectionId)
  const { Buckets } = await withTimeout<ListBucketsCommandOutput>(
    client.send(new ListBucketsCommand({})),
    `ListBuckets timeout after ${S3_LIST_TIMEOUT_MS}ms`
  )
  return (Buckets ?? []).map((b) => b.Name!).filter(Boolean)
}

// ── Objects ───────────────────────────────────────────────────────────────────

// Nueva versión: acepta opcionalmente win para emitir progreso
export async function listObjects(
  connectionId: string,
  bucket: string,
  prefix: string,
  continuationToken?: string,
  win?: import('electron').BrowserWindow
): Promise<S3ListResult> {
  const sessionKey = listingSessionKey(connectionId, bucket, prefix)
  const existingSession = listingSessions.get(sessionKey)
  if (existingSession?.promise) return existingSession.promise

  const session: ListingSession = existingSession ?? {
    allContents: [],
    prefixSet: new Set<string>(),
    nextContinuationToken: continuationToken,
    truncated: false,
    seenContinuationTokens: new Set<string>(),
    pageCount: 0
  }

  if (!existingSession && continuationToken) {
    session.nextContinuationToken = continuationToken
  }

  if (!existingSession) {
    listingSessions.set(sessionKey, session)
  }

  const client = getS3Client(connectionId)
  session.abortController = new AbortController()

  session.promise = (async () => {
    try {
      do {
        session.pageCount++
        const res = await withTimeout<ListObjectsV2CommandOutput>(
          client.send(
            new ListObjectsV2Command({
              Bucket: bucket,
              Prefix: prefix || undefined,
              Delimiter: '/',
              MaxKeys: 1000,
              ContinuationToken: session.nextContinuationToken
            }),
            { abortSignal: session.abortController?.signal }
          ),
          `ListObjects timeout after ${S3_LIST_TIMEOUT_MS}ms (bucket=${bucket}, prefix=${prefix})`
        )

        for (const p of res.CommonPrefixes ?? []) {
          if (p.Prefix) session.prefixSet.add(p.Prefix)
        }

        session.allContents.push(...(res.Contents ?? []))
        session.truncated = res.IsTruncated ?? false

        if (win) {
          win.webContents.send('s3:list-progress', {
            bucket,
            prefix,
            loaded: session.allContents.length,
            page: session.pageCount
          })
        }

        if (!session.truncated) {
          session.nextContinuationToken = undefined
          continue
        }

        const token = res.NextContinuationToken
        if (!token) {
          session.nextContinuationToken = undefined
          continue
        }

        if (session.seenContinuationTokens.has(token)) {
          session.nextContinuationToken = undefined
          session.truncated = false
          continue
        }

        session.seenContinuationTokens.add(token)
        session.nextContinuationToken = token

        if (session.pageCount >= 10000) {
          session.nextContinuationToken = undefined
          session.truncated = false
        }
      } while (session.nextContinuationToken)

      const prefixes = Array.from(session.prefixSet)

      const objects: S3Object[] = session.allContents
        .filter((o) => o.Key !== prefix)
        .map((o) => {
          const nameParts = o.Key!.split('/')
          const name = nameParts[nameParts.length - 1] || nameParts[nameParts.length - 2] + '/'
          return {
            key: o.Key!,
            name,
            size: o.Size ?? 0,
            lastModified: o.LastModified?.toISOString() ?? '',
            etag: o.ETag,
            type: 'file' as const
          }
        })

      const folderObjects: S3Object[] = prefixes.map((p) => {
        const parts = p.replace(/\/$/, '').split('/')
        return {
          key: p,
          name: parts[parts.length - 1] + '/',
          size: 0,
          lastModified: '',
          type: 'folder' as const
        }
      })

      folderObjects.sort((a, b) => {
        const byName = a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base'
        })
        if (byName !== 0) return byName
        return a.key.localeCompare(b.key, undefined, {
          numeric: true,
          sensitivity: 'base'
        })
      })

      objects.sort((a, b) => {
        const byName = a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base'
        })
        if (byName !== 0) return byName
        return a.key.localeCompare(b.key, undefined, {
          numeric: true,
          sensitivity: 'base'
        })
      })

      listingSessions.delete(sessionKey)

      return {
        objects: [...folderObjects, ...objects],
        prefixes,
        continuationToken: session.nextContinuationToken,
        isTruncated: session.truncated,
        bucket,
        prefix
      }
    } catch (err: unknown) {
      session.promise = undefined
      session.abortController = undefined

      if (isAbortError(err)) {
        throw new Error('ListingCancelled')
      }

      listingSessions.delete(sessionKey)
      throw err
    }
  })()

  return session.promise!
}

export function cancelListObjects(connectionId: string, bucket: string, prefix: string): void {
  const session = listingSessions.get(listingSessionKey(connectionId, bucket, prefix))
  if (!session?.abortController) return

  session.abortController.abort()
}

export async function deleteObjects(
  connectionId: string,
  bucket: string,
  keys: string[]
): Promise<void> {
  const client = getS3Client(connectionId)
  // Delete in batches of 1000 (S3 limit)
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000)
    await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })) }
      })
    )
  }
}

export async function copyObject(
  connectionId: string,
  sourceBucket: string,
  sourceKey: string,
  destBucket: string,
  destKey: string
): Promise<void> {
  const client = getS3Client(connectionId)
  await client.send(
    new CopyObjectCommand({
      Bucket: destBucket,
      CopySource: `${sourceBucket}/${sourceKey}`,
      Key: destKey
    })
  )
}

async function listAllKeysForPrefix(
  connectionId: string,
  bucket: string,
  prefix: string
): Promise<string[]> {
  const client = getS3Client(connectionId)
  const keys: string[] = []
  let continuationToken: string | undefined

  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        MaxKeys: 1000,
        ContinuationToken: continuationToken
      })
    )

    keys.push(...(res.Contents ?? []).map((o) => o.Key!).filter(Boolean))
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (continuationToken)

  return keys
}

export async function moveObject(
  connectionId: string,
  sourceBucket: string,
  sourceKey: string,
  destBucket: string,
  destKey: string
): Promise<void> {
  const sourceIsFolder = sourceKey.endsWith('/')

  if (!sourceIsFolder) {
    await copyObject(connectionId, sourceBucket, sourceKey, destBucket, destKey)
    await deleteObjects(connectionId, sourceBucket, [sourceKey])
    return
  }

  const sourcePrefix = sourceKey
  const destPrefix = destKey.endsWith('/') ? destKey : `${destKey}/`
  const keys = await listAllKeysForPrefix(connectionId, sourceBucket, sourcePrefix)

  for (const key of keys) {
    const suffix = key.slice(sourcePrefix.length)
    const targetKey = `${destPrefix}${suffix}`
    await copyObject(connectionId, sourceBucket, key, destBucket, targetKey)
  }

  if (keys.length > 0) {
    await deleteObjects(connectionId, sourceBucket, keys)
  }
}

export async function createFolder(
  connectionId: string,
  bucket: string,
  prefix: string
): Promise<void> {
  const client = getS3Client(connectionId)
  // S3 folders are just empty objects with trailing slash
  const key = prefix.endsWith('/') ? prefix : prefix + '/'
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: ''
    })
  )
}

// ── Transfers ─────────────────────────────────────────────────────────────────

export async function uploadFile(
  connectionId: string,
  bucket: string,
  key: string,
  localPath: string,
  win: BrowserWindow
): Promise<void> {
  const transferId = uuidv4()
  const startedAt = new Date().toISOString()

  const send = (channel: string, payload: Partial<TransferItem>): void =>
    win.webContents.send(channel, { id: transferId, ...payload })

  send(IPC.TRANSFER_PROGRESS, {
    connectionId,
    bucket,
    key,
    localPath,
    type: 'upload',
    status: 'active',
    progress: 0,
    loaded: 0,
    total: 0,
    startedAt
  })

  try {
    const client = getS3Client(connectionId)
    const fileStream = createReadStream(localPath)

    const upload = new Upload({
      client,
      params: { Bucket: bucket, Key: key, Body: fileStream }
    })

    upload.on('httpUploadProgress', (evt) => {
      const loaded = evt.loaded ?? 0
      const total = evt.total ?? 0
      const progress = total > 0 ? Math.round((loaded / total) * 100) : 0
      send(IPC.TRANSFER_PROGRESS, {
        connectionId,
        bucket,
        key,
        type: 'upload',
        status: 'active',
        progress,
        loaded,
        total,
        startedAt
      })
    })

    await upload.done()

    send(IPC.TRANSFER_COMPLETE, {
      connectionId,
      bucket,
      key,
      type: 'upload',
      status: 'completed',
      progress: 100,
      startedAt
    })
  } catch (err: unknown) {
    const error = err instanceof Error ? err.message : String(err)
    send(IPC.TRANSFER_ERROR, {
      connectionId,
      bucket,
      key,
      type: 'upload',
      status: 'error',
      error,
      startedAt
    })
    throw err
  }
}

export async function downloadFile(
  connectionId: string,
  bucket: string,
  key: string,
  localPath: string,
  win: BrowserWindow
): Promise<void> {
  const transferId = uuidv4()
  const startedAt = new Date().toISOString()

  const send = (channel: string, payload: Partial<TransferItem>): void =>
    win.webContents.send(channel, { id: transferId, ...payload })

  send(IPC.TRANSFER_PROGRESS, {
    connectionId,
    bucket,
    key,
    localPath,
    type: 'download',
    status: 'active',
    progress: 0,
    loaded: 0,
    total: 0,
    startedAt
  })

  try {
    const client = getS3Client(connectionId)

    // Get total size first
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    const total = head.ContentLength ?? 0

    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    const body = res.Body as Readable

    let loaded = 0
    body.on('data', (chunk: Buffer) => {
      loaded += chunk.length
      const progress = total > 0 ? Math.round((loaded / total) * 100) : 0
      send(IPC.TRANSFER_PROGRESS, {
        connectionId,
        bucket,
        key,
        type: 'download',
        status: 'active',
        progress,
        loaded,
        total,
        startedAt
      })
    })

    const outStream = createWriteStream(localPath)
    await pipeline(body, outStream)

    send(IPC.TRANSFER_COMPLETE, {
      connectionId,
      bucket,
      key,
      localPath,
      type: 'download',
      status: 'completed',
      progress: 100,
      startedAt
    })
  } catch (err: unknown) {
    const error = err instanceof Error ? err.message : String(err)
    send(IPC.TRANSFER_ERROR, {
      connectionId,
      bucket,
      key,
      type: 'download',
      status: 'error',
      error,
      startedAt
    })
    throw err
  }
}
