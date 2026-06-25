import { test as base, expect } from '@playwright/test';

// Block GTM and Google Analytics so they don't modify the DOM before React
// hydration — without this, `data-gtm-form-interact-id` is injected into forms
// before React's synthetic event listeners attach, causing native form submission
// instead of the React onSubmit handler.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://www.googletagmanager.com/**', (r) => r.abort());
    await page.route('https://*.google-analytics.com/**', (r) => r.abort());
    await use(page);
  },
});

export { expect };
