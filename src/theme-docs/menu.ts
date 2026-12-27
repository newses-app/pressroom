import { onMounted, onUnmounted, watch } from 'vue';
import { onRouteChange, usePage } from '../client/index.ts';

/** The element of the menu, which a button in the header opens on narrow screens. */
export const MENU_ID = 'pr-menu';
/** As wide as in the styles, which then show the menu beside the page. */
const WIDE = '(min-width: 60rem)';

/** Scrolls a long sidebar to the page's link, unless that shows. */
function showCurrent(menu: HTMLElement): void {
  // The header's links come first, and are hidden beside the page.
  const link = [...menu.querySelectorAll('a[aria-current="page"]')].at(-1);
  if (!link?.getClientRects().length) return;
  const frame = menu.getBoundingClientRect();
  const { top, bottom } = link.getBoundingClientRect();
  if (top < frame.top || bottom > frame.bottom) {
    menu.scrollTop += top - frame.top - frame.height / 3;
  }
}

/** Has the menu show the page's link, and close once it has led to a page or stands beside it. */
export function useMenu(menu: Readonly<{ value: HTMLElement | null }>): { show: () => void } {
  const { page } = usePage();
  const close = () => menu.value?.hidePopover();
  const show = () => {
    if (menu.value) showCurrent(menu.value);
  };
  let wide: MediaQueryList | undefined;
  onMounted(() => {
    wide = matchMedia(WIDE);
    wide.addEventListener('change', close);
    show();
  });
  onUnmounted(() => wide?.removeEventListener('change', close));
  onRouteChange(close);
  watch(() => page.value.url, show, { flush: 'post' });
  return { show };
}
