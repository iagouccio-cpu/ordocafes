import { test, expect } from './fixtures';
import { loginWithEmail } from './helpers';

const EMAIL = process.env.TEST_EMAIL ?? '';
const PASSWORD = process.env.TEST_PASSWORD ?? '';

// ─── helpers ─────────────────────────────────────────────────────────────────

async function addAmberToCart(page: Parameters<typeof loginWithEmail>[0]) {
  await page.goto('/produtos');
  await page.waitForSelector('article', { timeout: 10_000 });
  const addBtn = page.locator('article').first().getByRole('button', { name: /adicionar/i });
  await addBtn.click();
}

// ─── Páginas públicas ─────────────────────────────────────────────────────────

test.describe('Páginas públicas', () => {
  test('homepage carrega com hero e navegação', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Ordo/i);
    await expect(page.getByText('O café que você ama,')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Comprar' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Assinatura' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Blog' })).toBeVisible();
  });

  test('página de produtos carrega com cards', async ({ page }) => {
    await page.goto('/produtos');
    await expect(page.getByRole('heading', { name: 'Amber' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('heading', { name: 'Bloom' })).toBeVisible();
    await expect(page.getByText('R$ 55,00')).toBeVisible();
  });

  test('página de login mostra formulário', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
    await expect(page.getByPlaceholder('voce@email.com')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  });

  test('página de cadastro mostra formulário', async ({ page }) => {
    await page.goto('/cadastro');
    await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible();
    await expect(page.getByPlaceholder('Seu nome')).toBeVisible();
  });

  test('blog carrega', async ({ page }) => {
    await page.goto('/blog');
    await expect(page).toHaveTitle(/Blog|Ordo/i);
    await expect(page.locator('main')).toBeVisible();
  });

  test('página de assinatura carrega', async ({ page }) => {
    await page.goto('/assinatura');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByText(/Amber|assinatura|assinar/i).first()).toBeVisible({ timeout: 8_000 });
  });
});

// ─── Autenticação ─────────────────────────────────────────────────────────────

test.describe('Autenticação', () => {
  test('login via API injeta sessão e área logada fica acessível', async ({ page }) => {
    if (!EMAIL || !PASSWORD) test.skip(true, 'TEST_EMAIL/TEST_PASSWORD ausentes');
    await loginWithEmail(page, EMAIL, PASSWORD);
    // Navigate to protected route — login.tsx useEffect redirects back from /login
    await page.goto('/minha-conta');
    await page.waitForURL('**/minha-conta', { timeout: 12_000 });
    await expect(page).toHaveURL(/minha-conta/);
  });

  test('redireciona para login ao tentar acessar área logada', async ({ page }) => {
    await page.goto('/minha-conta');
    await expect(page).toHaveURL(/login/, { timeout: 8_000 });
  });
});

// ─── Checkout — PIX ──────────────────────────────────────────────────────────

test.describe('Checkout PIX', () => {
  test.beforeEach(async ({ page }) => {
    if (!EMAIL || !PASSWORD) test.skip(true, 'TEST_EMAIL/TEST_PASSWORD ausentes');
    await loginWithEmail(page, EMAIL, PASSWORD);
    await addAmberToCart(page);
    await page.goto('/comprar/checkout');
    // Redirect dance: server → /login → client navigates back to checkout
    await page.waitForSelector('text=Finalizar compra', { timeout: 15_000 });
  });

  test('passo 1: seleciona entrega e avança', async ({ page }) => {
    await expect(page.getByText('PASSO 1 DE 2')).toBeVisible();
    await expect(page.getByText('Retirada grátis')).toBeVisible();
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('PASSO 2 DE 2')).toBeVisible();
  });

  test('passo 2: preenche dados, seleciona PIX e confirma', async ({ page }) => {
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('PASSO 2 DE 2')).toBeVisible();

    const cpf = page.getByPlaceholder('000.000.000-00');
    if (!(await cpf.inputValue())) await cpf.fill('123.456.789-00');
    const phone = page.getByPlaceholder('(11) 99999-9999');
    if (!(await phone.inputValue())) await phone.fill('(11) 98888-7777');

    await page.locator('input[value="pix"]').check();
    await page.getByRole('button', { name: /Confirmar/i }).click();

    await expect(page.getByText('Pagamento via PIX')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Chave PIX')).toBeVisible();
    await expect(page.getByText('66671353000121')).toBeVisible();
    await expect(page.getByRole('img', { name: /QR Code/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /WhatsApp/i })).toBeVisible();
  });

  test('botão copiar chave PIX funciona', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Continuar' }).click();

    const cpf = page.getByPlaceholder('000.000.000-00');
    if (!(await cpf.inputValue())) await cpf.fill('123.456.789-00');
    const phone = page.getByPlaceholder('(11) 99999-9999');
    if (!(await phone.inputValue())) await phone.fill('(11) 98888-7777');

    await page.getByRole('button', { name: /Confirmar/i }).click();
    await expect(page.getByText('Pagamento via PIX')).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Copiar' }).click();
    await expect(page.getByRole('button', { name: 'Copiado' })).toBeVisible();

    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toBe('66671353000121');
  });

  test('botão "Editar" volta ao formulário', async ({ page }) => {
    await page.getByRole('button', { name: 'Continuar' }).click();

    const cpf = page.getByPlaceholder('000.000.000-00');
    if (!(await cpf.inputValue())) await cpf.fill('123.456.789-00');
    const phone = page.getByPlaceholder('(11) 99999-9999');
    if (!(await phone.inputValue())) await phone.fill('(11) 98888-7777');

    await page.getByRole('button', { name: /Confirmar/i }).click();
    await expect(page.getByText('Pagamento via PIX')).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Editar' }).click();
    await expect(page.getByText('PASSO 2 DE 2')).toBeVisible();
    await expect(page.getByRole('button', { name: /Confirmar/i })).toBeVisible();
  });
});

// ─── Checkout — Cartão ────────────────────────────────────────────────────────

test.describe('Checkout Cartão', () => {
  test.beforeEach(async ({ page }) => {
    if (!EMAIL || !PASSWORD) test.skip(true, 'TEST_EMAIL/TEST_PASSWORD ausentes');
    await loginWithEmail(page, EMAIL, PASSWORD);
    await addAmberToCart(page);
    await page.goto('/comprar/checkout');
    await page.waitForSelector('text=Finalizar compra', { timeout: 15_000 });
  });

  test('seleciona cartão e Stripe Embedded Checkout carrega', async ({ page }) => {
    await page.getByRole('button', { name: 'Continuar' }).click();

    const cpf = page.getByPlaceholder('000.000.000-00');
    if (!(await cpf.inputValue())) await cpf.fill('123.456.789-00');
    const phone = page.getByPlaceholder('(11) 99999-9999');
    if (!(await phone.inputValue())) await phone.fill('(11) 98888-7777');

    await page.locator('input[value="card"]').check();
    await page.getByRole('button', { name: /Confirmar/i }).click();

    await expect(page.getByText('Forma de pagamento')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Cartão')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('R$ 55,00').first()).toBeVisible();
  });
});

// ─── Carrinho ─────────────────────────────────────────────────────────────────

test.describe('Carrinho', () => {
  test.beforeEach(async ({ page }) => {
    if (!EMAIL || !PASSWORD) test.skip(true, 'TEST_EMAIL/TEST_PASSWORD ausentes');
    await loginWithEmail(page, EMAIL, PASSWORD);
  });

  test('adiciona produto e badge atualiza', async ({ page }) => {
    await page.goto('/produtos');
    await page.waitForSelector('article', { timeout: 10_000 });
    await page.locator('article').first().getByRole('button', { name: /adicionar/i }).click();
    await expect(page.getByLabel('Carrinho').first().getByText('1')).toBeVisible({ timeout: 5_000 });
  });

  test('carrinho vazio redireciona para /produtos no checkout', async ({ page }) => {
    await page.goto('/comprar/checkout');
    await expect(page).toHaveURL(/produtos/, { timeout: 12_000 });
  });
});
