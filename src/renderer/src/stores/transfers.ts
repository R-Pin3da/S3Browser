import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { TransferItem } from '@shared/types'

export const useTransfersStore = defineStore('transfers', () => {
  const transfers = ref<Map<string, TransferItem>>(new Map())
  const unsubs: Array<() => void> = []

  const activeTransfers = computed(() =>
    Array.from(transfers.value.values()).filter((t) => t.status === 'active')
  )

  const recentTransfers = computed(() =>
    Array.from(transfers.value.values())
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 50)
  )

  function handleProgress(item: Partial<TransferItem> & { id: string }): void {
    const existing = transfers.value.get(item.id)
    transfers.value.set(item.id, { ...(existing ?? {}), ...item } as TransferItem)
  }

  function startListening(): void {
    unsubs.push(window.electronAPI.onTransferProgress(handleProgress))
    unsubs.push(window.electronAPI.onTransferComplete(handleProgress))
    unsubs.push(window.electronAPI.onTransferError(handleProgress))
  }

  function stopListening(): void {
    unsubs.forEach((fn) => fn())
    unsubs.length = 0
  }

  function clearCompleted(): void {
    for (const [id, t] of transfers.value) {
      if (t.status === 'completed' || t.status === 'error') {
        transfers.value.delete(id)
      }
    }
  }

  return {
    transfers,
    activeTransfers,
    recentTransfers,
    startListening,
    stopListening,
    clearCompleted
  }
})
