<script setup lang="ts">
import { usePage, useSearch } from '../client/index.ts';
import { toggleAppearance } from './appearance.ts';
import { currentState, targetOf } from './links.ts';
import { MENU_ID } from './menu.ts';
import { useSettings } from './options.ts';
import SiteSearch from './SiteSearch.vue';
import SocialLinks from './SocialLinks.vue';
import ThemeIcon from './ThemeIcon.vue';

const { page, site } = usePage();
const { labels, logo, nav = [] } = useSettings();
const hasSearch = useSearch() !== undefined;
</script>

<template>
  <header class="header">
    <div class="bar">
      <a class="title" href="/">
        <img v-if="logo" :src="logo" alt="" width="24" height="24" />
        {{ site.title }}
      </a>
      <SiteSearch v-if="hasSearch" />
      <nav v-if="nav.length" class="nav" :aria-label="labels.mainNav">
        <a
          v-for="item in nav"
          :key="item.link"
          :href="item.link"
          v-bind="targetOf(item.link)"
          :aria-current="currentState(item, page.url)"
          >{{ item.text }}</a
        >
      </nav>
      <div class="social"><SocialLinks /></div>
      <button
        type="button"
        class="pr-icon-button"
        :aria-label="labels.appearance"
        :title="labels.appearance"
        @click="toggleAppearance"
      >
        <!-- Styles pick one: which it is isn't known when the page is prerendered. -->
        <ThemeIcon class="sun" name="sun" />
        <ThemeIcon class="moon" name="moon" />
      </button>
      <button
        type="button"
        class="pr-icon-button menu"
        :aria-label="labels.menu"
        :popovertarget="MENU_ID"
      >
        <ThemeIcon name="menu" />
      </button>
    </div>
  </header>
</template>

<style scoped>
@layer pressroom {
  .header {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    border-block-end: 1px solid var(--pr-divider);
    background: var(--pr-bg);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    max-inline-size: var(--pr-width);
    block-size: var(--pr-header-height);
    margin-inline: auto;
    padding-inline: var(--pr-gutter);
  }

  .title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-inline-end: auto;
    color: var(--pr-text);
    font-weight: 600;
    text-decoration: none;
  }

  .nav,
  .social {
    display: none;
  }

  html:not(.dark) .moon,
  html.dark .sun {
    display: none;
  }

  @media (min-width: 60rem) {
    .nav,
    .social {
      display: flex;
      align-items: center;
    }

    .nav a {
      padding: 0.5rem 0.75rem;
      color: var(--pr-text);
      font-size: 0.875rem;
      font-weight: 500;
      text-decoration: none;
    }

    .nav a:hover,
    .nav a[aria-current] {
      color: var(--pr-link);
    }

    .menu {
      display: none;
    }
  }

  @media print {
    .header {
      display: none;
    }
  }
}
</style>
