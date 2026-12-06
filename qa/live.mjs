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
  for (const [n, u] of [
    ["live-sell", "https://tyre-pos.vercel.app/"],
    ["live-dashboard", "https://tyre-pos.vercel.app/dashboard"],
  ]) {
    for (const w of [412, 1440]) {
      await p.setViewportSize({ width: w, height: 915 });
      await p.goto(u, { waitUntil: "networkidle" });
      await p.waitForSelector("main h2", { timeout: 15000 });
      const ok = await p.evaluate(
        () => document.scrollingElement.scrollWidth <= window.innerWidth
      );
      await p.screenshot({ path: `qa/after/${n}-${w}.png` });
      console.log(n, w, ok ? "PASS" : "FAIL");
    }
  }
  await b.close();
})();
