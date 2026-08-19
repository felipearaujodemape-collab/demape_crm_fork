<template>
  <div class="min-w-0">
    <dt class="text-xs text-ink-gray-5">{{ label }}</dt>
    <dd class="mt-0.5 break-words text-sm-medium text-ink-gray-8">
      {{ value || '—' }}
    </dd>
  </div>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '' },
})
</script>
