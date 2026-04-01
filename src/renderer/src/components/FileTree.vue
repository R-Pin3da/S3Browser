<script setup lang="ts">
// TreeNode is imported at module level in the <script> block below

const props = defineProps<{
  nodes: TreeNode[]
  currentBucket: string
  currentPrefix: string
}>()

const emit = defineEmits<{
  navigate: [bucket: string, prefix: string]
  expand: [node: TreeNode]
}>()

function handleNodeClick(node: TreeNode): void {
  emit('navigate', node.bucket, node.prefix)
  if (!node.expanded) {
    emit('expand', node)
  }
}

function isActive(node: TreeNode): boolean {
  return node.bucket === props.currentBucket && node.prefix === props.currentPrefix
}
</script>

<template>
  <div class="tree-root">
    <div class="tree-section-label">Buckets</div>
    <template v-for="bucket in nodes" :key="bucket.bucket">
      <!-- Bucket row -->
      <div
        class="tree-node"
        :class="{ active: isActive(bucket) }"
        style="padding-left: 8px"
        @click="handleNodeClick(bucket)"
      >
        <span class="tree-expander" @click.stop="emit('expand', bucket)">
          {{ bucket.children.length || !bucket.loaded ? (bucket.expanded ? '▾' : '▸') : '' }}
        </span>
        <span class="tree-icon">🪣</span>
        <span class="tree-label">{{ bucket.name }}</span>
      </div>

      <!-- Children (recursive) -->
      <template v-if="bucket.expanded">
        <TreeNodeRecursive
          v-for="child in bucket.children"
          :key="child.prefix"
          :node="child"
          :current-bucket="currentBucket"
          :current-prefix="currentPrefix"
          :depth="1"
          @navigate="emit('navigate', $event[0], $event[1])"
          @expand="emit('expand', $event)"
        />
      </template>
    </template>
  </div>
</template>

<script lang="ts">
/* eslint-disable vue/one-component-per-file */
import { defineComponent, h } from 'vue'
import type { PropType } from 'vue'
import type { TreeNode } from '@renderer/stores/explorer'

const TreeNodeRecursive: ReturnType<typeof defineComponent> = defineComponent({
  name: 'TreeNodeRecursive',
  props: {
    node: { type: Object as PropType<TreeNode>, required: true },
    currentBucket: { type: String, required: true },
    currentPrefix: { type: String, required: true },
    depth: { type: Number, default: 1 }
  },
  emits: ['navigate', 'expand'],
  setup(props, { emit }) {
    return () => {
      const node = props.node
      const active = node.bucket === props.currentBucket && node.prefix === props.currentPrefix
      const indent = 8 + props.depth * 16

      const children = node.expanded
        ? node.children.map((child) =>
            h(TreeNodeRecursive, {
              node: child,
              currentBucket: props.currentBucket,
              currentPrefix: props.currentPrefix,
              depth: props.depth + 1,
              onNavigate: (e: [string, string]) => emit('navigate', e),
              onExpand: (n: TreeNode) => emit('expand', n)
            })
          )
        : []

      const expander = h(
        'span',
        {
          class: 'tree-expander',
          onClick: (e: MouseEvent) => {
            e.stopPropagation()
            emit('expand', node)
          }
        },
        node.loaded && node.children.length === 0 ? '' : node.expanded ? '▾' : '▸'
      )

      const row = h(
        'div',
        {
          class: ['tree-node', active ? 'active' : ''],
          style: { paddingLeft: `${indent}px` },
          onClick: () => emit('navigate', [node.bucket, node.prefix])
        },
        [
          expander,
          h('span', { class: 'tree-icon' }, '📁'),
          h('span', { class: 'tree-label' }, node.name)
        ]
      )

      return h('div', [row, ...children])
    }
  }
})

export default { components: { TreeNodeRecursive } }
</script>

<style scoped>
.tree-root {
  padding: 8px 0;
  user-select: none;
}
.tree-section-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 4px 12px 8px;
}
</style>

<style>
.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  cursor: pointer;
  color: var(--color-text);
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
}
.tree-node:hover {
  background: var(--color-surface-3);
}
.tree-node.active {
  background: rgba(74, 158, 255, 0.15);
  color: var(--color-accent);
}
.tree-expander {
  width: 14px;
  text-align: center;
  font-size: 10px;
  color: var(--color-text-muted);
  flex-shrink: 0;
}
.tree-icon {
  flex-shrink: 0;
}
.tree-label {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
