<script setup lang="ts">
import type { ExplorerEntry } from '@renderer/stores/explorer'

defineProps<{
  entries: ExplorerEntry[]
  selection: Set<string>
}>()

const emit = defineEmits<{
  open: [entry: ExplorerEntry]
  select: [payload: { key: string; ctrlOrMeta: boolean; shift: boolean }]
  contextmenu: [payload: { event: MouseEvent; entry: ExplorerEntry }]
}>()

function formatSize(bytes: number): string {
  if (bytes === 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0)} ${units[i]}`
}

function formatDate(iso: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function fileIcon(entry: ExplorerEntry): string {
  if (entry.type === 'folder') return '📁'
  const ext = entry.name.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    jpg: '🖼️',
    jpeg: '🖼️',
    png: '🖼️',
    gif: '🖼️',
    webp: '🖼️',
    svg: '🖼️',
    mp4: '🎬',
    mkv: '🎬',
    avi: '🎬',
    mov: '🎬',
    webm: '🎬',
    mp3: '🎵',
    wav: '🎵',
    flac: '🎵',
    m4a: '🎵',
    pdf: '📄',
    doc: '📝',
    docx: '📝',
    xls: '📊',
    xlsx: '📊',
    zip: '🗜️',
    gz: '🗜️',
    tar: '🗜️',
    rar: '🗜️',
    '7z': '🗜️',
    json: '📋',
    xml: '📋',
    yaml: '📋',
    yml: '📋',
    csv: '📋',
    js: '⚙️',
    ts: '⚙️',
    py: '⚙️',
    sh: '⚙️',
    txt: '📃',
    html: '🌐',
    css: '🎨'
  }
  return map[ext] ?? '📄'
}

function handleClick(event: MouseEvent, entry: ExplorerEntry): void {
  emit('select', {
    key: entry.key,
    ctrlOrMeta: event.ctrlKey || event.metaKey,
    shift: event.shiftKey
  })
}
</script>

<template>
  <div class="file-list-root">
    <div v-if="!entries.length" class="fl-empty">
      <div style="font-size: 32px">📂</div>
      <div>This folder is empty</div>
    </div>

    <table v-else class="fl-table">
      <thead>
        <tr>
          <th class="th-name">Name</th>
          <th class="th-size">Size</th>
          <th class="th-date">Last Modified</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="entry in entries"
          :key="entry.key"
          :class="['fl-row', selection.has(entry.key) ? 'selected' : '']"
          @click="handleClick($event, entry)"
          @dblclick="emit('open', entry)"
          @contextmenu.prevent="emit('contextmenu', { event: $event, entry })"
        >
          <td class="td-name">
            <span class="file-icon">{{ fileIcon(entry) }}</span>
            <span class="file-name">{{ entry.name }}</span>
          </td>
          <td class="td-size">{{ entry.type === 'folder' ? '—' : formatSize(entry.size) }}</td>
          <td class="td-date">{{ formatDate(entry.lastModified) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.file-list-root {
  height: 100%;
  overflow-y: auto;
  user-select: none;
}

.fl-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  gap: 8px;
  color: var(--color-text-muted);
  font-size: 14px;
}

.fl-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

thead tr {
  background: var(--color-surface);
  position: sticky;
  top: 0;
  z-index: 1;
}

th {
  text-align: left;
  padding: 8px 12px;
  font-weight: 500;
  color: var(--color-text-secondary);
  font-size: 12px;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.th-size,
.td-size {
  width: 100px;
  text-align: right;
}
.th-date,
.td-date {
  width: 180px;
  white-space: nowrap;
}

.fl-row {
  cursor: default;
  border-bottom: 1px solid rgba(58, 64, 82, 0.4);
  transition: background 0.08s;
}
.fl-row:hover {
  background: var(--color-surface-2);
}
.fl-row.selected {
  background: rgba(74, 158, 255, 0.15);
}
.fl-row:last-child {
  border-bottom: none;
}

td {
  padding: 7px 12px;
  color: var(--color-text);
}

.td-size,
.td-date {
  color: var(--color-text-secondary);
}

.td-name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.file-icon {
  flex-shrink: 0;
  font-size: 15px;
}
.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
