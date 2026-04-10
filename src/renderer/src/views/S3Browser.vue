<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed, nextTick } from 'vue'
import { useExplorerStore } from '@renderer/stores/explorer'
import { useTransfersStore } from '@renderer/stores/transfers'
import FileTree from '@renderer/components/FileTree.vue'
import FileList from '@renderer/components/FileList.vue'
import TransferBar from '@renderer/components/TransferBar.vue'
import ContextMenu from '@renderer/components/ContextMenu.vue'
import type { ExplorerEntry } from '@renderer/stores/explorer'

const props = defineProps<{
  connectionId: string
  windowId: string
}>()

const explorer = useExplorerStore()
const transfers = useTransfersStore()

const addressInput = ref('')
const addressFocused = ref(false)
const showNewFolderDialog = ref(false)
const newFolderName = ref('')
const renameTarget = ref<ExplorerEntry | null>(null)
const renameInput = ref('')
const moveTarget = ref<ExplorerEntry | null>(null)
const moveInput = ref('')
const ctxMenu = ref<{ x: number; y: number; entry: ExplorerEntry | null } | null>(null)
const loadError = ref<string | null>(null)
const newFolderInputRef = ref<HTMLInputElement | null>(null)
const renameInputRef = ref<HTMLInputElement | null>(null)
const moveInputRef = ref<HTMLInputElement | null>(null)

async function getStartupPath(): Promise<string | null> {
  const result = await window.electronAPI.listConnections()
  if (!result.ok || !result.data) return null
  const conn = result.data.find((c) => c.id === props.connectionId)
  return conn?.defaultPath?.trim() || conn?.defaultBucket?.trim() || null
}

function parsePath(input: string): { bucket: string; prefix: string } | null {
  const raw = input.trim().replace(/^\/+/, '')
  if (!raw) return null
  const [bucket, ...rest] = raw.split('/')
  if (!bucket) return null
  const joined = rest.filter((segment) => segment !== '').join('/')
  const prefix = joined ? `${joined}/` : ''
  return { bucket, prefix }
}

// Keep address bar in sync with navigation, but don't overwrite while user is typing
watch(
  () => explorer.currentPath,
  (path) => {
    if (!addressFocused.value) addressInput.value = path
  }
)

watch(showNewFolderDialog, async (isOpen) => {
  if (!isOpen) return
  await nextTick()
  newFolderInputRef.value?.focus()
  newFolderInputRef.value?.select()
})

watch(renameTarget, async (target) => {
  if (!target) return
  await nextTick()
  renameInputRef.value?.focus()
  renameInputRef.value?.select()
})

watch(moveTarget, async (target) => {
  if (!target) return
  await nextTick()
  moveInputRef.value?.focus()
  moveInputRef.value?.select()
})

onMounted(async () => {
  explorer.init(props.connectionId)
  transfers.startListening()
  window.addEventListener('keydown', handleGlobalKeydown)

  const startupPath = await getStartupPath()
  await explorer.loadBuckets()

  let opened = false

  if (startupPath) {
    const parsed = parsePath(startupPath)
    if (parsed) {
      await explorer.navigate(parsed.bucket, parsed.prefix)
      opened = !explorer.error
    }
  }

  if (!opened && !explorer.error) {
    const targetBucket = explorer.buckets[0]
    if (targetBucket) {
      await explorer.navigate(targetBucket, '')
    }
  }

  loadError.value = explorer.error
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  transfers.stopListening()
})

async function handleAddressNavigate(): Promise<void> {
  addressFocused.value = false
  const parsed = parsePath(addressInput.value)
  if (!parsed) return
  await explorer.navigate(parsed.bucket, parsed.prefix)
  loadError.value = explorer.error
}

function handleAddressFocus(): void {
  addressFocused.value = true
}

function handleAddressBlur(): void {
  addressFocused.value = false
  addressInput.value = explorer.currentPath
}

function handleAddressEscape(e: KeyboardEvent): void {
  addressInput.value = explorer.currentPath
  ;(e.target as HTMLInputElement).blur()
}

async function handleEntryOpen(entry: ExplorerEntry): Promise<void> {
  if (entry.type === 'folder') {
    await explorer.navigate(explorer.currentBucket, entry.key)
  }
  // Files: maybe open in default app or download? For now, show context menu
}

async function handleDrop(event: DragEvent): Promise<void> {
  event.preventDefault()
  if (!explorer.currentBucket) return
  const items = Array.from(event.dataTransfer?.files ?? [])
  const paths = items
    .map((f) => (f as File & { path?: string }).path)
    .filter((p): p is string => Boolean(p))
  if (!paths.length) return
  await explorer.uploadFiles(
    paths.map((p) => {
      const name = p.split(/[\\/]/).pop() ?? p
      return { path: p, name }
    })
  )
}

function showCtxMenu(event: MouseEvent, entry: ExplorerEntry | null): void {
  event.preventDefault()
  event.stopPropagation()
  ctxMenu.value = { x: event.clientX, y: event.clientY, entry }
}

function closeCtxMenu(): void {
  ctxMenu.value = null
}

async function ctxDownload(): Promise<void> {
  if (!ctxMenu.value?.entry) return
  await explorer.downloadFile(ctxMenu.value.entry.key)
  closeCtxMenu()
}

async function ctxDelete(): Promise<void> {
  if (!ctxMenu.value?.entry) return
  const ok = confirm(`Delete "${ctxMenu.value.entry.name}"?`)
  if (!ok) {
    closeCtxMenu()
    return
  }
  explorer.toggleSelection(ctxMenu.value.entry.key, false)
  await explorer.deleteSelected()
  closeCtxMenu()
}

async function handleDeleteClick(): Promise<void> {
  const count = explorer.selection.size
  if (!count) return
  const ok = confirm(`Delete ${count} selected item${count > 1 ? 's' : ''}?`)
  if (!ok) return
  await explorer.deleteSelected()
}

function ctxRename(): void {
  if (!ctxMenu.value?.entry) return
  renameTarget.value = ctxMenu.value.entry
  renameInput.value = ctxMenu.value.entry.name.replace(/\/$/, '')
  closeCtxMenu()
}

function openRenameForSelection(): void {
  if (renameTarget.value || moveTarget.value || showNewFolderDialog.value) return
  const selectedKeys = Array.from(explorer.selection)
  if (selectedKeys.length !== 1) return
  const entry = explorer.entries.find((item) => item.key === selectedKeys[0])
  if (!entry) return
  renameTarget.value = entry
  renameInput.value = entry.name.replace(/\/$/, '')
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key !== 'F2') return
  event.preventDefault()
  openRenameForSelection()
}

function ctxMove(): void {
  if (!ctxMenu.value?.entry) return
  moveTarget.value = ctxMenu.value.entry
  moveInput.value = explorer.currentPrefix
  closeCtxMenu()
}

async function handleRenameConfirm(): Promise<void> {
  if (!renameTarget.value || !renameInput.value.trim()) return
  await explorer.renameObject(renameTarget.value.key, renameInput.value.trim())
  renameTarget.value = null
}

async function handleMoveConfirm(): Promise<void> {
  if (!moveTarget.value || !moveInput.value.trim()) return

  const target = moveTarget.value
  const destination = moveInput.value.trim().replace(/^\/+/, '')
  let newKey = destination

  if (destination.endsWith('/')) {
    if (target.type === 'folder') {
      newKey = `${destination}${target.name.replace(/\/$/, '')}/`
    } else {
      newKey = `${destination}${target.name}`
    }
  }

  if (target.type === 'folder' && !newKey.endsWith('/')) {
    newKey = `${newKey}/`
  }

  await explorer.moveObject(target.key, newKey)
  moveTarget.value = null
}

async function handleNewFolder(): Promise<void> {
  if (!newFolderName.value.trim()) return
  await explorer.createFolder(newFolderName.value.trim())
  showNewFolderDialog.value = false
  newFolderName.value = ''
}

const ctxMenuItems = computed(() => {
  const entry = ctxMenu.value?.entry
  if (!entry) {
    return [
      {
        label: '📁 New Folder',
        action: () => {
          showNewFolderDialog.value = true
          closeCtxMenu()
        }
      }
    ]
  }
  const items = [
    { label: '📦 Move', action: ctxMove },
    { label: '✏️ Rename', action: ctxRename },
    { label: '🗑️ Delete', danger: true, action: ctxDelete }
  ]
  if (entry.type === 'file') {
    items.unshift({ label: '⬇️ Download', action: ctxDownload })
  }
  return items
})
</script>

<template>
  <div class="browser-root" @click="closeCtxMenu">
    <!-- Toolbar -->
    <div class="toolbar">
      <div class="toolbar-nav">
        <button
          class="btn-icon"
          :disabled="!explorer.canGoBack"
          title="Back"
          @click="explorer.goBack()"
        >
          ◀
        </button>
        <button
          class="btn-icon"
          :disabled="!explorer.canGoForward"
          title="Forward"
          @click="explorer.goForward()"
        >
          ▶
        </button>
        <button class="btn-icon" :disabled="!explorer.canGoUp" title="Up" @click="explorer.goUp()">
          ⬆
        </button>
      </div>

      <!-- Address bar -->
      <div class="address-bar" @click.stop>
        <input
          v-model="addressInput"
          class="address-input editing"
          @focus="handleAddressFocus"
          @blur="handleAddressBlur"
          @keydown.enter="handleAddressNavigate"
          @keydown.escape="handleAddressEscape"
        />
      </div>

      <div class="toolbar-actions">
        <button class="btn" :disabled="!explorer.currentBucket" @click="showNewFolderDialog = true">
          📁 New Folder
        </button>
        <button
          class="btn btn-danger"
          :disabled="!explorer.selection.size"
          @click="handleDeleteClick"
        >
          🗑️ Delete
        </button>
      </div>
    </div>

    <!-- Main area -->
    <div class="browser-body" @dragover.prevent @drop="handleDrop">
      <!-- Left: file tree -->
      <aside class="tree-panel">
        <FileTree
          :nodes="explorer.tree"
          :current-bucket="explorer.currentBucket"
          :current-prefix="explorer.currentPrefix"
          @navigate="(bucket, prefix) => explorer.navigate(bucket, prefix)"
          @expand="explorer.loadTreeNode($event)"
        />
      </aside>

      <!-- Right: file list -->
      <main class="list-panel" @contextmenu.self="showCtxMenu($event, null)">
        <div v-if="loadError" class="error-msg" style="margin: 16px">{{ loadError }}</div>
        <div v-else-if="explorer.loading" class="list-loading">
          Loading… ({{ explorer.loadingCount }} items)
        </div>
        <FileList
          v-else
          :entries="explorer.entries"
          :selection="explorer.selection"
          @open="handleEntryOpen"
          @select="explorer.selectWithModifiers($event.key, $event)"
          @contextmenu="showCtxMenu($event.event, $event.entry)"
        />
      </main>
    </div>

    <!-- Transfer bar -->
    <TransferBar :transfers="transfers.recentTransfers" @clear="transfers.clearCompleted()" />

    <!-- Context menu -->
    <ContextMenu
      v-if="ctxMenu"
      :x="ctxMenu.x"
      :y="ctxMenu.y"
      :items="ctxMenuItems"
      @close="closeCtxMenu"
    />

    <!-- New Folder dialog -->
    <div v-if="showNewFolderDialog" class="overlay" @click.self="showNewFolderDialog = false">
      <div class="dialog" style="width: 340px">
        <div class="dialog-header">
          <h2>New Folder</h2>
          <button class="btn-icon" @click="showNewFolderDialog = false">✕</button>
        </div>
        <div class="form-group">
          <label>Folder name</label>
          <input
            ref="newFolderInputRef"
            v-model="newFolderName"
            type="text"
            placeholder="my-folder"
            autofocus
            @keydown.enter="handleNewFolder"
          />
        </div>
        <div class="dialog-footer">
          <button class="btn btn-ghost" @click="showNewFolderDialog = false">Cancel</button>
          <button class="btn btn-primary" @click="handleNewFolder">Create</button>
        </div>
      </div>
    </div>

    <!-- Rename dialog -->
    <div v-if="renameTarget" class="overlay" @click.self="renameTarget = null">
      <div class="dialog" style="width: 340px">
        <div class="dialog-header">
          <h2>Rename</h2>
          <button class="btn-icon" @click="renameTarget = null">✕</button>
        </div>
        <div class="form-group">
          <label>New name</label>
          <input
            ref="renameInputRef"
            v-model="renameInput"
            type="text"
            autofocus
            @keydown.enter="handleRenameConfirm"
          />
        </div>
        <div class="dialog-footer">
          <button class="btn btn-ghost" @click="renameTarget = null">Cancel</button>
          <button class="btn btn-primary" @click="handleRenameConfirm">Rename</button>
        </div>
      </div>
    </div>

    <!-- Move dialog -->
    <div v-if="moveTarget" class="overlay" @click.self="moveTarget = null">
      <div class="dialog" style="width: 420px">
        <div class="dialog-header">
          <h2>Move</h2>
          <button class="btn-icon" @click="moveTarget = null">✕</button>
        </div>
        <div class="form-group">
          <label>Destination key/path</label>
          <input
            ref="moveInputRef"
            v-model="moveInput"
            type="text"
            placeholder="folder/subfolder/  (or full key)"
            autofocus
            @keydown.enter="handleMoveConfirm"
          />
          <div class="hint-text">Use trailing / to move inside a folder</div>
        </div>
        <div class="dialog-footer">
          <button class="btn btn-ghost" @click="moveTarget = null">Cancel</button>
          <button class="btn btn-primary" @click="handleMoveConfirm">Move</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.browser-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-bg);
  overflow: hidden;
}

/* Toolbar */
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}
.toolbar-nav {
  display: flex;
  gap: 2px;
}
.address-bar {
  flex: 1;
  min-width: 0;
}
.address-input {
  width: 100%;
  font-family: monospace;
  font-size: 12px;
  cursor: default;
}
.address-input.editing {
  cursor: text;
}
.toolbar-actions {
  display: flex;
  gap: 6px;
}

/* Layout */
.browser-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.tree-panel {
  width: 220px;
  min-width: 160px;
  max-width: 320px;
  border-right: 1px solid var(--color-border);
  overflow-y: auto;
  background: var(--color-surface);
  flex-shrink: 0;
}

.list-panel {
  flex: 1;
  overflow-y: auto;
  background: var(--color-bg);
  position: relative;
}

.list-loading {
  padding: 24px;
  color: var(--color-text-secondary);
  text-align: center;
}

.hint-text {
  margin-top: 6px;
  color: var(--color-text-muted);
  font-size: 11px;
}
</style>
