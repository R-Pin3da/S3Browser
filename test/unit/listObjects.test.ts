import { describe, it, expect, beforeAll, vi } from 'vitest'
// Mock de electron.safeStorage para entorno Node
vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: () => false,
    encryptString: (s: string) => Buffer.from(s, 'utf-8'),
    decryptString: (b: Buffer) => b.toString('utf-8'),
  }
}))
import { config as dotenvConfig } from 'dotenv'
import { listObjects } from '../../src/main/s3/operations'
import { setupTestConnection } from './setupTestConnection'

dotenvConfig({ path: '.env.test' })

let TEST_CONNECTION_ID = ''
const TEST_BUCKET = process.env.CDN77_BUCKET!
const TEST_PREFIX = 'canales/'

describe('listObjects', () => {
  beforeAll(() => {
    if (!process.env.CDN77_API_KEY || !process.env.CDN77_API_SECRET || !process.env.CDN77_ENDPOINT || !TEST_BUCKET) {
      throw new Error('Faltan variables en .env.test')
    }
    TEST_CONNECTION_ID = setupTestConnection()
  })

  it('debería listar objetos y carpetas correctamente', async () => {
    // Timeout extendido para buckets grandes o lentos
    const result = await listObjects(TEST_CONNECTION_ID, TEST_BUCKET, TEST_PREFIX)
    expect(result).toHaveProperty('objects')
    expect(Array.isArray(result.objects)).toBe(true)
    expect(result).toHaveProperty('prefixes')
    expect(Array.isArray(result.prefixes)).toBe(true)
    // Al menos debe haber algún objeto o carpeta
    expect(result.objects.length + result.prefixes.length).toBeGreaterThan(0)
    console.log('Resultado:', result)
  }, 9990000)
})
