<script setup lang="ts">
import { onMounted, onUnmounted, nextTick, ref } from 'vue'

interface MenuItem {
  label: string
  action?: () => void
  danger?: boolean
  separator?: boolean
}

const props = defineProps<{
  x: number
  y: number
  items: MenuItem[]
}>()

const emit = defineEmits<{ close: [] }>()

const menuRef = ref<HTMLElement | null>(null)
const adjustedX = ref(props.x)
const adjustedY = ref(props.y)

onMounted(async () => {
  await nextTick()
  if (menuRef.value) {
    const rect = menuRef.value.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    adjustedX.value = props.x + rect.width > vw ? props.x - rect.width : props.x
    adjustedY.value = props.y + rect.height > vh ? props.y - rect.height : props.y
  }
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
})

function handleOutsideClick(): void {
  emit('close')
}

function handleItem(item: MenuItem): void {
  item.action?.()
  emit('close')
}
</script>

<template>
  <div
    ref="menuRef"
    class="ctx-menu"
    :style="{ left: adjustedX + 'px', top: adjustedY + 'px' }"
    @click.stop
    @contextmenu.stop.prevent
  >
    <template v-for="(item, i) in items" :key="i">
      <div v-if="item.separator" class="ctx-menu-sep" />
      <div v-else class="ctx-menu-item" :class="{ danger: item.danger }" @click="handleItem(item)">
        {{ item.label }}
      </div>
    </template>
  </div>
</template>
