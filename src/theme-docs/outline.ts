import { onMounted, onUnmounted, type Ref, ref, watch } from 'vue';
import type { Heading } from '../shared/page.ts';

/** The last heading above a line in the window, given their distances from its top. */
export function headingAt(tops: number[], line: number, isAtEnd: boolean): number {
  // The last sections of a page may be too short to ever reach the line.
  return isAtEnd ? tops.length - 1 : tops.findLastIndex((top) => top <= line);
}

/** The id of the heading whose text is at the top of the window, while the component is mounted. */
export function useCurrentHeading(headings: Ref<Heading[]>): Ref<string | undefined> {
  const current = ref<string>();
  let frame = 0;
  const update = () => {
    frame = 0;
    const { scrollHeight, clientHeight } = document.documentElement;
    const tops = headings.value.map(
      ({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
    );
    const isScrolled = window.scrollY > 0;
    const isAtEnd = isScrolled && window.scrollY + clientHeight >= scrollHeight - 1;
    current.value = headings.value[headingAt(tops, clientHeight / 4, isAtEnd)]?.id;
  };
  const schedule = () => {
    frame ||= requestAnimationFrame(update);
  };
  onMounted(() => {
    addEventListener('scroll', schedule, { passive: true });
    schedule();
  });
  onUnmounted(() => {
    removeEventListener('scroll', schedule);
    cancelAnimationFrame(frame);
  });
  watch(headings, schedule, { flush: 'post' });
  return current;
}
