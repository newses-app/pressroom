<script setup lang="ts">
const { type = 'info' } = defineProps<{ type?: 'info' | 'warning' }>();
</script>

<template>
  <span class="pr-badge" :class="type"><slot /></span>
</template>

<style scoped>
@layer pressroom {
  .pr-badge {
    display: inline-block;
    padding: 0 0.625rem;
    border-radius: 0.75rem;
    background: var(--pr-soft);
    color: var(--pr-text-muted);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.375rem;
    vertical-align: middle;
    white-space: nowrap;
  }

  .pr-badge.warning {
    background: var(--pr-warning-soft);
    color: var(--pr-warning);
  }
}
</style>
