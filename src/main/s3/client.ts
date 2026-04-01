import { S3Client } from '@aws-sdk/client-s3'
import { getConnectionWithSecret } from '../store/connections'

const clientCache = new Map<string, S3Client>()

export function getS3Client(connectionId: string): S3Client {
  if (clientCache.has(connectionId)) {
    return clientCache.get(connectionId)!
  }

  const conn = getConnectionWithSecret(connectionId)
  if (!conn) throw new Error(`Connection ${connectionId} not found`)

  const client = new S3Client({
    region: conn.region,
    credentials: {
      accessKeyId: conn.accessKeyId,
      secretAccessKey: conn.secretAccessKey
    },
    ...(conn.endpoint
      ? {
          endpoint: conn.endpoint,
          forcePathStyle: conn.pathStyle ?? true
        }
      : {})
  })

  clientCache.set(connectionId, client)
  return client
}

export function invalidateClient(connectionId: string): void {
  const client = clientCache.get(connectionId)
  if (client) {
    client.destroy()
    clientCache.delete(connectionId)
  }
}
