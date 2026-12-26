import fs from 'node:fs';
import { defineLoader } from '@newses/pressroom';

export interface Sighting {
  bird: string;
  count: number;
}

declare const data: Sighting[];
export { data };

/** What the site knows when it is built; components import `data`. */
export default defineLoader({
  watch: '../sightings/*.json',
  load: (files) => files.map((file) => JSON.parse(fs.readFileSync(file, 'utf8')) as Sighting),
});
