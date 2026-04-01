# Coding Conventions

## TypeScript
- Strict mode. All functions typed. **No `any`**.
- `IpcResult<T>` return type for all IPC handlers: `{ ok: boolean; data?: T; error?: string }`.
- Import shared types from `@shared/types`, renderer types from `@renderer/...`.

## Vue components
- Always `<script setup lang="ts">` (Composition API).
- Props with `defineProps<{...}>()`, emits with `defineEmits<{...}>()`.
- Pinia stores: `defineStore('name', () => { ... })` (setup function style).

## IPC conventions
- All channel names come from the `IPC` const in `src/shared/types.ts`. Never hardcode strings.
- IPC handlers always return `IpcResult<T>`. Never throw from handlers — catch and return `{ ok: false, error }`.
- Upload/download IPC handlers call operations **without `await`** — progress arrives via push events (`transfer:progress / transfer:complete / transfer:error`).
- Preload event subscriptions return an unsubscribe function (call `ipcRenderer.removeListener`).

## Credential security
- `secretAccessKey` is encrypted with `safeStorage.encryptString()` → base64 → stored in `electron-store`.
- Never send the raw secret to the renderer. Renderer receives `"***"` as placeholder.
- On edit, the user must re-enter the secret; an empty field means "keep existing".

## S3 client
- Created in `src/main/s3/client.ts` via `getS3Client(connectionId)` (cached).
- Call `invalidateClient(id)` after any credential update.
- Custom endpoints always use `forcePathStyle: true` (required for MinIO).

## Styling
- All CSS custom properties defined in `src/renderer/src/assets/main.css`.
- Use design tokens (`--color-*`, `--radius-*`) — no hardcoded colors.
- Use utility classes (`.btn`, `.dialog`, `.overlay`, `.form-group`, `.error-msg`, etc.) before writing scoped CSS.

## electron-store version
- **v8 only** (CJS-compatible). electron-vite bundles main process as CJS. v9+ is ESM-only and will break.
