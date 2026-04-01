# Development Workflow

## Commands
```bash
npm run dev          # Start dev server + Electron with HMR
npm run build        # typecheck + production build (all 3 targets)
npm run build:win    # Windows NSIS installer (runs build first)
npm run typecheck    # Run both node + web tsc checks
```

## Build targets (electron-vite)
electron-vite builds 3 targets with a single config in `electron.vite.config.ts`:
1. **main** → `out/main/index.js` (CJS, SSR environment)
2. **preload** → `out/preload/index.js` (CJS, SSR environment)
3. **renderer** → `out/renderer/` (ESM bundle, client environment)

## Dev server
- Renderer runs at `http://localhost:5173/` with HMR.
- Main/preload rebuild on change (full restart for main process changes).
- Electron loads renderer via `ELECTRON_RENDERER_URL` env var in dev.

## Important package notes
- `electron-store` must stay at **v8.x** — v9+ is ESM-only and breaks main-process CJS bundling.
- `@aws-sdk/client-s3` and `@aws-sdk/lib-storage` must be in `dependencies` (not `devDependencies`) so electron-builder includes them in the packaged app.
- After credential update, always call `invalidateClient(connectionId)` to force S3Client recreation.

## Adding new IPC channels
1. Add channel name constant to `IPC` object in `src/shared/types.ts`
2. Add handler in appropriate `src/main/ipc/*.ts` file
3. Expose method in `src/preload/index.ts` (in the `api` object)
4. Add type declaration in `src/preload/index.d.ts`
5. Call from renderer via `window.electronAPI.methodName(...)`

## Adding new S3 operations
1. Implement in `src/main/s3/operations.ts` using the cached client from `getS3Client()`
2. For long-running operations: accept `win: BrowserWindow`, push progress via `win.webContents.send(IPC.TRANSFER_PROGRESS, ...)`
3. Wire up in `src/main/ipc/s3.ts` — call without `await` for background ops

## electron-builder
Config in `electron-builder.yml`. App ID: `com.s3browser.app`, product: `S3 Browser`.
Credentials stored in `app.getPath('userData')/s3browser-connections.json` (encrypted).
