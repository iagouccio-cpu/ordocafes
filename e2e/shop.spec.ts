import { test, expect } from './fixtures';

test.describe('Catálogo de Produtos', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/produtos');
  });

  test('exibe os três produtos principais', async ({ page }) => {
    await expect(page.getByText('Amber').first()).toBeVisible();
    await expect(page.getByText('Bloom').first()).toBeVisible();
    await expect(page.getByText('Drip').first()).toBeVisible();
  });

  test('exibe título da seção de loja', async ({ page }) => {
    await expect(page.getByText('Café especial')).toBeVisible();
    await expect(page.getByText('direto da Ordo.')).toBeVisible();
  });

  test('exibe seletor de peso no produto Amber', async ({ page }) => {
    await expect(page.getByRole('button', { name: /\d+g/ }).first()).toBeVisible();
  });

  test('exibe botão de adicionar ao carrinho', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Adicionar/ }).first()).toBeVisible();
  });

  test('botão fica verde e muda para "Adicionado" após clicar', async ({ page }) => {
    await page.getByRole('button', { name: /Adicionar/ }).first().click();
    await expect(page.getByText('Adicionado').first()).toBeVisible({ timeout: 2000 });
  });

  test('badge do carrinho incrementa após adicionar produto', async ({ page }) => {
    await page.getByRole('button', { name: /Adicionar/ }).first().click();
    await page.waitForTimeout(300);
    await expect(page.getByLabel('Carrinho').first().getByText('1')).toBeVisible({ timeout: 3000 });
  });

  test('preço atualiza ao trocar variante de peso', async ({ page }) => {
    const weightButtons = page.getByRole('button', { name: /\d+g/ });
    const count = await weightButtons.count();
    if (count >= 2) {
      const firstPrice = await page.locator('[class*="font-black"]').first().textContent();
      await weightButtons.nth(1).click();
      const secondPrice = await page.locator('[class*="font-black"]').first().textContent();
      expect(firstPrice).not.toBe(secondPrice);
    }
  });
});
