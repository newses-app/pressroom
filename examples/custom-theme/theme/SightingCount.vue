<script setup lang="ts">
import { computed, ref } from 'vue';
import { data } from './sightings.data.ts';

const extra = ref(0);
const total = computed(() => data.reduce((sum, { count }) => sum + count, extra.value));
</script>

<template>
  <p>
    <strong>{{ total }}</strong> sightings of {{ data.map(({ bird }) => bird).join(' and ') }}.
    <button type="button" @click="extra++">Add one</button>
  </p>
</template>
