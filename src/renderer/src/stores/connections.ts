import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Connection, ConnectionInput } from '@shared/types'

export const useConnectionsStore = defineStore('connections', () => {
  const connections = ref<Connection[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchConnections(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const result = await window.electronAPI.listConnections()
      if (result.ok && result.data) {
        connections.value = result.data
      } else {
        error.value = result.error ?? 'Unknown error'
      }
    } finally {
      loading.value = false
    }
  }

  async function saveConnection(input: ConnectionInput, id?: string): Promise<Connection | null> {
    const result = await window.electronAPI.saveConnection(input, id)
    if (result.ok && result.data) {
      await fetchConnections()
      return result.data
    }
    error.value = result.error ?? 'Save failed'
    return null
  }

  async function deleteConnection(id: string): Promise<boolean> {
    const result = await window.electronAPI.deleteConnection(id)
    if (result.ok) {
      await fetchConnections()
      return true
    }
    error.value = result.error ?? 'Delete failed'
    return false
  }

  async function testConnection(
    id: string
  ): Promise<{ ok: boolean; buckets?: string[]; error?: string }> {
    const result = await window.electronAPI.testConnection(id)
    return { ok: result.ok, buckets: result.data, error: result.error }
  }

  async function openConnection(connectionId: string): Promise<void> {
    await window.electronAPI.openConnection(connectionId)
  }

  return {
    connections,
    loading,
    error,
    fetchConnections,
    saveConnection,
    deleteConnection,
    testConnection,
    openConnection
  }
})
