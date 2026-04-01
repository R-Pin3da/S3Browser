<script setup lang="ts">
import { ref, watch } from 'vue'
import type { Connection, ConnectionInput } from '@shared/types'

const props = defineProps<{
  connection: Connection | null
}>()

const emit = defineEmits<{
  save: [input: ConnectionInput, id?: string]
  cancel: []
}>()

const form = ref<ConnectionInput>({
  name: '',
  region: 'us-east-1',
  accessKeyId: '',
  secretAccessKey: '',
  endpoint: '',
  pathStyle: false,
  defaultBucket: '',
  defaultPath: ''
})

const showSecret = ref(false)
const saving = ref(false)
const errors = ref<Partial<Record<keyof ConnectionInput, string>>>({})

// Populate form when editing
watch(
  () => props.connection,
  (conn) => {
    if (conn) {
      form.value = {
        name: conn.name,
        region: conn.region,
        accessKeyId: conn.accessKeyId,
        secretAccessKey: '', // must re-enter on edit
        endpoint: conn.endpoint ?? '',
        pathStyle: conn.pathStyle ?? false,
        defaultBucket: conn.defaultBucket ?? '',
        defaultPath: conn.defaultPath ?? conn.defaultBucket ?? ''
      }
    } else {
      form.value = {
        name: '',
        region: 'us-east-1',
        accessKeyId: '',
        secretAccessKey: '',
        endpoint: '',
        pathStyle: false,
        defaultBucket: '',
        defaultPath: ''
      }
    }
    errors.value = {}
  },
  { immediate: true }
)

function validate(): boolean {
  errors.value = {}
  if (!form.value.name.trim()) errors.value.name = 'Required'
  if (!form.value.region.trim()) errors.value.region = 'Required'
  if (!form.value.accessKeyId.trim()) errors.value.accessKeyId = 'Required'
  if (!props.connection && !form.value.secretAccessKey.trim())
    errors.value.secretAccessKey = 'Required'
  return Object.keys(errors.value).length === 0
}

async function handleSubmit(): Promise<void> {
  if (!validate()) return
  saving.value = true
  try {
    const input: ConnectionInput = {
      ...form.value,
      endpoint: form.value.endpoint?.trim() || undefined,
      defaultBucket: form.value.defaultBucket?.trim() || undefined,
      defaultPath: form.value.defaultPath?.trim() || undefined
    }
    emit('save', input, props.connection?.id)
  } finally {
    saving.value = false
  }
}

const AWS_REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'eu-central-1',
  'eu-north-1',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-northeast-1',
  'ap-south-1',
  'ca-central-1',
  'sa-east-1',
  'auto'
]
</script>

<template>
  <div class="overlay" @click.self="emit('cancel')">
    <div class="dialog" role="dialog" aria-modal="true">
      <div class="dialog-header">
        <h2>{{ connection ? 'Edit Connection' : 'New Connection' }}</h2>
        <button class="btn-icon" @click="emit('cancel')">✕</button>
      </div>

      <form @submit.prevent="handleSubmit">
        <!-- Name -->
        <div class="form-group">
          <label for="conn-name">Name *</label>
          <input
            id="conn-name"
            v-model="form.name"
            type="text"
            placeholder="My S3 Bucket"
            autofocus
          />
          <span v-if="errors.name" class="field-error">{{ errors.name }}</span>
        </div>

        <!-- Endpoint (optional) -->
        <div class="form-group">
          <label for="conn-endpoint"
            >Endpoint URL <span class="optional">(optional — leave blank for AWS)</span></label
          >
          <input
            id="conn-endpoint"
            v-model="form.endpoint"
            type="url"
            placeholder="https://your-minio-host.com or https://xxx.r2.cloudflarestorage.com"
          />
        </div>

        <!-- Region -->
        <div class="form-group">
          <label for="conn-region">Region *</label>
          <select id="conn-region" v-model="form.region">
            <option v-for="r in AWS_REGIONS" :key="r" :value="r">{{ r }}</option>
            <option value="__custom__">Custom…</option>
          </select>
          <input
            v-if="form.region === '__custom__'"
            v-model="form.region"
            type="text"
            placeholder="ap-southeast-3"
            style="margin-top: 6px"
          />
          <span v-if="errors.region" class="field-error">{{ errors.region }}</span>
        </div>

        <!-- Path Style -->
        <div class="form-group form-check">
          <label class="check-label">
            <input v-model="form.pathStyle" type="checkbox" />
            Force path style (required for MinIO)
          </label>
        </div>

        <!-- Access Key -->
        <div class="form-group">
          <label for="conn-key">Access Key ID *</label>
          <input
            id="conn-key"
            v-model="form.accessKeyId"
            type="text"
            placeholder="AKIAIOSFODNN7EXAMPLE"
            autocomplete="off"
            spellcheck="false"
          />
          <span v-if="errors.accessKeyId" class="field-error">{{ errors.accessKeyId }}</span>
        </div>

        <!-- Secret Key -->
        <div class="form-group">
          <label for="conn-secret">
            Secret Access Key
            {{ connection ? '(leave blank to keep existing)' : '*' }}
          </label>
          <div class="secret-input">
            <input
              id="conn-secret"
              v-model="form.secretAccessKey"
              :type="showSecret ? 'text' : 'password'"
              placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
              autocomplete="new-password"
              spellcheck="false"
            />
            <button
              type="button"
              class="btn-icon secret-toggle"
              :title="showSecret ? 'Hide' : 'Show'"
              @click="showSecret = !showSecret"
            >
              {{ showSecret ? '🙈' : '👁️' }}
            </button>
          </div>
          <span v-if="errors.secretAccessKey" class="field-error">{{
            errors.secretAccessKey
          }}</span>
        </div>

        <!-- Default bucket (optional) -->
        <div class="form-group">
          <label for="conn-bucket">Default Bucket <span class="optional">(optional)</span></label>
          <input
            id="conn-bucket"
            v-model="form.defaultBucket"
            type="text"
            placeholder="my-bucket"
          />
        </div>

        <!-- Default startup path (optional) -->
        <div class="form-group">
          <label for="conn-path">Default Path <span class="optional">(optional)</span></label>
          <input
            id="conn-path"
            v-model="form.defaultPath"
            type="text"
            placeholder="my-bucket/folder/subfolder"
          />
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn btn-ghost" @click="emit('cancel')">Cancel</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? 'Saving…' : connection ? 'Save Changes' : 'Create Connection' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.field-error {
  display: block;
  color: var(--color-danger);
  font-size: 11px;
  margin-top: 4px;
}
.optional {
  color: var(--color-text-muted);
  font-weight: normal;
  font-size: 11px;
}
.form-check {
  display: flex;
  align-items: center;
}
.check-label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text);
  font-size: 13px;
  cursor: pointer;
}
.check-label input[type='checkbox'] {
  width: auto;
  cursor: pointer;
}
.secret-input {
  position: relative;
  display: flex;
}
.secret-input input {
  padding-right: 36px;
}
.secret-toggle {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
}
</style>
