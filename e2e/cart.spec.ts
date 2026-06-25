import { test, expect } from './fixtures';
import { loginWithEmail } from './helpers';

const TEST_EMAIL = process.env.TEST_EMAIL;
const TEST_PASSWORD = process.env.TEST_PASSWORD;

async function addProductAndDismissModal(page: Parameters<typeof loginWithEmail>[0]) {
  await page.getByRole('button', { name: /Adicionar/ }).first().click();
  // Dismiss JustAddedModal that appears after adding to cart
  try {
    await page.getByRole('button', { name: 'Continuar comprando' }).click({ timeout: 3_000 });
  } catch {
    // Modal didn't appear or was already dismissed
  }
}

test.describe('Carrinho', () => {
  test('abre carrinho vazio ao clicar no ícone', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await page.getByLabel('Carrinho').first().click();
    await expect(page.getByText('Seu carrinho está vazio.')).toBeVisible({ timeout: 3000 });
  });

  test('exibe item no carrinho após adicionar produto', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await addProductAndDismissModal(page);
    await page.getByLabel('Carrinho').first().click();
    await expect(page.getByLabel('Fechar carrinho')).toBeVisible();
    await expect(page.getByLabel('Remover item').first()).toBeVisible({ timeout: 3000 });
  });

  test('aumenta e diminui quantidade com botões + e −', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await addProductAndDismissModal(page);
    await page.getByLabel('Carrinho').first().click();

    const qty = page.locator('span.w-6').first();
    await expect(qty).toHaveText('1', { timeout: 3000 });

    await page.getByLabel('Aumentar').first().click();
    await expect(qty).toHaveText('2', { timeout: 2000 });

    await page.getByLabel('Diminuir').first().click();
    await expect(qty).toHaveText('1', { timeout: 2000 });
  });

  test('remove item e volta para carrinho vazio', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await addProductAndDismissModal(page);
    await page.getByLabel('Carrinho').first().click();
    await page.getByLabel('Remover item').first().click();
    await expect(page.getByText('Seu carrinho está vazio.')).toBeVisible({ timeout: 3000 });
  });

  test('redireciona para login ao finalizar sem autenticação', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await addProductAndDismissModal(page);
    await page.getByLabel('Carrinho').first().click();
    await page.getByRole('button', { name: 'Finalizar compra' }).click();
    await expect(page).toHaveURL(/login/, { timeout: 5000 });
    await expect(page.url()).toContain('redirect');
  });

  test('redireciona para checkout ao finalizar com login', async ({ page }) => {
    if (!TEST_EMAIL || !TEST_PASSWORD) {
      test.skip(true, 'TEST_EMAIL e TEST_PASSWORD não configurados no .env.test');
    }
    await loginWithEmail(page, TEST_EMAIL!, TEST_PASSWORD!);
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await addProductAndDismissModal(page);
    await page.getByLabel('Carrinho').first().click();
    await page.getByRole('button', { name: 'Finalizar compra' }).click();
    await expect(page).toHaveURL(/comprar\/checkout/, { timeout: 8000 });
  });
});
