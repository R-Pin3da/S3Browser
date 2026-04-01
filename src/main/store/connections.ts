import { safeStorage } from 'electron'
import Store from 'electron-store'
import { v4 as uuidv4 } from 'uuid'
import type { Connection, ConnectionInput } from '@shared/types'

interface StoreSchema {
  connections: Array<Connection & { _encryptedSecret: string }>
}

const store = new Store<StoreSchema>({
  name: 's3browser-connections',
  defaults: { connections: [] }
})

function encryptSecret(secret: string): string {
  if (!safeStorage.isEncryptionAvailable()) {
    // Fallback: base64 (not secure, but better than plaintext label)
    return Buffer.from(secret, 'utf-8').toString('base64')
  }
  return safeStorage.encryptString(secret).toString('base64')
}

function decryptSecret(encrypted: string): string {
  if (!safeStorage.isEncryptionAvailable()) {
    return Buffer.from(encrypted, 'base64').toString('utf-8')
  }
  return safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
}

export function listConnections(): Connection[] {
  const raw = store.get('connections', [])
  return raw.map((c) => ({
    ...c,
    secretAccessKey: '***' // never expose secret to IPC / renderer
  }))
}

export function getConnectionWithSecret(id: string): Connection | null {
  const raw = store.get('connections', [])
  const found = raw.find((c) => c.id === id)
  if (!found) return null
  return {
    ...found,
    secretAccessKey: decryptSecret(found._encryptedSecret)
  }
}

export function saveConnection(input: ConnectionInput, id?: string): Connection {
  const now = new Date().toISOString()
  const connections = store.get('connections', [])

  if (id) {
    // Update existing
    const idx = connections.findIndex((c) => c.id === id)
    if (idx === -1) throw new Error(`Connection ${id} not found`)
    // Only re-encrypt secret if a new one was provided; otherwise keep existing
    const encryptedSecret = input.secretAccessKey.trim()
      ? encryptSecret(input.secretAccessKey)
      : connections[idx]._encryptedSecret
    const updated = {
      ...connections[idx],
      name: input.name,
      region: input.region,
      accessKeyId: input.accessKeyId,
      endpoint: input.endpoint,
      pathStyle: input.pathStyle,
      defaultBucket: input.defaultBucket,
      defaultPath: input.defaultPath,
      _encryptedSecret: encryptedSecret,
      updatedAt: now,
      secretAccessKey: '***'
    }
    connections[idx] = updated
    store.set('connections', connections)
    return { ...updated, secretAccessKey: '***' }
  } else {
    // Create new
    const encryptedSecret = encryptSecret(input.secretAccessKey)
    const newConn: Connection & { _encryptedSecret: string } = {
      id: uuidv4(),
      name: input.name,
      region: input.region,
      accessKeyId: input.accessKeyId,
      secretAccessKey: '***',
      endpoint: input.endpoint,
      pathStyle: input.pathStyle,
      defaultBucket: input.defaultBucket,
      defaultPath: input.defaultPath,
      _encryptedSecret: encryptedSecret,
      createdAt: now,
      updatedAt: now
    }
    connections.push(newConn)
    store.set('connections', connections)
    return { ...newConn }
  }
}

export function deleteConnection(id: string): void {
  const connections = store.get('connections', [])
  store.set(
    'connections',
    connections.filter((c) => c.id !== id)
  )
}
