import { expect, MISSING_PAGE, open, PAGES, PHONE, sidebar, test, waitForApp } from './site.ts';

for (const url of PAGES) {
  test(`${url} starts without a problem`, async ({ page }) => {
    await open(page, url);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#app')).toHaveAttribute('data-page', url);
  });
}

test('a link shows its page without loading the site again', async ({ page }) => {
  await open(page, '/guide/getting-started');
  await page.evaluate(() => {
    document.documentElement.dataset['loaded'] = 'once';
  });
  const link = sidebar(page).getByRole('link', { name: 'Markdown' });
  await link.click();

  await expect(page).toHaveURL('/guide/markdown');
  await expect(page).toHaveTitle('Markdown | Pressroom');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Markdown/);
  await expect(link).toHaveAttribute('aria-current', 'page');

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Getting started/);
  await expect(page.locator('html')).toHaveAttribute('data-loaded', 'once');
});

test('a link to a heading shows it below the header', async ({ page }) => {
  await open(page, '/guide/pages');
  await page.getByRole('main').getByRole('link', { name: 'feed', exact: true }).click();

  await expect(page).toHaveURL('/guide/configuration#sitemap-and-feed');
  const heading = page.getByRole('heading', { name: 'Sitemap and feed' });
  await expect(heading).toBeInViewport();
  const header = await page.getByRole('banner').boundingBox();
  await expect
    .poll(async () => (await heading.boundingBox())?.y)
    .toBeGreaterThan(header?.height ?? Infinity);
});

test('the choice between light and dark outlasts the page', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, '/');
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Switch between light and dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  // Without the site's scripts, so it is dark before those run.
  await page.route('**/assets/*.js', (route) => route.fulfill({ contentType: 'text/javascript' }));
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('a missing page has the status and the page that say so', async ({ page }) => {
  const response = await page.goto(MISSING_PAGE);
  expect(response?.status()).toBe(404);
  await waitForApp(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await page.getByRole('main').getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL('/');
});

test("a page works when the host answers with another's HTML", async ({ page, request }) => {
  const home = await (await request.get('/')).text();
  await page.route('/guide/pages', (route) =>
    route.fulfill({ contentType: 'text/html', body: home }),
  );
  await open(page, '/guide/pages');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Pages/);
  await expect(page).toHaveTitle('Pages | Pressroom');
});

test.describe('on a phone', () => {
  test.use({ viewport: PHONE });

  test('the menu opens, leads to a page, and closes', async ({ page }) => {
    await open(page, '/guide/getting-started');
    const link = sidebar(page).getByRole('link', { name: 'Deploying' });
    await expect(link).toBeHidden();

    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await menu.click();
    await expect(link).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();

    await menu.click();
    await link.click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Deploying/);
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeHidden();
  });

  test('no page is wider than the screen', async ({ page }) => {
    for (const url of PAGES) {
      await page.goto(url);
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width, url).toBeLessThanOrEqual(PHONE.width);
    }
  });
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false, viewport: PHONE });

  test('pages can be read, and the menu opens', async ({ page }) => {
    await page.goto('/guide/markdown');
    await expect(page.getByRole('heading', { name: 'Vue in pages' })).toBeVisible();
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await sidebar(page).getByRole('link', { name: 'Deploying' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Deploying/);
  });
});
