# S3 Browser — Architecture Overview

## Stack
- **Electron** (v39) + **electron-vite** (v5) — build & dev toolchain
- **Vue 3** + **TypeScript** (strict) — renderer UI
- **Pinia** — state management (setup function style)
- **Vue Router** (hash mode) — client-side routing
- **AWS SDK v3** (`@aws-sdk/client-s3`, `@aws-sdk/lib-storage`) — S3 operations
- **electron-store v8** (CJS-compatible) + `electron.safeStorage` — credential persistence
- `uuid` — connection and transfer IDs

## Process model (3 contexts)
1. **Main process** (`src/main/`) — Node.js. All SDK calls, credentials, file I/O, window management.
2. **Preload** (`src/preload/index.ts`) — contextBridge only. Exposes `window.electronAPI`.
3. **Renderer** (`src/renderer/src/`) — Browser context. Pure Vue UI, no Node.js access.

## Window model
- Main window loads `/` → `ConnectionManager`
- Each opened connection launches a new `BrowserWindow` loading `/#/browser/:connectionId/:windowId`
- `src/main/windows.ts` keeps a `Map<windowId, BrowserWindow>` for routing push events

## IPC pattern
- Request/response: `ipcMain.handle` + `ipcRenderer.invoke` → `IpcResult<T>`
- Push (main → renderer): `webContents.send` + `ipcRenderer.on`
- Channel names: constants in `src/shared/types.ts` (the `IPC` object) — never hardcode strings

## Aliases
- `@shared` → `src/shared`
- `@renderer` → `src/renderer/src`
