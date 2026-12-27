<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { usePage } from '../client/index.ts';
import { currentState, hasCurrent, isCurrent, sidebarFor, targetOf } from './links.ts';
import { MENU_ID, useMenu } from './menu.ts';
import { useSettings } from './options.ts';
import SocialLinks from './SocialLinks.vue';
import ThemeIcon from './ThemeIcon.vue';

// The sidebar, which on narrow screens is a menu with the header's links too.
const { page } = usePage();
const { labels, nav = [], sidebar, socialLinks = [] } = useSettings();
const groups = computed(() =>
  page.value.isNotFound || page.value.frontmatter['layout'] === 'home'
    ? []
    : sidebarFor(sidebar, page.value.url),
);
const { show } = useMenu(useTemplateRef<HTMLElement>('menu'));
</script>

<template>
  <div
    :id="MENU_ID"
    ref="menu"
    class="menu"
    :class="{ sidebar: groups.length }"
    popover="auto"
    @toggle="show"
  >
    <button
      type="button"
      class="pr-icon-button close"
      :aria-label="labels.closeMenu"
      :popovertarget="MENU_ID"
      popovertargetaction="hide"
    >
      <ThemeIcon name="close" />
    </button>
    <nav v-if="nav.length || socialLinks.length" class="nav" :aria-label="labels.mainNav">
      <ul>
        <li v-for="item in nav" :key="item.link">
          <a
            :href="item.link"
            v-bind="targetOf(item.link)"
            :aria-current="currentState(item, page.url)"
            >{{ item.text }}</a
          >
        </li>
      </ul>
      <div class="social"><SocialLinks /></div>
    </nav>
    <nav v-if="groups.length" :aria-label="labels.sidebar">
      <div v-for="group in groups" :key="group.text" class="group">
        <component
          :is="group.link ? 'a' : 'p'"
          v-if="group.link || !group.collapsed"
          class="title"
          :href="group.link"
          :aria-current="group.link && isCurrent(group.link, page.url) ? 'page' : undefined"
          >{{ group.text }}</component
        >
        <component
          :is="group.collapsed ? 'details' : 'div'"
          :open="group.collapsed ? hasCurrent(group, page.url) : undefined"
        >
          <summary v-if="group.collapsed" :aria-label="group.text" :class="{ title: !group.link }">
            <template v-if="!group.link">{{ group.text }}</template>
            <ThemeIcon name="chevron" />
          </summary>
          <ul>
            <li v-for="item in group.items" :key="item.link">
              <a
                :href="item.link"
                v-bind="targetOf(item.link)"
                :aria-current="isCurrent(item.link, page.url) ? 'page' : undefined"
                >{{ item.text }}</a
              >
            </li>
          </ul>
        </component>
      </div>
    </nav>
  </div>
</template>

<style scoped>
@layer pressroom {
  .menu {
    inset-block: 0;
    inset-inline: auto 0;
    inline-size: min(20rem, 100vw - 3rem);
    block-size: 100dvh;
    max-block-size: none;
    margin: 0;
    padding: 1rem var(--pr-gutter) 2rem;
    border: 0;
    overflow-y: auto;
    background: var(--pr-bg-soft);
    color: var(--pr-text);
    font-size: 0.875rem;
  }

  .menu::backdrop {
    background: rgb(0 0 0 / 0.5);
  }

  .close {
    margin-inline-start: auto;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li a {
    display: block;
    padding-block: 0.25rem;
    color: var(--pr-text-muted);
    font-weight: 500;
    line-height: 1.5rem;
    text-decoration: none;
  }

  a:hover,
  a[aria-current] {
    color: var(--pr-link);
  }

  .group {
    position: relative;
    margin-block-start: 0.75rem;
    padding-block-start: 0.75rem;
    border-block-start: 1px solid var(--pr-divider);
  }

  .title {
    display: block;
    margin: 0;
    padding-block: 0.25rem;
    padding-inline-end: 2rem;
    color: var(--pr-text);
    font-weight: 700;
    line-height: 1.5rem;
    text-decoration: none;
  }

  a.title:hover,
  a.title[aria-current] {
    color: var(--pr-link);
  }

  summary {
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  /* On the line of the title, which is a link of its own. */
  summary:not(.title) {
    position: absolute;
    inset-block-start: 0.75rem;
    inset-inline-end: 0;
    inline-size: 2rem;
    block-size: 2rem;
  }

  summary .pr-icon {
    position: absolute;
    inset-block-start: 0.5rem;
    inset-inline-end: 0.375rem;
    inline-size: 1rem;
    block-size: 1rem;
    color: var(--pr-text-muted);
  }

  summary.title {
    position: relative;
  }

  summary:dir(rtl) .pr-icon {
    rotate: 180deg;
  }

  details[open] summary .pr-icon {
    rotate: 90deg;
  }

  .social {
    display: flex;
    margin-block-start: 0.5rem;
  }

  @media (min-width: 60rem) {
    .menu.sidebar {
      display: block;
      position: sticky;
      inset-block: var(--pr-header-height) auto;
      inset-inline: auto;
      flex: none;
      inline-size: 17rem;
      block-size: calc(100dvh - var(--pr-header-height));
      padding-block-start: 0.75rem;
    }

    .group:first-child {
      border: 0;
    }

    .close,
    .nav {
      display: none;
    }
  }

  @media print {
    .menu.sidebar {
      display: none;
    }
  }
}
</style>
