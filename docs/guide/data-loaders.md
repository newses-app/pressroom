# Data loaders

A file named `*.data.ts` (or `.js`, `.mjs`) runs in Node, when the site is built and in the dev server. Components and pages import what it returned:

```ts
// theme/birds.data.ts
import fs from 'node:fs';
import { defineLoader } from '@newses/pressroom';

declare const data: string[];
export { data };

export default defineLoader({
  watch: '../birds/*.json',
  load: (files) => files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')).name),
});
```

```ts
import { data } from './birds.data.ts';
```

| Key | Is |
|---|---|
| `load` | A function that returns the data, or a promise of it. It gets the paths of the files that `watch` matches |
| `watch` | One or more globs, relative to the loader. When a file they match changes, the dev server loads the data again |

- The data must survive being written as JSON.
- It is in the site's scripts, for anyone to read: leave out what isn't public.
- A loader runs once in each build, however many components import it.
