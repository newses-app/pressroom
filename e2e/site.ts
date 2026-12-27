import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';

export { expect };

const DIST = path.join(import.meta.dirname, '../docs/dist');

/** The path of every page in the build, without the 404 page's. */
export const PAGES = fs
  .readdirSync(DIST, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html') && file !== '404.html')
  .map((file) => '/' + file.replaceAll(path.sep, '/').replace(/(index)?\.html$/, ''))
  .sort();

export const MISSING_PAGE = '/no-such-page';
export const PHONE = { width: 390, height: 844 };

export const test = base.extend<{ problems: string[] }>({
  /**
   * What the page logged as an error or a warning, such as Vue about HTML that isn't what it
   * would render. A test fails when any is left at its end.
   */
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (error) => problems.push(String(error)));
      page.on('console', (message) => {
        if (!['error', 'warning'].includes(message.type())) return;
        // Chromium logs the status of a missing page too.
        if (message.location().url.endsWith(MISSING_PAGE)) return;
        // Firefox's warnings about the scripts Playwright runs.
        if (message.text().includes('debugger eval code')) return;
        problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** Opens a page, and waits until its scripts have taken over from the prerendered HTML. */
export async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await waitForApp(page);
}

export async function waitForApp(page: Page): Promise<void> {
  // The button names its shortcut once it listens for it.
  await expect(searchButton(page)).toHaveAttribute('aria-keyshortcuts', /K/);
}

/** The links beside a page, which are in the menu on narrow screens. */
export const sidebar = (page: Page) =>
  page.getByRole('navigation', { name: 'Pages in this section' });

export const searchButton = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Search' });
