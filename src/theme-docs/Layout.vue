<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';
import { useHead, usePage } from '../client/index.ts';
import { APPEARANCE_SCRIPT } from './appearance.ts';
import HomePage from './HomePage.vue';
import NotFoundPage from './NotFoundPage.vue';
import { useSettings } from './options.ts';
import PageFooter from './PageFooter.vue';
import PageOutline from './PageOutline.vue';
import SiteHeader from './SiteHeader.vue';
import SiteMenu from './SiteMenu.vue';

const { page, frontmatter } = usePage();
const { labels, footer } = useSettings();
useHead({ script: [{ innerHTML: APPEARANCE_SCRIPT }] });

// A page starts from its top for the keyboard and screen readers too, as when a browser loads it.
const top = useTemplateRef('top');
watch(
  () => page.value.url,
  () => top.value?.focus({ preventScroll: true }),
  { flush: 'post' },
);
</script>

<template>
  <span ref="top" class="pr-top" tabindex="-1" />
  <a class="pr-skip" href="#pr-content">{{ labels.skipToContent }}</a>
  <SiteHeader />
  <div class="pr-body">
    <SiteMenu />
    <main id="pr-content" class="pr-main" tabindex="-1">
      <NotFoundPage v-if="page.isNotFound" />
      <HomePage v-else-if="frontmatter['layout'] === 'home'" />
      <div v-else class="pr-page">
        <PageOutline />
        <div class="pr-text">
          <div class="pr-doc"><Content /></div>
          <PageFooter />
        </div>
      </div>
    </main>
  </div>
  <footer v-if="footer" class="pr-footer">{{ footer }}</footer>
</template>
