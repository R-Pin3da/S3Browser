# S3 Browser — Key Files

| Path | Purpose |
|---|---|
| `src/shared/types.ts` | Shared types + `IPC` channel constants (`Connection`, `S3Object`, `TransferItem`, `IpcResult<T>`) |
| `src/main/index.ts` | App entry: registers IPC handlers, creates main window |
| `src/main/windows.ts` | Window factory (`createMainWindow`, `openConnectionWindow`) + `Map<windowId, BrowserWindow>` |
| `src/main/store/connections.ts` | Encrypted credential persistence with `safeStorage` + `electron-store` |
| `src/main/s3/client.ts` | `getS3Client(connectionId)` — cached `S3Client`, `invalidateClient(id)` |
| `src/main/s3/operations.ts` | All S3 ops: list, delete, copy, folder create, upload (multipart+progress), download (stream+progress) |
| `src/main/ipc/connections.ts` | IPC handlers: `connections:list/save/delete/test`, `connection:open` |
| `src/main/ipc/s3.ts` | IPC handlers: all S3 operations; upload/download fire async (no await) — progress via push |
| `src/preload/index.ts` | `contextBridge.exposeInMainWorld('electronAPI', api)` — full typed API |
| `src/preload/index.d.ts` | `Window.electronAPI` TypeScript declarations |
| `src/renderer/src/router/index.ts` | Hash-mode routes: `/` and `/browser/:connectionId/:windowId` |
| `src/renderer/src/stores/connections.ts` | Pinia: connection CRUD + test + open |
| `src/renderer/src/stores/explorer.ts` | Pinia: buckets, prefix navigation, history, tree, selection, CRUD ops |
| `src/renderer/src/stores/transfers.ts` | Pinia: real-time transfer queue from IPC push events |
| `src/renderer/src/views/ConnectionManager.vue` | Card grid + add/edit/delete/test/open connections |
| `src/renderer/src/views/S3Browser.vue` | Explorer: toolbar, address bar, panels, drag-upload, dialogs |
| `src/renderer/src/components/FileTree.vue` | Left panel: lazy recursive tree (buckets → prefixes) |
| `src/renderer/src/components/FileList.vue` | Right panel: object table, file icons, multi-select |
| `src/renderer/src/components/TransferBar.vue` | Bottom bar: active/recent transfers with progress |
| `src/renderer/src/components/ContextMenu.vue` | Positioned context menu with viewport correction |
| `src/renderer/src/components/ConnectionDialog.vue` | Add/edit connection form modal |
| `src/renderer/src/assets/main.css` | Global design tokens + utility classes |
