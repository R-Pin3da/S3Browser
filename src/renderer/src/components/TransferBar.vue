<script setup lang="ts">
import type { TransferItem } from '@shared/types'

defineProps<{
  transfers: TransferItem[]
}>()

const emit = defineEmits<{
  clear: []
}>()

function formatProgress(t: TransferItem): string {
  if (t.total > 0) {
    const mb = (t.loaded / 1048576).toFixed(1)
    const total = (t.total / 1048576).toFixed(1)
    return `${mb} / ${total} MB`
  }
  return `${t.progress}%`
}
</script>

<template>
  <div v-if="transfers.length" class="transfer-bar">
    <div class="tb-header">
      <span class="tb-title">Transfers ({{ transfers.length }})</span>
      <button
        class="btn-icon"
        style="font-size: 11px"
        title="Clear completed"
        @click="emit('clear')"
      >
        ✕
      </button>
    </div>
    <div class="tb-list">
      <div v-for="t in transfers" :key="t.id" class="tb-item">
        <div class="tb-info">
          <span class="tb-type">{{ t.type === 'upload' ? '⬆️' : '⬇️' }}</span>
          <span class="tb-key" :title="t.key">{{ t.key.split('/').pop() }}</span>
          <span class="tb-progress-text">{{ formatProgress(t) }}</span>
          <span v-if="t.status === 'error'" class="tb-error" :title="t.error">⚠️</span>
          <span v-if="t.status === 'completed'" class="tb-done">✓</span>
        </div>
        <div class="progress-bar" style="margin-top: 4px">
          <div
            class="progress-bar-fill"
            :style="{
              width: t.progress + '%',
              background: t.status === 'error' ? 'var(--color-danger)' : undefined
            }"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.transfer-bar {
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  padding: 8px 12px;
  max-height: 160px;
  overflow-y: auto;
  flex-shrink: 0;
}
.tb-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.tb-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.tb-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tb-item {
  font-size: 12px;
}
.tb-info {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tb-type {
  flex-shrink: 0;
}
.tb-key {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--color-text);
}
.tb-progress-text {
  color: var(--color-text-secondary);
  white-space: nowrap;
}
.tb-error {
  color: var(--color-danger);
}
.tb-done {
  color: var(--color-success);
}
</style>
