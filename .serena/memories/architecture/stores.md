# Pinia Stores Reference

All stores in `src/renderer/src/stores/`. Use setup-function style.

## `useConnectionsStore` (`connections.ts`)
State: `connections`, `loading`, `error`

Methods:
- `fetchConnections()` — load all from IPC, populates `connections`
- `saveConnection(input, id?)` — create or update; refreshes list on success
- `deleteConnection(id)` — removes and refreshes list
- `testConnection(id)` → `{ ok, buckets?, error? }` — calls `connections:test`
- `openConnection(connectionId)` — calls `connection:open` IPC to create new window

## `useExplorerStore` (`explorer.ts`)
State: `connectionId`, `buckets`, `currentBucket`, `currentPrefix`, `entries`, `tree`, `loading`, `error`, `history`, `historyIndex`, `selection` (Set<string>)

Computed: `currentPath`, `canGoBack`, `canGoForward`, `canGoUp`

Methods:
- `init(connId)` — set connectionId
- `loadBuckets()` — populate `buckets` and `tree` root nodes
- `navigate(bucket, prefix, pushHistory?)` — main navigation, updates entries + history
- `goBack()`, `goForward()`, `goUp()` — history navigation
- `loadTreeNode(node)` — lazy-load children for a tree node; toggles expand
- `toggleSelection(key, multi)` — single or multi-select
- `clearSelection()`
- `deleteSelected()` — deletes all keys in `selection`; refreshes
- `createFolder(name)` — creates `prefix + name + '/'` as empty object; refreshes
- `renameObject(oldKey, newName)` — copy to new key, delete old; refreshes
- `downloadFile(key)` — calls `s3:download-file` IPC (shows save dialog in main)
- `uploadFiles(files[])` — calls `s3:upload-file` for each file in current prefix

## `useTransfersStore` (`transfers.ts`)
State: `transfers` (Map<id, TransferItem>)

Computed: `activeTransfers`, `recentTransfers` (last 50, sorted by date)

Methods:
- `startListening()` — subscribes to all 3 transfer IPC events; call `onMounted`
- `stopListening()` — unsubscribes all; call `onUnmounted`
- `clearCompleted()` — removes completed/errored items from map
