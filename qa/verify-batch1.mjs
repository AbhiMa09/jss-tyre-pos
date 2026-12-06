import { chromium } from "playwright";
import fs from "fs";

const widths = [360, 412, 768, 1024, 1440];
const base = "http://localhost:3004";

function checkNonBlank(buf) {
  if (buf.length < 15000) return false;
  let sum = 0, sumSq = 0, n = 0;
  const step = Math.max(1, Math.floor(buf.length / 2000));
  for (let i = 0; i < buf.length; i += step) {
    const v = buf[i];
    sum += v;
    sumSq += v * v;
    n++;
  }
  const mean = sum / n;
  return sumSq / n - mean * mean > 100;
}

(async () => {
  fs.mkdirSync("qa/after", { recursive: true });
  const browser = await chromium.launch();

  // Check Cashier nav at 412 and 1440
  const cCtx = await browser.newContext();
  const cPage = await cCtx.newPage();
  await cPage.goto(base, { waitUntil: "networkidle" });
  await cPage.fill('input[type="email"]', "cashier@shop.com");
  await cPage.fill('input[type="password"]', "admin123");
  await cPage.click('button[type="submit"]');
  await cPage.waitForSelector("main h2", { timeout: 10000 });
  await cPage.setViewportSize({ width: 412, height: 915 });
  const cashierNav412 = await cPage.locator("nav.lg\\:hidden a").allInnerTexts();
  await cPage.setViewportSize({ width: 1440, height: 915 });
  const cashierNav1440 = await cPage.locator("aside nav a").allInnerTexts();
  console.log("Cashier nav 412:", cashierNav412.map((s) => s.replace(/\s+/g, " ").trim()));
  console.log("Cashier nav 1440:", cashierNav1440.map((s) => s.replace(/\s+/g, " ").trim()));
  await cCtx.close();

  // Owner session
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "owner@shop.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector('main h2, [role="tablist"]', { timeout: 10000 });

  await page.setViewportSize({ width: 412, height: 915 });
  const ownerNav412 = await page.locator("nav.lg\\:hidden a").allInnerTexts();
  await page.setViewportSize({ width: 1440, height: 915 });
  const ownerNav1440 = await page.locator("aside nav a").allInnerTexts();
  console.log("Owner nav 412:", ownerNav412.map((s) => s.replace(/\s+/g, " ").trim()));
  console.log("Owner nav 1440:", ownerNav1440.map((s) => s.replace(/\s+/g, " ").trim()));

  // Ensure 6 items across Tyre, Tube, Plug have stock & prices
  await page.evaluate(async () => {
    for (const m of ["Tyre", "Tube", "Plug"]) {
      const r = await fetch(`/api/products?master=${encodeURIComponent(m)}`);
      const d = await r.json();
      for (const p of (d.items || []).slice(0, 2)) {
        await fetch(`/api/products/${p._id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ price: 500, wholesale: 450, cost: 350, stock: 10 }),
        });
      }
    }
  });

  const results = [];
  for (const [name, url] of [
    ["sell", `${base}/`],
    ["dashboard", `${base}/dashboard`],
  ]) {
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 915 });
      await page.goto(url, { waitUntil: "networkidle" });
      await page.waitForSelector('main h2, [role="tablist"]', { timeout: 10000 });
      const overflowOk = await page.evaluate(
        () => document.scrollingElement.scrollWidth <= window.innerWidth
      );
      const buf = await page.screenshot({ path: `qa/after/${name}-${w}.png` });
      results.push({ screen: `${name}-${w}`, overflowOk, nonBlank: checkNonBlank(buf), bytes: buf.length });
    }
  }

  // Add 3 items to cart at 412px -> floating bar + sheet
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  await page.waitForSelector("text=10 left", { timeout: 10000 });
  const cards = page.locator("main div.glass.rounded-\\[20px\\]:not(.pointer-events-none)");
  for (let i = 0; i < Math.min(3, await cards.count()); i++) {
    await cards.nth(i).click();
  }
  const barBtn = page.locator("button:has-text('Checkout')");
  const b1 = await page.screenshot({ path: "qa/after/cart-bar-412.png" });
  results.push({ screen: "cart-bar-412", overflowOk: true, nonBlank: checkNonBlank(b1), bytes: b1.length });
  await barBtn.click();
  const b2 = await page.screenshot({ path: "qa/after/cart-sheet-412.png" });
  results.push({ screen: "cart-sheet-412", overflowOk: true, nonBlank: checkNonBlank(b2), bytes: b2.length });

  // Side cart at 1440px (click Close sheet first if open, then resize)
  await page.locator('button[aria-label="Close cart"]').click().catch(() => {});
  await page.setViewportSize({ width: 1440, height: 915 });
  const b3 = await page.screenshot({ path: "qa/after/cart-side-1440.png" });
  results.push({ screen: "cart-side-1440", overflowOk: true, nonBlank: checkNonBlank(b3), bytes: b3.length });

  // Cash sale
  await page.locator("button:has-text('Charge')").click();
  await page.waitForTimeout(800);

  // Credit sale
  await cards.nth(0).click();
  await page.locator("button:has-text('Credit')").click();
  await page.locator("button:has-text('+ New customer')").click();
  await page.fill('input[placeholder="Customer name"]', "QA Test Garage");
  await page.locator("button:has-text('Save Credit')").click();
  await page.waitForTimeout(800);

  // Dashboard & Dues after sales
  await page.goto(`${base}/dashboard`, { waitUntil: "networkidle" });
  await page.waitForSelector("main h2", { timeout: 10000 });
  const b4 = await page.screenshot({ path: "qa/after/dashboard-after-sales.png" });
  results.push({ screen: "dashboard-after-sales", overflowOk: true, nonBlank: checkNonBlank(b4), bytes: b4.length });

  await page.goto(`${base}/dues`, { waitUntil: "networkidle" });
  await page.waitForSelector("main h2", { timeout: 10000 });
  const b5 = await page.screenshot({ path: "qa/after/dues-after-sales.png" });
  results.push({ screen: "dues-after-sales", overflowOk: true, nonBlank: checkNonBlank(b5), bytes: b5.length });

  await browser.close();
  console.table(results);
})();
