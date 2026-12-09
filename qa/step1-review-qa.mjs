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
const tyr004 = await P.findOne({ sku: "TYR004" });
if (!tyr004) throw new Error("TYR004 not found in QA DB");
const origTyr004 = { price: tyr004.price, wholesale: tyr004.wholesale, cost: tyr004.cost, stock: tyr004.stock };

const tubeTvs = await P.findOne({ master: "Tube", brand: /TVS/i });
const tyre10 = await P.findOne({ master: "Tyre", size: /10/ });

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3012"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3012/");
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

  // Login
  await page.goto("http://localhost:3012/");
  await page.fill('input[type="email"], input[name="email"]', "owner@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  // 1. Edit Product TYR004
  await page.goto(`http://localhost:3012/products/${tyr004._id}/edit`);
  await page.waitForFunction(() => {
    const el = document.querySelector('input[placeholder="Unique SKU"]');
    return el && el.value.trim().length > 0;
  }, { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("edit-tyr004-filled"), fullPage: true });

  // Change retail to 1250 and save
  const nums = page.locator('input[type="number"]');
  await nums.nth(0).fill("1250");
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await page.goto("http://localhost:3012/products");
  await page.waitForSelector(".card", { timeout: 8000 });
  await page.fill('input[placeholder="Search items"]', "TYR004");
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("products-tyr004-1250"), fullPage: true });

  // Verify PATCH rejects empty string
  const patchRes = await page.evaluate(async (id) => {
    const r = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "" }),
    });
    return { status: r.status, body: await r.json() };
  }, String(tyr004._id));
  console.log("PATCH empty name check:", patchRes);

  // 2. Item page: real items at 412 and 1440 + unknown item
  if (tubeTvs) {
    const url = `http://localhost:3012/item?master=${encodeURIComponent(tubeTvs.master)}&brand=${encodeURIComponent(tubeTvs.brand)}&name=${encodeURIComponent(tubeTvs.name)}`;
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto(url);
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot("item-tube-tvs-412"), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot("item-tube-tvs-1440"), fullPage: true });
  }
  if (tyre10) {
    const url = `http://localhost:3012/item?master=${encodeURIComponent(tyre10.master)}&brand=${encodeURIComponent(tyre10.brand)}&name=${encodeURIComponent(tyre10.name)}`;
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto(url);
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot("item-tyre10-412"), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot("item-tyre10-1440"), fullPage: true });
  }

  // Unknown item check
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3012/item?master=Tyre&brand=Unknown&name=DoesNotExist");
  await page.waitForTimeout(600);
  const notFoundText = await page.innerText("body");
  console.log("Unknown item shows 'Item not found':", notFoundText.includes("Item not found"));

  // 3. Viewport screenshots (fullPage: false) scrolled to bottom of Products & Add Product at 412 & 1440
  for (const [label, url] of [["products-bottom", "http://localhost:3012/products"], ["add-product-bottom", "http://localhost:3012/products/new"]]) {
    for (const [w, h] of [[412, 915], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(url);
      await page.waitForTimeout(700);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(300);
      await page.screenshot({ path: shot(`${label}-${w}`), fullPage: false });
    }
  }

  await browser.close();
} finally {
  await P.updateOne({ sku: "TYR004" }, { $set: origTyr004 });
  await mongoose.disconnect();
  srv.kill();
}
