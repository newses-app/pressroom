<script setup lang="ts">
import { computed } from 'vue';
import { targetOf } from './links.ts';

// A link that looks like a button. Other attributes, such as `target`, go on the link.
const { href, theme = 'brand' } = defineProps<{ href: string; theme?: 'brand' | 'alt' }>();
const target = computed(() => targetOf(href));
</script>

<template>
  <a class="pr-button" :class="theme" :href="href" v-bind="target"><slot /></a>
</template>

<style scoped>
@layer pressroom {
  /* As specific as the links in a page's text, whose look it doesn't take. */
  a.pr-button.pr-button {
    display: inline-block;
    padding: 0 1.25rem;
    border-radius: 1.25rem;
    background: var(--pr-brand);
    color: var(--pr-on-brand);
    font-size: 0.875rem;
    font-weight: 600;
    line-height: 2.5rem;
    text-align: center;
    text-decoration: none;
  }

  a.pr-button.pr-button:hover {
    background: var(--pr-brand-hover);
    color: var(--pr-on-brand);
  }

  a.pr-button.pr-button.alt {
    background: var(--pr-soft);
    color: var(--pr-text);
  }

  a.pr-button.pr-button.alt:hover {
    background: var(--pr-soft-hover);
  }
}
</style>
