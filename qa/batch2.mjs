import { chromium } from "playwright";

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext();
  const p = await c.newPage();
  await p.goto("https://tyre-pos.vercel.app", { waitUntil: "networkidle" });
  await p.fill('input[type="email"]', "owner@shop.com");
  await p.fill('input[type="password"]', "admin123");
  await p.click('button[type="submit"]');
  await p.waitForSelector("main h2", { timeout: 15000 });

  const routes = [
    ["search", "https://tyre-pos.vercel.app/search"],
    ["sections", "https://tyre-pos.vercel.app/sections"],
    ["section-tyre", "https://tyre-pos.vercel.app/sections/Tyre"],
    ["stock", "https://tyre-pos.vercel.app/inventory"],
    ["add-product", "https://tyre-pos.vercel.app/products/new"],
  ];

  const results = [];
  for (const [name, url] of routes) {
    for (const w of [412, 1440]) {
      await p.setViewportSize({ width: w, height: 915 });
      await p.goto(url, { waitUntil: "networkidle" });
      await p.waitForSelector("main h2", { timeout: 15000 });
      const overflowOk = await p.evaluate(
        () => document.scrollingElement.scrollWidth <= window.innerWidth
      );
      const buf = await p.screenshot({ path: `qa/after/b2-${name}-${w}.png` });
      results.push({ screen: `${name}-${w}`, overflowOk, nonBlank: buf.length > 15000, bytes: buf.length });
    }
  }
  await b.close();
  console.table(results);
})();
