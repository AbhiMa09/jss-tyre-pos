import { chromium } from "playwright";
import fs from "fs";

const widths = [360, 412, 768, 1024, 1440];
const base = "http://localhost:3001";

function checkNonBlank(buf) {
  if (buf.length < 15000) return false;
  let sum = 0;
  let sumSq = 0;
  const step = Math.max(1, Math.floor(buf.length / 2000));
  let n = 0;
  for (let i = 0; i < buf.length; i += step) {
    const v = buf[i];
    sum += v;
    sumSq += v * v;
    n++;
  }
  const mean = sum / n;
  const variance = sumSq / n - mean * mean;
  return variance > 100;
}

(async () => {
  fs.mkdirSync("qa/after", { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !(res.url().includes("/api/me") && res.status() === 401)) {
      errors.push(`http ${res.status()}: ${res.url()}`);
    }
  });

  const results = [];

  // 1. Login screen
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 915 });
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    const overflowOk = await page.evaluate(
      () => document.scrollingElement.scrollWidth <= window.innerWidth
    );
    const buf = await page.screenshot({ path: `qa/after/login-${w}.png` });
    const nonBlank = checkNonBlank(buf);
    results.push({ screen: "login", width: w, overflowOk, nonBlank, bytes: buf.length });
  }

  // Sign in
  await page.fill('input[type="email"]', "owner@shop.com");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector('main h2, [role="tablist"]', { timeout: 10000 });

  // 2. Sell & Dashboard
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
      const nonBlank = checkNonBlank(buf);
      results.push({ screen: name, width: w, overflowOk, nonBlank, bytes: buf.length });
    }
  }

  await browser.close();

  console.table(results);
  console.log("Errors:", errors.length ? errors : "NONE");
  const failed = results.some((r) => !r.overflowOk || !r.nonBlank) || errors.length > 0;
  process.exit(failed ? 1 : 0);
})();
