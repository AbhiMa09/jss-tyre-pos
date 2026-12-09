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
const outDir = path.join("qa", "after");
fs.mkdirSync(outDir, { recursive: true });
const shot = (name) => path.join(outDir, `${name}-${HHMM}.png`);

await mongoose.connect(process.env.QA_MONGODB_URI);
console.log("QA DB:", mongoose.connection.name);
const P = mongoose.connection.collection("products");
const tyr004 = await P.findOne({ sku: "TYR004" });
if (!tyr004) throw new Error("TYR004 not found in QA DB");
const origTyr004 = { price: tyr004.price, wholesale: tyr004.wholesale, cost: tyr004.cost, stock: tyr004.stock };

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3011"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3011/");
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
  await page.goto("http://localhost:3011/");
  await page.fill('input[type="email"], input[name="email"]', "owner@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  const [loginRes] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/api/auth/login")),
    page.click('button[type="submit"]'),
  ]);
  console.log("Login status:", loginRes.status());
  await page.waitForSelector("main h2", { timeout: 15000 });

  // 1. Products list at 412 and 1440
  await page.goto("http://localhost:3011/products");
  await page.waitForSelector(".card", { timeout: 8000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: shot("products-412"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("products-1440"), fullPage: true });

  // 2. Edit Product TYR004
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(`http://localhost:3011/products/${tyr004._id}/edit`);
  await page.waitForSelector('input[placeholder="Unique SKU"]', { timeout: 8000 });
  const nums = page.locator('input[type="number"]');
  await nums.nth(0).fill("1250"); // retail
  await nums.nth(1).fill("1100"); // wholesale
  await nums.nth(2).fill("950");  // cost
  await nums.nth(3).fill("12");   // stock
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("edit-tyr004-filled"), fullPage: true });
  await page.click('button:has-text("Save")');
  await page.waitForTimeout(1000);
  await page.goto("http://localhost:3011/products");
  await page.waitForSelector(".card", { timeout: 8000 });
  await page.fill('input[placeholder="Search items"]', "TYR004");
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("products-tyr004-updated"), fullPage: true });

  // 3. Add Product SKU auto-generation check
  await page.goto("http://localhost:3011/products/new");
  await page.waitForTimeout(700);
  const autoSku = await page.inputValue('input[placeholder="Unique SKU"]');
  console.log("Auto-generated Tyre SKU:", autoSku);
  await page.screenshot({ path: shot("add-product-sku"), fullPage: true });

  // 4. Search tests: "2 way dye", "tvs 90/90", "a1 plug", and 1440
  await page.goto("http://localhost:3011/search");
  const searchInput = page.locator('input[placeholder*="Search"]');
  await searchInput.fill("2 way dye");
  await page.waitForTimeout(600);
  const body2way = await page.innerText("body");
  console.log("Search '2 way dye' has '1 matching variant':", body2way.includes("1 matching variant") && !body2way.includes("1 matching variants"));
  await page.screenshot({ path: shot("search-2-way-dye-412"), fullPage: true });

  await searchInput.fill("tvs 90/90");
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("search-tvs-90-90-412"), fullPage: true });

  await searchInput.fill("a1 plug");
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("search-a1-plug-412"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("search-1440"), fullPage: true });

  // 5. Section Detail (Tyre) at 412 and 1440
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3011/sections/Tyre");
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot("section-tyre-412"), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("section-tyre-1440"), fullPage: true });

  // 6. Item page natural sort + stepper + actions
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3011/item?master=Tyre&brand=TVS%20Eurogrip&name=TVS%20Eurogrip%20Tyre");
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot("item-tvs-412"), fullPage: true });

  await browser.close();
} finally {
  // Restore TYR004 in QA DB
  await P.updateOne({ sku: "TYR004" }, { $set: origTyr004 });
  await mongoose.disconnect();
  srv.kill();
}
