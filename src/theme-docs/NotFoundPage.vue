<script setup lang="ts">
import Button from './Button.vue';
import { useSettings } from './options.ts';

const { labels, notFound = {} } = useSettings();
const {
  title = 'Page not found',
  text = "This page doesn't exist, or has moved.",
  links = [{ text: labels.home, link: '/' }],
} = notFound;
</script>

<template>
  <div class="not-found">
    <p class="code">404</p>
    <h1>{{ title }}</h1>
    <p>{{ text }}</p>
    <ul>
      <li v-for="item in links" :key="item.link">
        <Button :href="item.link" theme="alt">{{ item.text }}</Button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
@layer pressroom {
  .not-found {
    padding-block: 4rem;
    text-align: center;
  }

  .code {
    margin: 0;
    font-size: 4rem;
    font-weight: 600;
    line-height: 1;
  }

  h1 {
    margin-block: 1rem;
    font-size: 1.5rem;
  }

  p {
    color: var(--pr-text-muted);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;
    margin-block: 1.5rem 0;
    padding: 0;
    list-style: none;
  }
}
</style>
