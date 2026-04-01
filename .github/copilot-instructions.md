# S3 Browser — Copilot Instructions

## Project overview
Desktop S3 file manager built with **Electron + electron-vite + Vue 3 + TypeScript**.
Supports AWS S3 and any S3-compatible endpoint (MinIO, Cloudflare R2, DigitalOcean Spaces, Backblaze B2, etc.).

## Architecture

### Process model
- **Main process** (`src/main/`) — Node.js context. All AWS SDK calls, credential storage, file I/O, and window management happen here. Never call the SDK or access credentials in the renderer.
- **Preload** (`src/preload/index.ts`) — Context bridge only. Exposes `window.electronAPI` to renderer via `contextBridge`. Returns unsubscribe functions for event listeners.
- **Renderer** (`src/renderer/src/`) — Vue 3 SPA. Pure UI. Communicates with main exclusively through `window.electronAPI`.
- **Shared** (`src/shared/types.ts`) — Types and IPC channel constants used by both main and renderer. Import via `@shared/types`.

### IPC pattern
Use `ipcMain.handle` + `ipcRenderer.invoke` for request/response (returns `IpcResult<T>`).
Use `webContents.send` + `ipcRenderer.on` for push events (transfer progress, errors).
**Never** use WebSocket or raw `ipcMain.on` for request/response.

All IPC channel names are defined as constants in `src/shared/types.ts` in the `IPC` const object. Always use those constants — never hardcode string channel names.

### Credential storage
`electron.safeStorage.encryptString()` → base64 → stored in `electron-store` v8 JSON file.
`decryptString` on read. The raw `secretAccessKey` is **never** sent to the renderer — only masked as `"***"`.
See `src/main/store/connections.ts`.

### S3 client
`getS3Client(connectionId)` in `src/main/s3/client.ts` returns a cached `S3Client`.
Call `invalidateClient(id)` after credential updates.
Custom endpoints use `forcePathStyle: true` (required for MinIO).

### Window management
- Main window (`/`) — ConnectionManager
- Browser windows (`/browser/:connectionId/:windowId`) — one per open connection
- All windows use hash-mode routing (`createWebHashHistory`)
- `src/main/windows.ts` maintains a `Map<windowId, BrowserWindow>` for push-event routing

## Key files
| Path | Purpose |
|---|---|
| `src/shared/types.ts` | Shared types + `IPC` channel constants |
| `src/main/index.ts` | App entry, registers IPC handlers |
| `src/main/windows.ts` | Window factory + multi-window map |
| `src/main/store/connections.ts` | Encrypted credential persistence |
| `src/main/s3/client.ts` | S3Client factory with caching |
| `src/main/s3/operations.ts` | All S3 operations + transfer progress push |
| `src/main/ipc/connections.ts` | IPC handlers for connection CRUD |
| `src/main/ipc/s3.ts` | IPC handlers for S3 operations |
| `src/preload/index.ts` | contextBridge — typed API surface |
| `src/preload/index.d.ts` | `Window.electronAPI` type declarations |
| `src/renderer/src/router/index.ts` | Hash-mode routes |
| `src/renderer/src/stores/connections.ts` | Pinia: connection CRUD |
| `src/renderer/src/stores/explorer.ts` | Pinia: navigation, selection, S3 listing |
| `src/renderer/src/stores/transfers.ts` | Pinia: real-time transfer queue |
| `src/renderer/src/views/ConnectionManager.vue` | Connection card grid + CRUD |
| `src/renderer/src/views/S3Browser.vue` | Explorer window (toolbar, panels, dialogs) |
| `src/renderer/src/components/FileTree.vue` | Left panel: lazy recursive bucket/prefix tree |
| `src/renderer/src/components/FileList.vue` | Right panel: object table with selection |
| `src/renderer/src/components/TransferBar.vue` | Bottom progress bar |
| `src/renderer/src/components/ContextMenu.vue` | Positioned context menu |
| `src/renderer/src/components/ConnectionDialog.vue` | Add/edit connection form |
| `src/renderer/src/assets/main.css` | Global design tokens + utility classes |

## Design system (CSS custom properties)
Defined in `src/renderer/src/assets/main.css`. Key tokens:
```
--color-bg, --color-surface, --color-surface-2, --color-surface-3
--color-border, --color-accent, --color-accent-hover
--color-danger, --color-success, --color-warning
--color-text, --color-text-secondary, --color-text-muted
--radius-sm, --radius-md, --radius-lg
```
Utility classes: `.btn`, `.btn-primary`, `.btn-danger`, `.btn-ghost`, `.btn-icon`, `.overlay`, `.dialog`, `.dialog-header`, `.dialog-footer`, `.form-group`, `.error-msg`, `.success-msg`, `.progress-bar`, `.ctx-menu`, `.ctx-menu-item`.

## Coding conventions
- TypeScript strict mode. All functions typed. No `any`.
- `IpcResult<T>` return type for all IPC handlers: `{ ok: boolean; data?: T; error?: string }`.
- Pinia stores use `defineStore` with setup function style.
- Vue components use `<script setup lang="ts">` (Composition API).
- S3 operations in `src/main/s3/operations.ts` receive a `BrowserWindow` ref and push progress via `webContents.send`.
- Upload/download handlers in `src/main/ipc/s3.ts` fire operations **without awaiting** — progress events are the feedback mechanism.
- `electron-store` v8 (CommonJS compatible — required because main process is bundled as CJS by electron-vite).
- Aliases: `@shared` → `src/shared`, `@renderer` → `src/renderer/src`.

## Running & building
```bash
npm run dev          # development with HMR
npm run build        # typecheck + production build
npm run build:win    # Windows NSIS installer
```
