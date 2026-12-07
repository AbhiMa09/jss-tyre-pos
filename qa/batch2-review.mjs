import { chromium } from "playwright";

const base = "https://tyre-pos.vercel.app";
const dt = "2026-12-07";

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext();
  const p = await c.newPage();

  await p.goto(base, { waitUntil: "networkidle" });
  await p.fill('input[type="email"]', "owner@shop.com");
  await p.fill('input[type="password"]', "admin123");
  await p.click('button[type="submit"]');
  await p.waitForSelector("main h2", { timeout: 15000 });

  // Get a real product ID for Edit Product
  const firstId = await p.evaluate(async () => {
    const r = await fetch("/api/products?q=2+way+dye");
    const d = await r.json();
    return d.items?.[0]?._id;
  });

  // 1. Item page with all variants
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/item?master=Tyre&brand=General&name=${encodeURIComponent("Tyre 10 inch rim")}`, { waitUntil: "networkidle" });
    await p.waitForSelector("main h2", { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-item-${w}.png` });
  }

  // 2. Edit Product
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/products/${firstId}/edit`, { waitUntil: "networkidle" });
    await p.waitForSelector("main h2", { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-edit-product-${w}.png` });
  }

  // 3. Search for "2 way dye"
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/search`, { waitUntil: "networkidle" });
    await p.fill('input[placeholder="Search items"]', "2 way dye");
    await p.waitForSelector('a[href^="/item?"]', { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-search-2way-${w}.png` });
  }

  // 4. Stock after a restock with toast showing
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/inventory`, { waitUntil: "networkidle" });
    await p.waitForSelector("main h2", { timeout: 15000 });
    const qtyInput = p.locator(w < 768 ? '.md\\:hidden input[placeholder="Qty"]' : 'table input[placeholder="Qty"]').first();
    await qtyInput.fill("1");
    const restockBtn = p.locator(w < 768 ? '.md\\:hidden button:has-text("+ Restock")' : 'table button:has-text("+ Restock")').first();
    await restockBtn.click();
    await p.waitForSelector("text=Stock updated", { timeout: 10000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-stock-toast-${w}.png` });
  }

  // 5. Sections showing Tubeless Kit
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/sections`, { waitUntil: "networkidle" });
    await p.waitForSelector("text=Tubeless Kit", { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-sections-${w}.png` });
  }

  await b.close();
  console.log("Captured all 10 dated Batch 2 review screenshots!");
})();
