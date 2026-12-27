// `vue-tsc` reads the components themselves; `tsc`, which compiles the rest, can't.
declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent;
  export default component;
}

declare module '*.css';
