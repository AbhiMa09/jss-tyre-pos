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

  // 1. Edit Product for TYR004
  const tyr004Id = await p.evaluate(async () => {
    const r = await fetch("/api/products?q=TYR004");
    const d = await r.json();
    return d.items?.[0]?._id;
  });
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/products/${tyr004Id}/edit`, { waitUntil: "networkidle" });
    await p.waitForSelector('input[value="TYR004"]', { timeout: 15000 });
    await p.click('button:has-text("Save Changes")');
    await p.waitForSelector("text=Product updated", { timeout: 10000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-edit-tyr004-${w}.png` });
  }

  // 2. Search for "2 way dye", "tvs 90/90", "a1 plug"
  for (const [slug, query] of [
    ["2way", "2 way dye"],
    ["tvs90", "tvs 90/90"],
    ["a1plug", "a1 plug"],
  ]) {
    await p.setViewportSize({ width: 412, height: 915 });
    await p.goto(`${base}/search`, { waitUntil: "networkidle" });
    await p.fill('input[placeholder="Search items"]', query);
    await p.waitForFunction(
      () => !document.body.innerText.includes("260 matching variants"),
      { timeout: 15000 }
    );
    const countText = await p.locator("text=/\\d+ matching variants/").innerText();
    console.log(`Search "${query}":`, countText);
    await p.screenshot({ path: `qa/after/b2-${dt}-search-${slug}-412.png` });
    await p.setViewportSize({ width: 1440, height: 915 });
    await p.screenshot({ path: `qa/after/b2-${dt}-search-${slug}-1440.png` });
  }

  // 3. Add Product & Section Detail (Tyre)
  for (const w of [412, 1440]) {
    await p.setViewportSize({ width: w, height: 915 });
    await p.goto(`${base}/products/new`, { waitUntil: "networkidle" });
    await p.waitForSelector("main h2", { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-add-product-${w}.png` });

    await p.goto(`${base}/sections/Tyre`, { waitUntil: "networkidle" });
    await p.waitForSelector("main h2", { timeout: 15000 });
    await p.screenshot({ path: `qa/after/b2-${dt}-section-tyre-${w}.png` });
  }

  await b.close();
})();
