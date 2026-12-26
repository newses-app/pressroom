<script setup lang="ts">
import { usePage } from '@newses/pressroom/client';

const { page, pages, site } = usePage();
const posts = pages
  .filter((entry) => entry.frontmatter['date'])
  .sort((a, b) => String(b.frontmatter['date']).localeCompare(String(a.frontmatter['date'])));
</script>

<template>
  <header>
    <a href="/">{{ site.title }}</a>
  </header>
  <main>
    <template v-if="page.isNotFound">
      <h1>Page not found</h1>
      <p><a href="/">Back to the notes</a></p>
    </template>
    <Content v-else />
    <ul v-if="page.url === '/'">
      <li v-for="post in posts" :key="post.url">
        <a :href="post.url">{{ post.title }}</a>
      </li>
    </ul>
  </main>
</template>

<style>
body {
  max-inline-size: 40rem;
  margin-inline: auto;
  padding: 1rem;
  font-family: system-ui, sans-serif;
  line-height: 1.6;
}
</style>
