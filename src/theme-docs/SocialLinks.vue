<script setup lang="ts">
import { useSettings } from './options.ts';
import ThemeIcon from './ThemeIcon.vue';

const NAMES = { github: 'GitHub' };
const { socialLinks = [] } = useSettings();
</script>

<template>
  <a
    v-for="{ icon, link } in socialLinks"
    :key="link"
    class="pr-icon-button"
    :href="link"
    :aria-label="NAMES[icon]"
    target="_blank"
    rel="noreferrer"
  >
    <ThemeIcon :name="icon" />
  </a>
</template>
