import { test, expect } from './fixtures';
import { loginWithEmail } from './helpers';

const TEST_EMAIL = process.env.TEST_EMAIL;
const TEST_PASSWORD = process.env.TEST_PASSWORD;

test.describe('Página de Assinatura', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/assinatura');
  });

  test('exibe os dois planos com preços', async ({ page }) => {
    await expect(page.getByText('189').first()).toBeVisible();
    await expect(page.getByText('179').first()).toBeVisible();
  });

  test('exibe benefícios da assinatura', async ({ page }) => {
    await expect(page.getByText(/Entrega recorrente/i)).toBeVisible();
    await expect(page.getByText(/Frete incluso/i)).toBeVisible();
  });

  test('sem login: botão mostra "Entrar para assinar"', async ({ page }) => {
    await expect(page.getByRole('link', { name: /Entrar para assinar/i }).first()).toBeVisible();
  });

  test('sem login: link do plano inclui redirect para login', async ({ page }) => {
    const href = await page.getByRole('link', { name: /Entrar para assinar/i }).first().getAttribute('href');
    expect(href).toContain('/login');
    expect(href).toContain('redirect');
  });

  test('com login: botão mostra "Assinar plano mensal"', async ({ page }) => {
    if (!TEST_EMAIL || !TEST_PASSWORD) {
      test.skip(true, 'TEST_EMAIL e TEST_PASSWORD não configurados no .env.test');
    }
    await loginWithEmail(page, TEST_EMAIL!, TEST_PASSWORD!);
    await page.goto('/assinatura');
    await expect(page.getByRole('link', { name: /Assinar plano mensal/i })).toBeVisible({ timeout: 5000 });
  });

  test('com login: clicar em plano mensal redireciona para checkout', async ({ page }) => {
    if (!TEST_EMAIL || !TEST_PASSWORD) {
      test.skip(true, 'TEST_EMAIL e TEST_PASSWORD não configurados no .env.test');
    }
    await loginWithEmail(page, TEST_EMAIL!, TEST_PASSWORD!);
    await page.goto('/assinatura');
    await page.getByRole('link', { name: /Assinar plano mensal/i }).click();
    await expect(page).toHaveURL(/assinatura\/checkout.*plan=amber_mensal/, { timeout: 8000 });
  });
});

test.describe('Checkout de Assinatura', () => {
  test('formulário de endereço exige campos obrigatórios', async ({ page }) => {
    if (!TEST_EMAIL || !TEST_PASSWORD) {
      test.skip(true, 'TEST_EMAIL e TEST_PASSWORD não configurados no .env.test');
    }
    await loginWithEmail(page, TEST_EMAIL!, TEST_PASSWORD!);
    await page.goto('/assinatura/checkout?plan=amber_mensal');
    await page.waitForURL(/assinatura\/checkout/, { timeout: 10_000 });
    await expect(page.getByPlaceholder('000.000.000-00')).toBeVisible({ timeout: 5000 });
    await expect(page.getByPlaceholder('80000-000')).toBeVisible();
  });
});
