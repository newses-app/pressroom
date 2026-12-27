<script setup lang="ts">
import { computed } from 'vue';
import { usePage } from '../client/index.ts';
import { useSettings } from './options.ts';
import { useCurrentHeading } from './outline.ts';
import ThemeIcon from './ThemeIcon.vue';

// Beside the page on wide screens, and folded above it on others.
const { page, headings } = usePage();
const { labels } = useSettings();
const sections = computed(() => headings.value.filter(({ level }) => level === 2));
const current = useCurrentHeading(sections);
</script>

<template>
  <template v-if="sections.length">
    <details :key="page.url" class="outline above">
      <summary>{{ labels.outline }}<ThemeIcon name="chevron" /></summary>
      <ul>
        <li v-for="{ id, text } in sections" :key="id">
          <a :href="`#${id}`">{{ text }}</a>
        </li>
      </ul>
    </details>
    <nav class="outline beside" :aria-label="labels.outline">
      <p>{{ labels.outline }}</p>
      <ul>
        <li v-for="{ id, text } in sections" :key="id">
          <a :href="`#${id}`" :aria-current="id === current ? 'location' : undefined">{{ text }}</a>
        </li>
      </ul>
    </nav>
  </template>
</template>

<style scoped>
@layer pressroom {
  .outline {
    font-size: 0.8125rem;
    line-height: 1.5rem;
  }

  p,
  summary {
    margin: 0;
    font-weight: 600;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  a {
    display: block;
    padding-block: 0.125rem;
    color: var(--pr-text-muted);
    text-decoration: none;
  }

  a:hover,
  a[aria-current] {
    color: var(--pr-link);
  }

  .above {
    margin-block-end: 1.5rem;
    border: 1px solid var(--pr-divider);
    border-radius: 0.5rem;
    padding: 0.5rem 1rem;
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary .pr-icon {
    inline-size: 1rem;
    block-size: 1rem;
  }

  summary:dir(rtl) .pr-icon {
    rotate: 180deg;
  }

  details[open] summary .pr-icon {
    rotate: 90deg;
  }

  .beside {
    display: none;
  }

  @media (min-width: 80rem) {
    .above {
      display: none;
    }

    .beside {
      display: block;
      position: sticky;
      inset-block-start: calc(var(--pr-header-height) + 2rem);
      order: 1;
      flex: none;
      align-self: flex-start;
      inline-size: 14rem;
      max-block-size: calc(100dvh - var(--pr-header-height) - 4rem);
      overflow-y: auto;
      border-inline-start: 1px solid var(--pr-divider);
      padding-inline-start: 1rem;
    }
  }

  @media print {
    .outline {
      display: none;
    }
  }
}
</style>
