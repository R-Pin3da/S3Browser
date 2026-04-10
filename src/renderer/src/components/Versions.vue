<script setup lang="ts">
import { reactive } from 'vue'

const versions = reactive({
  electron: '-',
  chrome: '-',
  node: '-'
})

const electronVersions = (
  window as Window & {
    electron?: { process?: { versions?: Record<string, string> } }
  }
).electron?.process?.versions

if (electronVersions) {
  versions.electron = electronVersions.electron ?? versions.electron
  versions.chrome = electronVersions.chrome ?? versions.chrome
  versions.node = electronVersions.node ?? versions.node
}
</script>

<template>
  <ul class="versions">
    <li class="electron-version">Electron v{{ versions.electron }}</li>
    <li class="chrome-version">Chromium v{{ versions.chrome }}</li>
    <li class="node-version">Node v{{ versions.node }}</li>
  </ul>
</template>
