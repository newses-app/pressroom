import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, MISSING_PAGE, open, PAGES, PHONE, searchButton, test } from './site.ts';

// WCAG 2.2 AA, as far as axe can tell.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function expectNoViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map(({ id, help, nodes }) => ({
    rule: `${id}: ${help}`,
    targets: nodes.map(({ target }) => target.join(' ')),
  }));
  expect(found).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const url of [...PAGES, MISSING_PAGE]) {
      test(url, async ({ page }) => {
        await open(page, url);
        await expectNoViolations(page);
        await page.setViewportSize(PHONE);
        await expectNoViolations(page);
      });
    }

    test('the menu', async ({ page }) => {
      await page.setViewportSize(PHONE);
      await open(page, '/guide/getting-started');
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
      await expectNoViolations(page);
    });

    test('the search', async ({ page }) => {
      await open(page, '/');
      await searchButton(page).click();
      await expectNoViolations(page);
      const field = page.getByRole('combobox');
      await field.fill('install');
      await expect(page.getByRole('option').first()).toBeVisible();
      await expectNoViolations(page);
      await field.fill('zzzzzz');
      await expect(page.getByText('No results')).toBeVisible();
      await expectNoViolations(page);
    });
  });
}
