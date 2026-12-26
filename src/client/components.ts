import { defineComponent, h, onMounted, ref } from 'vue';
import { RouterView } from 'vue-router';

/** Shows the current page's Markdown; empty on the 404 page. */
export const Content = defineComponent({
  name: 'Content',
  // The elements VitePress has around a page, so a theme's child selectors survive a move from it.
  render: () => h('div', [h(RouterView)]),
});

/** Renders its slot in the browser only, once the page has mounted. */
export const ClientOnly = defineComponent({
  name: 'ClientOnly',
  setup(_, { slots }) {
    const mounted = ref(false);
    onMounted(() => {
      mounted.value = true;
    });
    return () => (mounted.value ? slots['default']?.() : null);
  },
});
