import { Page } from '@playwright/test';

const SUPABASE_URL = 'https://lbfywbsvoncqxsyruhdy.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxiZnl3YnN2b25jcXhzeXJ1aGR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2NDA0ODYsImV4cCI6MjA5MjIxNjQ4Nn0.LI4SbKTc3WeGkOjcJQMyQmJV4NYLb3N_ku5ot5k1eKQ';
const AUTH_STORAGE_KEY = 'sb-lbfywbsvoncqxsyruhdy-auth-token';

/**
 * Authenticates via the Supabase REST API and injects the session into
 * localStorage — bypasses the login form entirely to avoid GTM hydration races.
 * After this call the page is at '/' with a valid session in localStorage.
 * Protected routes will redirect through /login momentarily but the login page's
 * useEffect detects the localStorage session and navigates back automatically.
 */
export async function loginWithEmail(page: Page, email: string, password: string) {
  const response = await page.request.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      data: { email, password },
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!response.ok()) {
    throw new Error(`Supabase auth failed ${response.status()}: ${await response.text()}`);
  }

  const session = await response.json();

  await page.goto('/');

  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [AUTH_STORAGE_KEY, JSON.stringify(session)]
  );
}

export async function addProductToCart(page: Page, productName: string) {
  await page.goto('/produtos');
  const card = page.locator(`text=${productName}`).first().locator('../..');
  await card.getByRole('button', { name: /Adicionar/ }).click();
  await page.waitForTimeout(200);
}
