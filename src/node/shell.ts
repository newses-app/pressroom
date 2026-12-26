import type { Site } from '../shared/page.ts';

/** The module a page shell loads to start the site in the browser. */
export const CLIENT_ENTRY = '/@pressroom/client';

const escapeAttr = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The HTML around every page of a site that has no `template` file of its own. */
export function defaultShell({ lang = 'en' }: Site): string {
  return `<!doctype html>
<html lang="${escapeAttr(lang)}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <!--headTags-->
    <!--preload-links-->
  </head>
  <body>
    <div id="app"><!--ssr-outlet--></div>
    <script type="module" src="${CLIENT_ENTRY}"></script>
  </body>
</html>
`;
}
