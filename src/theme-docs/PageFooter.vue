<script setup lang="ts">
import { computed } from 'vue';
import { usePage } from '../client/index.ts';
import { neighbours, sidebarFor } from './links.ts';
import { useSettings } from './options.ts';

// A page can turn off each part in its frontmatter: `editLink: false`, and so on.
const { page, frontmatter, site } = usePage();
const { labels, editLink, lastUpdated, sidebar } = useSettings();

const isOn = (part: string) => frontmatter.value[part] !== false;
const editUrl = computed(() => (isOn('editLink') ? editLink?.(page.value) : undefined));

const updated = computed(() => {
  const time = page.value.lastUpdated;
  const isShown = typeof lastUpdated === 'function' ? lastUpdated(page.value) : lastUpdated;
  if (!isShown || time === undefined || !isOn('lastUpdated')) return undefined;
  const date = new Date(time);
  // The same day for every reader, as the page is prerendered.
  const format = new Intl.DateTimeFormat(site.lang ?? 'en', { dateStyle: 'long', timeZone: 'UTC' });
  return { iso: date.toISOString(), text: format.format(date) };
});

const pager = computed(() => {
  const { url } = page.value;
  const { previous, next } = neighbours(sidebarFor(sidebar, url), url);
  return [
    ...(previous && isOn('prev') ? [{ ...previous, rel: 'prev', label: labels.previous }] : []),
    ...(next && isOn('next') ? [{ ...next, rel: 'next', label: labels.next }] : []),
  ];
});
</script>

<template>
  <footer v-if="editUrl || updated || pager.length" class="footer">
    <p v-if="editUrl || updated" class="about">
      <a v-if="editUrl" :href="editUrl" target="_blank" rel="noreferrer">{{ labels.editLink }}</a>
      <span v-if="updated" class="updated">
        {{ labels.lastUpdated }}
        <!-- The browser may write dates another way than the Node that prerendered the page. -->
        <time :datetime="updated.iso" data-allow-mismatch="text">{{ updated.text }}</time>
      </span>
    </p>
    <nav v-if="pager.length" class="pager" :aria-label="labels.pager">
      <a v-for="item in pager" :key="item.rel" :href="item.link" :rel="item.rel" :class="item.rel">
        <span class="label">{{ item.label }}</span>
        {{ item.text }}
      </a>
    </nav>
  </footer>
</template>

<style scoped>
@layer pressroom {
  .footer {
    margin-block-start: 4rem;
    font-size: 0.875rem;
  }

  .about {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    margin: 0;
    padding-block-end: 1rem;
  }

  .about a {
    color: var(--pr-link);
    font-weight: 500;
    text-decoration: none;
  }

  .about a:hover {
    color: var(--pr-link-hover);
  }

  .updated {
    margin-inline-start: auto;
    color: var(--pr-text-muted);
  }

  .pager {
    display: grid;
    gap: 0.75rem;
    border-block-start: 1px solid var(--pr-divider);
    padding-block-start: 1.5rem;
  }

  .pager a {
    display: block;
    border: 1px solid var(--pr-divider);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    color: var(--pr-link);
    font-weight: 500;
    line-height: 1.5;
    text-decoration: none;
  }

  .pager a:hover {
    border-color: var(--pr-link);
  }

  .next {
    text-align: end;
  }

  .label {
    display: block;
    color: var(--pr-text-muted);
    font-size: 0.75rem;
  }

  @media (min-width: 40rem) {
    .pager {
      grid-template-columns: 1fr 1fr;
    }

    .next {
      grid-column: 2;
    }
  }

  @media print {
    .footer {
      display: none;
    }
  }
}
</style>
