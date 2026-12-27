import type { Page } from '@playwright/test';
import { expect, open, searchButton, test } from './site.ts';

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Search' });
const field = (page: Page) => page.getByRole('combobox', { name: 'Search' });
const results = (page: Page) => page.getByRole('option');
const active = (page: Page) => page.getByRole('option', { selected: true });

/** The script with the index: the only one that is loaded for the search. */
const INDEX = '**/assets/search-*.js';

test('the keyboard opens it, chooses a result, and goes there', async ({ page }) => {
  const loaded: string[] = [];
  page.on('request', (request) => loaded.push(new URL(request.url()).pathname));
  const isIndex = (pathname: string) => pathname.startsWith('/assets/search-');

  await open(page, '/');
  expect(loaded.filter(isIndex)).toEqual([]);
  // Control or ⌘, by the system that the browser says it runs on.
  await page.keyboard.press((await searchButton(page).getAttribute('aria-keyshortcuts')) ?? '');
  await expect(field(page)).toBeFocused();
  await page.keyboard.type('frontmatter');
  await expect(active(page)).toContainText('Frontmatter');
  expect(loaded.filter(isIndex)).toHaveLength(1);

  const first = await active(page).getAttribute('href');
  await page.keyboard.press('ArrowDown');
  await expect(results(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(results(page).last()).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(first ?? '');
  await expect(page.getByRole('heading', { name: 'Frontmatter' })).toBeInViewport();
});

test('Escape and a click beside it close it', async ({ page }) => {
  await open(page, '/');
  await searchButton(page).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(searchButton(page)).toBeFocused();

  await searchButton(page).click();
  await page.mouse.click(5, 5);
  await expect(dialog(page)).toBeHidden();
});

test('a click on a result leads to a heading of the same page', async ({ page }) => {
  await open(page, '/guide/docs-theme');
  await searchButton(page).click();
  await field(page).fill('badge button components');
  await results(page).filter({ hasText: 'The docs theme' }).first().click();
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL('/guide/docs-theme#components');
  await expect(page.getByRole('heading', { name: 'Components' })).toBeInViewport();
});

test('it says when nothing matches', async ({ page }) => {
  await open(page, '/');
  await searchButton(page).click();
  await field(page).fill('zzzzzz');
  await expect(dialog(page).getByRole('status')).toHaveText('No results');
  await expect(results(page)).toHaveCount(0);
});

test('it says when the index fails to load, and loads it the next time', async ({
  page,
  problems,
}) => {
  await page.route(INDEX, (route) => route.abort());
  await open(page, '/');
  await searchButton(page).click();
  await expect(dialog(page).getByRole('status')).toContainText("Search didn't load");
  // The browser's own words for it.
  problems.length = 0;

  await page.unroute(INDEX);
  await page.keyboard.press('Escape');
  await searchButton(page).click();
  await field(page).fill('frontmatter');
  await expect(results(page).first()).toBeVisible();
});
