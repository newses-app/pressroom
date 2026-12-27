<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from 'vue';
import { type Search, useSearch } from '../client/index.ts';
import { useSettings } from './options.ts';
import { highlight, move } from './search.ts';
import ThemeIcon from './ThemeIcon.vue';

const LIST_ID = 'pr-search-results';
const MAX_RESULTS = 16;
const resultId = (position: number) => `pr-search-result-${position}`;

const { labels } = useSettings();
const load = useSearch();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const input = useTemplateRef<HTMLInputElement>('input');

const search = shallowRef<Search>();
const hasFailed = ref(false);
const query = ref('');
const results = computed(() => search.value?.(query.value).slice(0, MAX_RESULTS) ?? []);
/** The position of the result that Enter opens. */
const active = ref(0);
const status = computed(() => {
  if (hasFailed.value) return labels.searchFailed;
  return search.value && query.value.trim() && !results.value.length ? labels.noResults : '';
});

async function open() {
  dialog.value?.showModal();
  input.value?.select();
  hasFailed.value = false;
  try {
    search.value = await load?.();
  } catch {
    hasFailed.value = true;
  }
}

function close() {
  dialog.value?.close();
}

// Focus stays in the text field, as in other fields with suggestions.
function onKeydown(event: KeyboardEvent) {
  // Those keys choose a character while one is being composed.
  if (event.isComposing || !results.value.length) return;
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (step) {
    event.preventDefault();
    active.value = move(active.value, step, results.value.length);
    void nextTick(() => {
      document.getElementById(resultId(active.value))?.scrollIntoView({ block: 'nearest' });
    });
  } else if (event.key === 'Enter') {
    event.preventDefault();
    document.getElementById(resultId(active.value))?.click();
  }
}

/** Leaves the search open for a click that opens the page elsewhere. */
function onChoose(event: MouseEvent) {
  if (!event.ctrlKey && !event.metaKey && !event.shiftKey) close();
}

// Known in the browser only.
const isMac = ref<boolean>();

function onShortcut(event: KeyboardEvent) {
  const isCommand = isMac.value ? event.metaKey : event.ctrlKey;
  if (!isCommand || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'k') return;
  event.preventDefault();
  if (dialog.value?.open) close();
  else void open();
}

onMounted(() => {
  isMac.value = /Mac|iPhone|iPad/.test(navigator.userAgent);
  document.addEventListener('keydown', onShortcut);
});
onUnmounted(() => {
  document.removeEventListener('keydown', onShortcut);
});
</script>

<template>
  <button
    type="button"
    class="open"
    :aria-keyshortcuts="isMac === undefined ? undefined : isMac ? 'Meta+K' : 'Control+K'"
    @click="open"
  >
    <ThemeIcon name="search" />
    <span class="label">{{ labels.search }}</span>
    <kbd v-if="isMac !== undefined" aria-hidden="true">{{ isMac ? '⌘K' : 'Ctrl K' }}</kbd>
  </button>
  <!-- A click on the dialog itself is one beside what it holds. -->
  <dialog ref="dialog" class="dialog" :aria-label="labels.search" @click.self="close">
    <div class="box">
      <div class="field">
        <ThemeIcon name="search" />
        <input
          ref="input"
          v-model="query"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          :aria-expanded="results.length > 0"
          :aria-controls="LIST_ID"
          :aria-activedescendant="results.length ? resultId(active) : undefined"
          :aria-label="labels.search"
          :placeholder="labels.search"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          enterkeyhint="go"
          dir="auto"
          @input="active = 0"
          @keydown="onKeydown"
        />
        <button
          type="button"
          class="pr-icon-button"
          :aria-label="labels.closeSearch"
          @click="close"
        >
          <ThemeIcon name="close" />
        </button>
      </div>
      <!-- A click leaves focus in the text field. -->
      <div
        v-if="results.length"
        :id="LIST_ID"
        class="results"
        role="listbox"
        tabindex="-1"
        :aria-label="labels.search"
        @mousedown.prevent
      >
        <a
          v-for="(result, i) in results"
          :id="resultId(i)"
          :key="result.url"
          role="option"
          tabindex="-1"
          :href="result.url"
          :aria-selected="i === active"
          @click="onChoose"
          @pointermove="active = i"
        >
          <span class="title"
            ><component
              :is="part.isMatch ? 'mark' : 'span'"
              v-for="(part, j) in highlight(result.title, result.terms)"
              :key="j"
              >{{ part.text }}</component
            ></span
          >
          <span v-if="result.titles.length" class="path">{{ result.titles.join(' › ') }}</span>
        </a>
      </div>
      <p class="status" role="status">{{ status }}</p>
    </div>
  </dialog>
</template>

<style scoped>
@layer pressroom {
  .open {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    inline-size: 2.25rem;
    block-size: 2.25rem;
    border-radius: 0.5rem;
    color: var(--pr-text-muted);
    font-size: 0.875rem;
  }

  .open:hover {
    color: var(--pr-text);
  }

  .open kbd {
    display: none;
    font: inherit;
    font-size: 0.75rem;
  }

  .dialog {
    inline-size: min(40rem, 100vw - 2rem);
    max-inline-size: none;
    max-block-size: none;
    margin-block: 1rem auto;
    margin-inline: auto;
    padding: 0;
    border: 1px solid var(--pr-divider);
    border-radius: 0.75rem;
    background: var(--pr-bg);
    color: var(--pr-text);
  }

  .dialog::backdrop {
    background: rgb(0 0 0 / 0.5);
  }

  .box {
    display: flex;
    flex-direction: column;
    max-block-size: min(40rem, 100dvh - 2rem);
  }

  .field {
    display: flex;
    flex: none;
    align-items: center;
    gap: 0.75rem;
    padding-block: 0.5rem;
    padding-inline: 1rem 0.5rem;
    color: var(--pr-text-muted);
  }

  /* The dialog around it shows that it has focus: nothing else in there takes text. */
  .field input {
    flex: 1;
    min-inline-size: 0;
    padding: 0.5rem 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--pr-text);
    font: inherit;
  }

  .field input::placeholder {
    color: var(--pr-text-muted);
    opacity: 1;
  }

  .results {
    border-block-start: 1px solid var(--pr-divider);
    padding: 0.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .results a {
    display: block;
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    color: var(--pr-text);
    text-decoration: none;
    overflow-wrap: anywhere;
  }

  .results a[aria-selected='true'] {
    background: var(--pr-soft);
    /* Colours that the reader's system sets take the place of the background. */
    outline: 1px solid transparent;
  }

  .title {
    display: block;
    font-weight: 600;
  }

  mark {
    background: none;
    color: var(--pr-link);
  }

  .path {
    display: block;
    color: var(--pr-text-muted);
    font-size: 0.875rem;
  }

  .status {
    margin: 0;
    padding-inline: 1rem;
    color: var(--pr-text-muted);
  }

  .status:not(:empty) {
    border-block-start: 1px solid var(--pr-divider);
    padding-block: 1rem;
  }

  @media not (min-width: 60rem) {
    .label {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  @media (min-width: 60rem) {
    .open {
      justify-content: start;
      inline-size: 11rem;
      padding-inline: 0.75rem;
      background: var(--pr-soft);
    }

    .open:hover {
      background: var(--pr-soft-hover);
    }

    .open kbd {
      display: block;
      margin-inline-start: auto;
    }

    .dialog {
      margin-block-start: 10dvh;
    }

    .box {
      max-block-size: min(40rem, 80dvh);
    }
  }
}
</style>
