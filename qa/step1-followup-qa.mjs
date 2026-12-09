import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import mongoose from "mongoose";
import { chromium } from "playwright";

fs.readFileSync(".env.local", "utf8").split(/\r?\n/).forEach((l) => {
  const m = l.match(/^\s*([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
});

if (!process.env.QA_MONGODB_URI) throw new Error("QA_MONGODB_URI missing");

const now = new Date();
const HHMM = String(now.getHours()).padStart(2, "0") + String(now.getMinutes()).padStart(2, "0");
const outDir = path.join("qa", "after", "step-1");
fs.mkdirSync(outDir, { recursive: true });
const shot = (name) => path.join(outDir, `${name}-${HHMM}.png`);

await mongoose.connect(process.env.QA_MONGODB_URI);
console.log("QA DB:", mongoose.connection.name);
const P = mongoose.connection.collection("products");
const tubeTvs = await P.findOne({ master: "Tube", brand: /TVS/i });

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3014"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3014/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server failed to start");
};

try {
  await waitReady();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();

  await page.goto("http://localhost:3014/");
  await page.fill('input[type="email"], input[name="email"]', "owner@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  // 1. Tube · TVS Eurogrip at 412 and 1440 (viewport) + scrolled to bottom
  if (tubeTvs) {
    const url = `http://localhost:3014/item?master=${encodeURIComponent(tubeTvs.master)}&brand=${encodeURIComponent(tubeTvs.brand)}&name=${encodeURIComponent(tubeTvs.name)}`;
    for (const [w, h] of [[412, 915], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(url);
      await page.waitForTimeout(700);
      await page.screenshot({ path: shot(`item-tube-tvs-${w}`), fullPage: false });
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      await page.screenshot({ path: shot(`item-tube-tvs-bottom-${w}`), fullPage: false });
    }
  }

  // 2. Products & Add Product scrolled to bottom (viewport)
  for (const [label, url] of [["products-bottom", "http://localhost:3014/products"], ["add-product-bottom", "http://localhost:3014/products/new"]]) {
    for (const [w, h] of [[412, 915], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(url);
      await page.waitForTimeout(700);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      await page.screenshot({ path: shot(`${label}-${w}`), fullPage: false });
    }
  }

  // 3. Item not found
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3014/item?master=Tyre&brand=Unknown&name=DoesNotExist");
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("item-not-found-412"), fullPage: false });

  await browser.close();
} finally {
  await mongoose.disconnect();
  srv.kill();
}
