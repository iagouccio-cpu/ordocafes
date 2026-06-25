import { test, expect } from './fixtures';

// Smoke test do deploy de produção (Cloudflare). Só leitura — não cria dados.
const PROD = 'https://ordo-cafes.ordocafes.workers.dev';

test.describe('Smoke prod', () => {
  test('home carrega com título e navegação', async ({ page }) => {
    const res = await page.goto(PROD + '/', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBeLessThan(400);
    await expect(page).toHaveTitle(/Ordo/i);
    await expect(page.getByRole('link', { name: 'Comprar', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Assinatura', exact: true }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Blog', exact: true }).first()).toBeVisible();
  });

  test('produtos carregam e adiciona ao carrinho', async ({ page }) => {
    const res = await page.goto(PROD + '/produtos', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBeLessThan(400);
    await page.waitForSelector('article', { timeout: 15_000 });
    expect(await page.locator('article').count()).toBeGreaterThan(0);
    await page.locator('article').first().getByRole('button', { name: /adicionar/i }).click();
    // após adicionar, o drawer/dialog do carrinho deve aparecer
    await expect(page.getByRole('dialog').or(page.getByText(/finalizar|carrinho/i)).first()).toBeVisible({ timeout: 10_000 });
  });

  test('assinatura carrega', async ({ page }) => {
    const res = await page.goto(PROD + '/assinatura', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator('body')).toContainText(/assinatura|assinar|plano|mensal/i);
  });

  test('blog carrega', async ({ page }) => {
    const res = await page.goto(PROD + '/blog', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator('a, article').first()).toBeVisible();
  });

  test('login carrega', async ({ page }) => {
    const res = await page.goto(PROD + '/login', { waitUntil: 'domcontentloaded' });
    expect(res?.status()).toBeLessThan(400);
    await expect(page.getByRole('textbox').first()).toBeVisible({ timeout: 10_000 });
  });
});
