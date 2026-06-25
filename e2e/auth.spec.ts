import { test, expect } from './fixtures';

const TEST_EMAIL = process.env.TEST_EMAIL;
const TEST_PASSWORD = process.env.TEST_PASSWORD;

test.describe('Login', () => {
  test('exibe formulário com campos de email e senha', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    await expect(page.getByPlaceholder('voce@email.com')).toBeVisible();
    await expect(page.getByPlaceholder('••••••••')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  });

  test('exibe link para cadastro', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('link', { name: 'Cadastre-se' })).toBeVisible();
  });

  test('exibe erro ao tentar login com credenciais inválidas', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.getByPlaceholder('voce@email.com').fill('invalido@teste.com');
    await page.getByPlaceholder('••••••••').fill('senhaerrada');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('p.text-destructive')).toBeVisible({ timeout: 10_000 });
  });

  test('redireciona para /minha-conta após login bem-sucedido', async ({ page }) => {
    if (!TEST_EMAIL || !TEST_PASSWORD) {
      test.skip(true, 'TEST_EMAIL e TEST_PASSWORD não configurados no .env.test');
    }
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.getByPlaceholder('voce@email.com').fill(TEST_EMAIL!);
    await page.getByPlaceholder('••••••••').fill(TEST_PASSWORD!);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL('**/minha-conta', { timeout: 15_000 });
    await expect(page).toHaveURL(/minha-conta/);
  });
});

test.describe('Cadastro', () => {
  test('exibe formulário com campos de nome, email e senha', async ({ page }) => {
    await page.goto('/cadastro');
    await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
    await expect(page.getByPlaceholder('Seu nome')).toBeVisible();
    await expect(page.getByPlaceholder('voce@email.com')).toBeVisible();
    await expect(page.getByPlaceholder('••••••••')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Criar conta' })).toBeVisible();
  });

  test('exibe link para login (dentro do formulário)', async ({ page }) => {
    await page.goto('/cadastro');
    await expect(page.locator('p:has(a[href*="login"])').getByRole('link', { name: 'Entrar' })).toBeVisible();
  });

  test('exibe erro com senha muito curta', async ({ page }) => {
    await page.goto('/cadastro');
    await page.waitForLoadState('networkidle');
    await page.getByPlaceholder('Seu nome').fill('Teste E2E');
    await page.getByPlaceholder('voce@email.com').fill('e2e_curta@teste.com');
    await page.getByPlaceholder('••••••••').fill('123');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('p.text-destructive')).toBeVisible({ timeout: 10_000 });
  });
});
