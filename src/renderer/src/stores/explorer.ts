import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export interface ExplorerEntry {
  key: string
  name: string
  size: number
  lastModified: string
  type: 'file' | 'folder'
  etag?: string
}

export interface TreeNode {
  name: string
  prefix: string
  bucket: string
  children: TreeNode[]
  loaded: boolean
  expanded: boolean
}

export const useExplorerStore = defineStore('explorer', () => {
  const connectionId = ref<string>('')
  const buckets = ref<string[]>([])
  const currentBucket = ref<string>('')
  const currentPrefix = ref<string>('')
  const entries = ref<ExplorerEntry[]>([])
  const tree = ref<TreeNode[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const history = ref<Array<{ bucket: string; prefix: string }>>([])
  const historyIndex = ref(-1)
  const selection = ref<Set<string>>(new Set())
  const lastSelectedKey = ref<string | null>(null)

  const currentPath = computed(() =>
    currentBucket.value ? `${currentBucket.value}/${currentPrefix.value}` : ''
  )

  const canGoBack = computed(() => historyIndex.value > 0)
  const canGoForward = computed(() => historyIndex.value < history.value.length - 1)
  const canGoUp = computed(() => currentPrefix.value !== '')

  function init(connId: string): void {
    connectionId.value = connId
  }

  function ensureBucketNode(bucket: string): void {
    if (!bucket) return
    if (tree.value.some((n) => n.bucket === bucket)) return
    tree.value = [
      ...tree.value,
      {
        name: bucket,
        prefix: '',
        bucket,
        children: [],
        loaded: false,
        expanded: false
      }
    ]
  }

  async function loadBuckets(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const result = await window.electronAPI.listBuckets(connectionId.value)
      if (result.ok && result.data) {
        buckets.value = result.data
        tree.value = result.data.map((b) => ({
          name: b,
          prefix: '',
          bucket: b,
          children: [],
          loaded: false,
          expanded: false
        }))
      } else {
        error.value = result.error ?? 'Failed to load buckets'
      }
    } finally {
      loading.value = false
    }
  }

  async function navigate(bucket: string, prefix: string, pushHistory = true): Promise<void> {
    loading.value = true
    error.value = null
    selection.value = new Set()
    lastSelectedKey.value = null
    try {
      const result = await window.electronAPI.listObjects(connectionId.value, bucket, prefix)
      if (result.ok && result.data) {
        currentBucket.value = bucket
        currentPrefix.value = prefix
        entries.value = result.data.objects
        ensureBucketNode(bucket)
        if (pushHistory) {
          // truncate forward history
          history.value = history.value.slice(0, historyIndex.value + 1)
          history.value.push({ bucket, prefix })
          historyIndex.value = history.value.length - 1
        }
      } else {
        error.value = result.error ?? 'Failed to list objects'
      }
    } finally {
      loading.value = false
    }
  }

  function goBack(): void {
    if (!canGoBack.value) return
    historyIndex.value--
    const { bucket, prefix } = history.value[historyIndex.value]
    navigate(bucket, prefix, false)
  }

  function goForward(): void {
    if (!canGoForward.value) return
    historyIndex.value++
    const { bucket, prefix } = history.value[historyIndex.value]
    navigate(bucket, prefix, false)
  }

  function goUp(): void {
    if (!canGoUp.value) return
    const parts = currentPrefix.value.replace(/\/$/, '').split('/')
    parts.pop()
    const newPrefix = parts.length ? parts.join('/') + '/' : ''
    navigate(currentBucket.value, newPrefix)
  }

  async function loadTreeNode(node: TreeNode): Promise<void> {
    if (node.loaded) {
      node.expanded = !node.expanded
      return
    }
    const result = await window.electronAPI.listObjects(
      connectionId.value,
      node.bucket,
      node.prefix
    )
    if (result.ok && result.data) {
      node.children = result.data.prefixes.map((p) => {
        const parts = p.replace(/\/$/, '').split('/')
        return {
          name: parts[parts.length - 1],
          prefix: p,
          bucket: node.bucket,
          children: [],
          loaded: false,
          expanded: false
        }
      })
      node.loaded = true
      node.expanded = true
    }
  }

  function toggleSelection(key: string, multi: boolean): void {
    if (!multi) {
      selection.value = new Set([key])
      lastSelectedKey.value = key
      return
    }
    if (selection.value.has(key)) {
      selection.value.delete(key)
    } else {
      selection.value.add(key)
    }
    lastSelectedKey.value = key
  }

  function selectWithModifiers(
    key: string,
    options: { ctrlOrMeta: boolean; shift: boolean }
  ): void {
    const { ctrlOrMeta, shift } = options

    if (shift) {
      const anchor = lastSelectedKey.value ?? key
      const startIndex = entries.value.findIndex((entry) => entry.key === anchor)
      const endIndex = entries.value.findIndex((entry) => entry.key === key)

      if (startIndex === -1 || endIndex === -1) {
        selection.value = new Set([key])
        lastSelectedKey.value = key
        return
      }

      const from = Math.min(startIndex, endIndex)
      const to = Math.max(startIndex, endIndex)
      const rangeKeys = entries.value.slice(from, to + 1).map((entry) => entry.key)

      if (ctrlOrMeta) {
        const next = new Set(selection.value)
        for (const rangeKey of rangeKeys) next.add(rangeKey)
        selection.value = next
      } else {
        selection.value = new Set(rangeKeys)
      }

      return
    }

    toggleSelection(key, ctrlOrMeta)
  }

  function clearSelection(): void {
    selection.value = new Set()
    lastSelectedKey.value = null
  }

  async function deleteSelected(): Promise<boolean> {
    const keys = Array.from(selection.value)
    if (!keys.length) return false
    const result = await window.electronAPI.deleteObjects(
      connectionId.value,
      currentBucket.value,
      keys
    )
    if (result.ok) {
      await navigate(currentBucket.value, currentPrefix.value, false)
      return true
    }
    error.value = result.error ?? 'Delete failed'
    return false
  }

  async function createFolder(name: string): Promise<boolean> {
    const prefix = currentPrefix.value + name.replace(/\/$/, '') + '/'
    const result = await window.electronAPI.createFolder(
      connectionId.value,
      currentBucket.value,
      prefix
    )
    if (result.ok) {
      await navigate(currentBucket.value, currentPrefix.value, false)
      return true
    }
    error.value = result.error ?? 'Create folder failed'
    return false
  }

  async function renameObject(oldKey: string, newName: string): Promise<boolean> {
    const oldIsFolder = oldKey.endsWith('/')
    const parts = oldKey.split('/')
    if (oldIsFolder) {
      const cleanOld = oldKey.replace(/\/$/, '')
      const folderParts = cleanOld.split('/')
      folderParts[folderParts.length - 1] = newName
      const newKey = `${folderParts.join('/')}/`
      return moveObject(oldKey, newKey)
    }

    parts[parts.length - 1] = newName
    const newKey = parts.join('/')
    return moveObject(oldKey, newKey)
  }

  async function moveObject(oldKey: string, newKey: string): Promise<boolean> {
    const moveResult = await window.electronAPI.moveObject(
      connectionId.value,
      currentBucket.value,
      oldKey,
      currentBucket.value,
      newKey
    )
    if (!moveResult.ok) {
      error.value = moveResult.error ?? 'Move failed'
      return false
    }
    await navigate(currentBucket.value, currentPrefix.value, false)
    return true
  }

  async function downloadFile(key: string): Promise<void> {
    await window.electronAPI.downloadFile(connectionId.value, currentBucket.value, key)
  }

  async function uploadFiles(files: { path: string; name: string }[]): Promise<void> {
    const prefix = currentPrefix.value
    for (const file of files) {
      const key = prefix + file.name
      await window.electronAPI.uploadFile(connectionId.value, currentBucket.value, key, file.path)
    }
  }

  return {
    connectionId,
    buckets,
    currentBucket,
    currentPrefix,
    entries,
    tree,
    loading,
    error,
    history,
    historyIndex,
    selection,
    currentPath,
    canGoBack,
    canGoForward,
    canGoUp,
    init,
    loadBuckets,
    navigate,
    goBack,
    goForward,
    goUp,
    loadTreeNode,
    toggleSelection,
    selectWithModifiers,
    clearSelection,
    deleteSelected,
    createFolder,
    renameObject,
    moveObject,
    downloadFile,
    uploadFiles
  }
})
