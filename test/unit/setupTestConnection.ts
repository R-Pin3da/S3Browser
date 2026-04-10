import { saveConnection } from '../../src/main/store/connections'
import { v4 as uuidv4 } from 'uuid'

// Crea una conexión temporal para los tests usando las creds de CDN77
export function setupTestConnection() {
  const conn = saveConnection({
    name: 'CDN77 Test',
    region: 'us-east-1',
    accessKeyId: process.env.CDN77_API_KEY!,
    secretAccessKey: process.env.CDN77_API_SECRET!,
    endpoint: process.env.CDN77_ENDPOINT!,
    pathStyle: true,
    defaultBucket: process.env.CDN77_BUCKET,
    defaultPath: '_canales/'
  })
  return conn.id
}
