<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useConnectionsStore } from '@renderer/stores/connections'
import type { Connection, ConnectionInput } from '@shared/types'
import ConnectionDialog from '@renderer/components/ConnectionDialog.vue'

const store = useConnectionsStore()
const showDialog = ref(false)
const editingConnection = ref<Connection | null>(null)
const error = ref<string | null>(null)
const testingId = ref<string | null>(null)
const testResult = ref<{ id: string; ok: boolean; msg: string } | null>(null)

onMounted(async () => {
  await store.fetchConnections()
})

function openNew(): void {
  editingConnection.value = null
  showDialog.value = true
}

function openEdit(conn: Connection): void {
  editingConnection.value = conn
  showDialog.value = true
}

async function handleSave(input: ConnectionInput, id?: string): Promise<void> {
  const result = await store.saveConnection(input, id)
  if (result) {
    showDialog.value = false
    error.value = null
  } else {
    error.value = store.error
  }
}

async function handleDelete(id: string): Promise<void> {
  if (!confirm('Delete this connection?')) return
  await store.deleteConnection(id)
}

async function handleTest(id: string): Promise<void> {
  testingId.value = id
  testResult.value = null
  const result = await store.testConnection(id)
  testResult.value = {
    id,
    ok: result.ok,
    msg: result.ok
      ? `Connected ✓  (${result.buckets?.length ?? 0} buckets)`
      : (result.error ?? 'Unknown error')
  }
  testingId.value = null
  setTimeout(() => {
    testResult.value = null
  }, 4000)
}

async function handleOpen(connectionId: string): Promise<void> {
  await store.openConnection(connectionId)
}

function providerLabel(conn: Connection): string {
  if (!conn.endpoint) return 'AWS S3'
  if (conn.endpoint.includes('r2.cloudflarestorage')) return 'Cloudflare R2'
  if (conn.endpoint.includes('digitaloceanspaces')) return 'DO Spaces'
  if (conn.endpoint.includes('backblazeb2')) return 'Backblaze B2'
  return 'S3-Compatible'
}

function providerIcon(conn: Connection): string {
  if (!conn.endpoint) return '☁️'
  if (conn.endpoint.includes('r2.cloudflarestorage')) return '🟠'
  if (conn.endpoint.includes('digitaloceanspaces')) return '🌊'
  return '🔌'
}
</script>

<template>
  <div class="cm-root">
    <!-- Header -->
    <div class="cm-header">
      <div class="cm-title">
        <span class="cm-logo">🪣</span>
        <h1>S3 Browser</h1>
      </div>
      <button class="btn btn-primary" @click="openNew">+ New Connection</button>
    </div>

    <!-- Error -->
    <div v-if="store.error" class="error-msg" style="margin: 0 24px 0 24px">
      {{ store.error }}
    </div>

    <!-- Connections grid -->
    <div class="cm-body">
      <div v-if="store.loading" class="cm-empty">Loading…</div>
      <div v-else-if="!store.connections.length" class="cm-empty">
        <div class="cm-empty-icon">🪣</div>
        <div class="cm-empty-title">No connections yet</div>
        <div class="cm-empty-sub">Add your first S3 connection to get started.</div>
        <button class="btn btn-primary" style="margin-top: 16px" @click="openNew">
          + New Connection
        </button>
      </div>

      <div v-else class="cm-grid">
        <div
          v-for="conn in store.connections"
          :key="conn.id"
          class="conn-card"
          @dblclick="handleOpen(conn.id)"
        >
          <div class="conn-card-header">
            <span class="conn-icon">{{ providerIcon(conn) }}</span>
            <div class="conn-info">
              <div class="conn-name">{{ conn.name }}</div>
              <div class="conn-meta">{{ providerLabel(conn) }} · {{ conn.region }}</div>
            </div>
          </div>

          <div v-if="conn.endpoint" class="conn-endpoint" :title="conn.endpoint">
            {{ conn.endpoint }}
          </div>

          <!-- Test result inline -->
          <div
            v-if="testResult && testResult.id === conn.id"
            :class="testResult.ok ? 'success-msg' : 'error-msg'"
            style="margin: 8px 0 4px 0; font-size: 12px"
          >
            {{ testResult.msg }}
          </div>

          <div class="conn-actions">
            <button class="btn btn-primary" style="flex: 1" @click="handleOpen(conn.id)">
              Open
            </button>
            <button class="btn" :disabled="testingId === conn.id" @click="handleTest(conn.id)">
              {{ testingId === conn.id ? '…' : 'Test' }}
            </button>
            <button class="btn btn-ghost" title="Edit" @click="openEdit(conn)">✏️</button>
            <button class="btn btn-ghost" title="Delete" @click="handleDelete(conn.id)">🗑️</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Dialog -->
    <ConnectionDialog
      v-if="showDialog"
      :connection="editingConnection"
      @save="handleSave"
      @cancel="showDialog = false"
    />
  </div>
</template>

<style scoped>
.cm-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--color-bg);
}

.cm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.cm-title {
  display: flex;
  align-items: center;
  gap: 12px;
}
.cm-logo {
  font-size: 24px;
}
.cm-title h1 {
  font-size: 18px;
  font-weight: 700;
}

.cm-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.cm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--color-text-secondary);
  text-align: center;
  gap: 8px;
}
.cm-empty-icon {
  font-size: 48px;
}
.cm-empty-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text);
}
.cm-empty-sub {
  color: var(--color-text-secondary);
}

.cm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.conn-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 16px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.conn-card:hover {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 1px var(--color-accent) inset;
}

.conn-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.conn-icon {
  font-size: 28px;
}
.conn-info {
  flex: 1;
  min-width: 0;
}
.conn-name {
  font-weight: 600;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conn-meta {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.conn-endpoint {
  font-size: 11px;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conn-actions {
  display: flex;
  gap: 6px;
  margin-top: 4px;
}
</style>
