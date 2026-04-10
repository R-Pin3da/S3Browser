import { defineStore } from 'pinia'
import { ref, computed, reactive } from 'vue'

// Entrada de archivo/directorio en el explorador
export interface ExplorerEntry {
  key: string
  name: string
  size: number
  lastModified: string
  type: 'file' | 'folder'
  etag?: string
}

// Estado de cada directorio en memoria
interface DirCacheEntry {
  status: DirStatus
  loaded: number
  error?: string
  objects: ExplorerEntry[]
  // Para futuras mejoras: prefixes, paginación, etc.
}

export interface TreeNode {
  name: string
  prefix: string
  bucket: string
  children: TreeNode[]
  loaded: boolean
  expanded: boolean
}

export type DirStatus = 'idle' | 'loading' | 'loaded' | 'error'

export const useExplorerStore = defineStore('explorer', () => {
  const connectionId = ref<string>('')
  const buckets = ref<string[]>([])
  const currentBucket = ref<string>('')
  const currentPrefix = ref<string>('')
  const entries = ref<ExplorerEntry[]>([])
  // Cache: { [bucket/prefix]: DirCacheEntry }
  const dirCache = reactive<Record<string, DirCacheEntry>>({})
  const tree = ref<TreeNode[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  const history = ref<Array<{ bucket: string; prefix: string }>>([])
  const historyIndex = ref(-1)
  const selection = ref<Set<string>>(new Set())
  const lastSelectedKey = ref<string | null>(null)
  // Nuevo: contador de progreso de listado
  const loadingCount = ref(0)
  let unsubscribeListProgress: (() => void) | null = null

  const currentPath = computed(() =>
    currentBucket.value ? `${currentBucket.value}/${currentPrefix.value}` : ''
  )

  const canGoBack = computed(() => historyIndex.value > 0)
  const canGoForward = computed(() => historyIndex.value < history.value.length - 1)
  const canGoUp = computed(() => currentPrefix.value !== '')

  function init(connId: string): void {
    connectionId.value = connId
    // Suscripcion global: mantiene el progreso por directorio aunque no sea el visible.
    if (unsubscribeListProgress) unsubscribeListProgress()
    unsubscribeListProgress = window.electronAPI.onListProgress((payload) => {
      const key = dirKey(payload.bucket, payload.prefix)
      if (dirCache[key]) {
        dirCache[key].loaded = payload.loaded
      }

      if (payload.bucket === currentBucket.value && payload.prefix === currentPrefix.value) {
        loadingCount.value = payload.loaded
      }
    })
  }

  function dirKey(bucket: string, prefix: string): string {
    return `${bucket}///${prefix}` // separador improbable
  }

  function ensureBucketNode(bucket: string): void {
    if (!bucket) return
    if (tree.value.some((node) => node.bucket === bucket && node.prefix === '')) return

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

  async function cancelDirectoryLoad(bucket: string, prefix: string): Promise<void> {
    const key = dirKey(bucket, prefix)
    const entry = dirCache[key]
    if (!entry || entry.status !== 'loading') return

    await window.electronAPI.cancelListObjects(connectionId.value, bucket, prefix)
    entry.status = 'idle'

    if (currentBucket.value === bucket && currentPrefix.value === prefix) {
      loading.value = false
    }
  }


  async function navigate(bucket: string, prefix: string, pushHistory = true): Promise<void> {
    const previousBucket = currentBucket.value
    const previousPrefix = currentPrefix.value
    const changingDirectory =
      previousBucket !== '' && (previousBucket !== bucket || previousPrefix !== prefix)

    if (changingDirectory) {
      await cancelDirectoryLoad(previousBucket, previousPrefix)
    }

    const key = dirKey(bucket, prefix)
    // Si ya está cargando o cargado, mostrar instantáneo
    if (dirCache[key]) {
      const entry = dirCache[key]
      currentBucket.value = bucket
      currentPrefix.value = prefix
      ensureBucketNode(bucket)
      entries.value = entry.objects
      loading.value = entry.status === 'loading'
      loadingCount.value = entry.loaded
      error.value = entry.status === 'error' ? (entry.error ?? 'Failed to list objects') : null
      if (pushHistory) {
        history.value = history.value.slice(0, historyIndex.value + 1)
        history.value.push({ bucket, prefix })
        historyIndex.value = history.value.length - 1
      }
      // Si está loaded o loading, no relanzar petición
      if (entry.status === 'loaded' || entry.status === 'loading') return
    }
    // Si no existe, crear entrada y lanzar carga en background
    dirCache[key] = {
      status: 'loading',
      loaded: 0,
      objects: []
    }
    currentBucket.value = bucket
    currentPrefix.value = prefix
    ensureBucketNode(bucket)
    entries.value = []
    loading.value = true
    loadingCount.value = 0
    error.value = null
    selection.value = new Set()
    lastSelectedKey.value = null

    // Lanzar carga en background
    window.electronAPI.listObjects(connectionId.value, bucket, prefix)
      .then((result) => {
        if (result.ok && result.data) {
          dirCache[key].status = 'loaded'
          dirCache[key].objects = result.data.objects
          dirCache[key].loaded = result.data.objects.length
          // Si el usuario sigue en este dir, actualizar vista
          if (currentBucket.value === bucket && currentPrefix.value === prefix) {
            entries.value = result.data.objects
            loading.value = false
            loadingCount.value = 0
            error.value = null
          }
        } else {
          dirCache[key].status = 'error'
          dirCache[key].error = result.error ?? 'Failed to list objects'
          if (currentBucket.value === bucket && currentPrefix.value === prefix) {
            loading.value = false
            loadingCount.value = 0
            error.value = dirCache[key].error
          }
        }
      })
      .catch((err) => {
        if (String(err).includes('ListingCancelled')) {
          dirCache[key].status = 'idle'
          if (currentBucket.value === bucket && currentPrefix.value === prefix) {
            loading.value = false
          }
          return
        }

        dirCache[key].status = 'error'
        dirCache[key].error = String(err)
        if (currentBucket.value === bucket && currentPrefix.value === prefix) {
          loading.value = false
          loadingCount.value = 0
          error.value = String(err)
        }
      })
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

  async function loadBuckets(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const result = await window.electronAPI.listBuckets(connectionId.value)
      if (result.ok && result.data) {
        buckets.value = result.data
        tree.value = result.data.map((b: string) => ({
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
    uploadFiles,
    loadingCount,
    dirCache
  }
})

