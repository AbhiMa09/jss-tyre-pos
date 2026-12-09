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
const outDir = path.join("qa", "after", "batch-3b-s1");
fs.mkdirSync(outDir, { recursive: true });
const shot = (name) => path.join(outDir, `${name}-${HHMM}.png`);

await mongoose.connect(process.env.QA_MONGODB_URI);
console.log("QA DB:", mongoose.connection.name);
const P = mongoose.connection.collection("products");
const S = mongoose.connection.collection("sales");
const U = mongoose.connection.collection("users");

const origTyr001 = await P.findOne({ sku: "TYR001" });
await P.updateOne({ sku: "TYR001" }, { $set: { price: 5000, wholesale: 5000, cost: 4000, stock: 20 } });

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3015"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3015/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server failed to start");
};

let createdSaleId = null;

try {
  await waitReady();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();

  // 1. Owner: line price lowered + bill discount
  await page.goto("http://localhost:3015/");
  await page.waitForSelector('input[type="email"], input[name="email"]', { timeout: 25000 });
  await page.fill('input[type="email"], input[name="email"]', "owner@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  await page.goto("http://localhost:3015/");
  await page.waitForSelector('input[placeholder*="Search"]', { timeout: 8000 });
  await page.fill('input[placeholder*="Search"]', "TYR001");
  await page.waitForTimeout(500);
  await page.locator('div.glass.cursor-pointer').first().click();
  await page.click('button:has-text("item")');
  await page.waitForTimeout(300);

  // Tap price to edit -> 4500 (-10%)
  await page.locator('button.underline:visible').first().click();
  await page.locator('input[type="number"]:visible').first().fill("4500");
  // Bill discount -> 500
  await page.locator('input[placeholder*="Discount"]:visible').fill("500");
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("stage1-cart-discount-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("stage1-cart-discount-1440"), fullPage: true });

  await page.locator('button:has-text("Charge"):visible').click();
  await page.waitForTimeout(1000);

  const sale = await S.findOne({}, { sort: { createdAt: -1 } });
  createdSaleId = sale?._id;
  console.log("Stage 1 Sale record:", JSON.stringify({
    _id: sale._id,
    subtotal: sale.subtotal,
    discount: sale.discount,
    total: sale.total,
    items: sale.items,
  }, null, 2));

  const dash = await page.evaluate(() => fetch("/api/dashboard").then((r) => r.json()));
  console.log("Stage 1 Dashboard today:", JSON.stringify(dash.today));

  // 2. Cashier: below-cost check
  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
  await page.goto("http://localhost:3015/");
  await page.fill('input[type="email"], input[name="email"]', "cashier@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  const c1 = await page.evaluate(async (pid) => {
    const r = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ id: pid, name: "Tyre", qty: 1, price: 3000 }], method: "cash" }),
    });
    return { status: r.status, body: await r.json() };
  }, String(origTyr001._id));
  console.log("Cashier without sales.discount:", JSON.stringify(c1));

  await U.updateOne({ email: "cashier@shop.com" }, { $set: { extra: ["sales.discount"] } });
  const c2 = await page.evaluate(async (pid) => {
    const r = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ id: pid, name: "Tyre", qty: 1, price: 3000 }], method: "cash" }),
    });
    return { status: r.status, body: await r.json() };
  }, String(origTyr001._id));
  console.log("Cashier WITH sales.discount (below cost):", JSON.stringify(c2));

  await browser.close();
} finally {
  await U.updateOne({ email: "cashier@shop.com" }, { $set: { extra: [] } });
  await P.updateOne({ sku: "TYR001" }, { $set: { price: origTyr001.price, wholesale: origTyr001.wholesale, cost: origTyr001.cost, stock: origTyr001.stock } });
  if (createdSaleId) await S.deleteOne({ _id: createdSaleId });
  await mongoose.disconnect();
  srv.kill();
}
