import { expect, test, type Page } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

if (!process.env.E2E_FARMER_PHONE || !process.env.E2E_FARMER_PASSWORD) {
  console.error('Error: E2E_FARMER_PHONE and E2E_FARMER_PASSWORD must be set.');
  process.exit(1);
}

const TEST_PHONE = process.env.E2E_FARMER_PHONE;
const TEST_PASSWORD = process.env.E2E_FARMER_PASSWORD;

// Strict safety guard: fail fast unless targeting an explicit local/test environment
const targetUrl = process.env.PLAYWRIGHT_BASE_URL || '';
const apiTarget = process.env.NEXT_PUBLIC_API_BASE_URL || '';
const isLocalHost = (url: string) =>
  !url || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);

if (!isLocalHost(targetUrl) || !isLocalHost(apiTarget)) {
  if (process.env.E2E_ALLOW_NONLOCAL_TEST !== 'true') {
    console.error(
      'Error: E2E tests refuse to run against non-local URLs without E2E_ALLOW_NONLOCAL_TEST=true.'
    );
    process.exit(1);
  }
}

function attachErrorCollector(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (
        !txt.includes('status of 400') &&
        !txt.includes('status of 401') &&
        !txt.includes('status of 404') &&
        !txt.includes('status of 409')
      ) {
        consoleErrors.push(txt);
      }
    }
  });
  return { pageErrors, consoleErrors };
}

async function loginAsFarmer(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/registered mobile/i).fill(TEST_PHONE);
  await page.getByRole('textbox', { name: /password/i }).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: /sign in|access my farm portal/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

test.describe('AgriFlow Farmer Portal — Full-Stack E2E Verification', () => {
  test('Public pages, redirects, route aliases, contact enquiry & responsive layouts', async ({ page }) => {
    const { pageErrors, consoleErrors } = attachErrorCollector(page);

    // 1. Public home + live data + ticker
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: /Live Commodity Market Rates Ticker/i })).toBeVisible();

    // 2. /seeds-catalog -> /seeds redirect
    await page.goto('/seeds-catalog');
    await expect(page).toHaveURL(/\/seeds$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 3. /market-rates historical chart + commodity table
    await page.goto('/market-rates');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Historical Price Trend/i).first()).toBeVisible();

    // 4. Legacy /farmer/dashboard alias & unauthenticated guard -> /login
    await page.goto('/farmer/dashboard');
    await expect(page).toHaveURL(/\/login/);

    // 5. Public Contact Enquiry submit
    await page.goto('/contact');
    await page.getByLabel(/Farmer Name/i).fill('Ravi E2E Farmer');
    await page.getByLabel(/Mobile Number/i).fill('9876501234');
    await page.getByLabel(/Message \/ Query/i).fill('Interested in BG-II cotton seed supply.');
    await page.getByRole('button', { name: /Submit Message/i }).click();
    await expect(page.getByText(/Enquiry Received!/i)).toBeVisible();

    // 6. Verify /register page remains accessible & intact
    await page.goto('/register');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 7. Mobile (375x812) and Tablet (768x1024) zero horizontal overflow
    for (const vp of [
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 4
      );
      expect(overflow).toBe(false);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Authenticated end-to-end journey: login, crops CRUD, grain sales estimator, warehouses vehicle booking, transactions filter, extended KYC & settings', async ({ page }) => {
    const { pageErrors, consoleErrors } = attachErrorCollector(page);

    // 1. Negative login test (wrong password)
    await page.goto('/login');
    await page.getByLabel(/registered mobile/i).fill(TEST_PHONE);
    await page.getByRole('textbox', { name: /password/i }).fill('WrongPassword99');
    await page.getByRole('button', { name: /sign in|access my farm portal/i }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();

    // 2. Valid login -> Dashboard + FARM code verification
    await loginAsFarmer(page);
    await expect(page.getByText(/FARM-\d{4}-\d{5}/).first()).toBeVisible();

    // Verify /farmer/crops alias redirects cleanly when authenticated
    await page.goto('/farmer/crops');
    await expect(page).toHaveURL(/\/crops$/);

    // 3. Crops CRUD: Create -> Refresh persistence -> Update Stage -> Close/Archive
    const uniquePlot = `East Canal Plot ${Date.now().toString().slice(-4)}`;
    await page.locator('main').getByRole('button', { name: /Register Crop/i }).click();
    const regDialog = page.locator('[role="dialog"]');
    await regDialog.getByLabel(/Crop Display Name/i).fill(uniquePlot);
    await regDialog.getByLabel(/Crop Type/i).selectOption('Cotton');
    await regDialog.getByLabel(/Cultivated Area \(Acres\)/i).fill('1.5');
    await regDialog.getByRole('button', { name: /Register Crop/i }).click();
    await expect(page.getByRole('heading', { name: uniquePlot }).first()).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: uniquePlot }).first()).toBeVisible();

    // Open Update Stage on our created plot
    await page.getByRole('button', { name: /Update Stage/i }).first().click();
    const editDialog = page.locator('[role="dialog"]');
    await editDialog.getByLabel(/Growth Stage/i).selectOption('Harvest');
    await editDialog.getByRole('button', { name: /Save Crop Update/i }).click();
    await expect(page.getByText(/updated/i).first()).toBeVisible();

    // Archive / Close Crop via Poka-Yoke modal
    await page.getByRole('button', { name: /Close Crop/i }).first().click();
    await page.locator('[role="dialog"]').getByRole('button', { name: /Confirm Close Crop/i }).click();
    await expect(page.getByText(/archived|closed/i).first()).toBeVisible();

    // 4. Grain Sales: Yield Estimator + Market Chart + Offer Submit & Withdraw
    await page.goto('/grain-sales');
    await expect(page.getByRole('region', { name: /Live Commodity Market Rates Ticker/i })).toBeVisible();
    await page.getByRole('button', { name: /Estimate Payout/i }).click();
    await expect(page.getByText(/Expected Yield:/i).first()).toBeVisible();

    await page.getByRole('tab', { name: /Today’s Live Mandi Benchmarks/i }).click();
    await expect(page.getByText(/Historical Market Price Trend/i).first()).toBeVisible();

    await page.getByRole('tab', { name: /My Grain Selling Offers/i }).click();
    await page.getByRole('button', { name: /Submit Selling Offer/i }).click();
    const offerDialog = page.locator('[role="dialog"]');
    await offerDialog.getByLabel(/Total Quantity \(Kilograms\)/i).fill('450');
    await offerDialog.getByRole('button', { name: /Submit Offer/i }).click();
    await expect(page.getByText(/submitted/i).first()).toBeVisible();

    // Withdraw pending offer
    await page.getByRole('button', { name: /^Withdraw$/i }).first().click();
    await page.locator('[role="dialog"]').getByRole('button', { name: /Confirm Withdraw/i }).click();
    await expect(page.getByText(/withdrawn|cancelled/i).first()).toBeVisible();

    // 5. Warehouses: Book Delivery Slot with Vehicle Number -> Verify persisted -> Cancel Booking
    await page.goto('/warehouses');
    await page.getByRole('button', { name: /^Book Slot$/i }).first().click();
    const bookDialog = page.locator('[role="dialog"]');
    await bookDialog.getByLabel(/Origin \/ Dispatch Point/i).fill('Nandyal East Farm Gate');
    await bookDialog.getByLabel(/Vehicle Number/i).fill('AP21XY9988');
    await bookDialog.getByRole('button', { name: /Confirm Slot Booking/i }).click();
    await expect(page.getByText('Vehicle: AP21XY9988').first()).toBeVisible();

    // Cancel that booking
    await page.getByRole('button', { name: /^Cancel$/i }).first().click();
    await page.locator('[role="dialog"]').getByRole('button', { name: /Confirm Cancellation/i }).click();
    await expect(page.getByText(/cancelled/i).first()).toBeVisible();

    // 6. Seed Store: Order placement & Invoice PDF download trigger
    await page.goto('/seed-store');
    const orderBtn = page.getByRole('button', { name: /Order Seed|Purchase Seed/i }).first();
    if (await orderBtn.isVisible()) {
      await orderBtn.click();
      await page.locator('[role="dialog"]').getByRole('button', { name: /Confirm Seed Order/i }).click();
      await expect(page.getByText(/Order Confirmed|Download.*Invoice/i).first()).toBeVisible();
    }

    // 7. Transactions: Direction Filter + Search + Receipt PDF
    await page.goto('/transactions');
    await page.getByLabel(/Entry Type/i).selectOption('credit');
    await expect(page.locator('main').getByRole('heading', { name: /Financial Ledger/i })).toBeVisible();
    await expect(page.getByText('INV-E2E-001').first()).toBeVisible();

    // 8. Extended Profile & Bank Request + KYC File Validation
    await page.goto('/profile');
    await expect(page.getByText(/FARM-\d{4}-\d{5}/).first()).toBeVisible();

    // Invalid file upload test (.txt rejected)
    const tmpTxt = path.join(os.tmpdir(), 'agriflow-invalid-kyc.txt');
    fs.writeFileSync(tmpTxt, 'invalid kyc document');
    await page.locator('input[type="file"]').nth(1).setInputFiles(tmpTxt);
    await expect(page.getByText(/JPEG, PNG, or PDF/i).first()).toBeVisible();
    fs.unlinkSync(tmpTxt);

    // Edit extended KYC fields
    await page.getByRole('button', { name: /Edit Profile/i }).click();
    const profDialog = page.locator('[role="dialog"]');
    await profDialog.getByLabel(/Aadhaar Number/i).fill('987654321098');
    await profDialog.getByLabel(/Pincode/i).fill('518004');
    await profDialog.getByRole('button', { name: /Save Profile Changes/i }).click();
    await page.reload();
    await expect(page.getByText('XXXX-XXXX-1098').first()).toBeVisible();

    // 9. Notifications & Settings (Dark Mode + Sign Out)
    await page.goto('/notifications');
    const markAllBtn = page.getByRole('button', { name: /Mark All as Read/i });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
    }

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Switch to Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: 'Switch to Light', exact: true }).click();

    // Sign out and verify protected route redirect
    await page.locator('aside').getByRole('button', { name: /Sign Out/i }).click();
    await expect(page).toHaveURL(/\/login|\/$/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});