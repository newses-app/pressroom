<script setup lang="ts">
import { usePage } from '../client/index.ts';
import Button from './Button.vue';
import { targetOf } from './links.ts';

interface HomeFrontmatter {
  hero?: {
    name?: string;
    text?: string;
    tagline?: string;
    image?: { src: string; alt?: string };
    actions?: { text: string; link: string; theme?: 'brand' | 'alt' }[];
  };
  features?: { title: string; details: string; link?: string; linkText?: string }[];
}

// `layout: home`: what its frontmatter says, then its text.
const { frontmatter, site } = usePage<HomeFrontmatter>();
</script>

<template>
  <div class="home">
    <div v-if="frontmatter.hero" class="hero">
      <div>
        <h1>
          <span class="name">{{ frontmatter.hero.name ?? site.title }}</span>
          {{ frontmatter.hero.text }}
        </h1>
        <p v-if="frontmatter.hero.tagline" class="tagline">{{ frontmatter.hero.tagline }}</p>
        <div v-if="frontmatter.hero.actions?.length" class="actions">
          <Button
            v-for="action in frontmatter.hero.actions"
            :key="action.link"
            :href="action.link"
            :theme="action.theme ?? 'brand'"
            >{{ action.text }}</Button
          >
        </div>
      </div>
      <img
        v-if="frontmatter.hero.image"
        :src="frontmatter.hero.image.src"
        :alt="frontmatter.hero.image.alt ?? ''"
      />
    </div>
    <ul v-if="frontmatter.features?.length" class="features">
      <li v-for="feature in frontmatter.features" :key="feature.title">
        <h2>{{ feature.title }}</h2>
        <p>{{ feature.details }}</p>
        <a v-if="feature.link" :href="feature.link" v-bind="targetOf(feature.link)">{{
          feature.linkText ?? feature.title
        }}</a>
      </li>
    </ul>
    <div class="pr-doc"><Content /></div>
  </div>
</template>

<style scoped>
@layer pressroom {
  .home {
    max-inline-size: 72rem;
    margin-inline: auto;
  }

  .hero {
    display: grid;
    gap: 2rem;
    align-items: center;
    padding-block: 2rem 3rem;
  }

  h1 {
    margin: 0;
    font-size: clamp(2rem, 1.25rem + 3vw, 3.5rem);
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }

  .name {
    display: block;
    color: var(--pr-link);
  }

  .tagline {
    max-inline-size: 36rem;
    margin-block: 1rem 0;
    color: var(--pr-text-muted);
    font-size: 1.25rem;
    font-weight: 500;
    line-height: 1.6;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-block-start: 2rem;
  }

  .hero img {
    inline-size: 8rem;
    order: -1;
  }

  .features {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr));
    gap: 1rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .features li {
    position: relative;
    border: 1px solid var(--pr-bg-soft);
    border-radius: 0.75rem;
    padding: 1.5rem;
    background: var(--pr-bg-soft);
  }

  .features li:has(a:hover) {
    border-color: var(--pr-link);
  }

  h2 {
    margin: 0;
    font-size: 1rem;
    line-height: 1.5rem;
  }

  .features p {
    margin-block: 0.5rem 0;
    color: var(--pr-text-muted);
    font-size: 0.875rem;
    line-height: 1.5rem;
  }

  .features a {
    display: inline-block;
    margin-block-start: 0.5rem;
    color: var(--pr-link);
    font-size: 0.875rem;
    font-weight: 500;
    text-decoration: none;
  }

  /* The whole card leads where its link does. */
  .features a::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }

  @media (min-width: 60rem) {
    .hero {
      grid-template-columns: 1fr auto;
      padding-block: 4rem;
    }

    .hero img {
      inline-size: 20rem;
      order: 0;
    }
  }
}
</style>
