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
const outDir = path.join("qa", "after", "batch-3a");
fs.mkdirSync(outDir, { recursive: true });
const shot = (name) => path.join(outDir, `${name}-${HHMM}.png`);

await mongoose.connect(process.env.QA_MONGODB_URI);
console.log("QA DB:", mongoose.connection.name);
const P = mongoose.connection.collection("products");
const C = mongoose.connection.collection("customers");
const S = mongoose.connection.collection("sales");
const DP = mongoose.connection.collection("duepayments");

// Ensure TYR001 has stock & price in QA DB for scenarios
const origTyr001 = await P.findOne({ sku: "TYR001" });
await P.updateOne({ sku: "TYR001" }, { $set: { price: 5000, wholesale: 5000, cost: 4000, stock: 20 } });

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3013"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3013/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server failed to start");
};

const istToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const addDaysIst = (dStr, n) => {
  const [y, m, d] = dStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const createdCustIds = [];
const createdSaleIds = [];

try {
  await waitReady();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await ctx.newPage();

  // Login
  await page.goto("http://localhost:3013/");
  await page.fill('input[type="email"], input[name="email"]', "owner@shop.com");
  await page.fill('input[type="password"], input[name="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  // Scenario a: Walk-in, full cash payment
  await page.goto("http://localhost:3013/");
  await page.waitForSelector('input[placeholder*="Search"]', { timeout: 8000 });
  await page.fill('input[placeholder*="Search"]', "TYR001");
  await page.waitForTimeout(500);
  await page.locator('div.glass.cursor-pointer').first().click();
  await page.click('button:has-text("item")');
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-walkin-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-walkin-1440"), fullPage: true });
  await page.locator('button:has-text("Charge"):visible').click();
  await page.waitForTimeout(800);
  console.log("Scenario a (Walk-in full cash): done");

  // Scenario b: New customer, 10,000 bill, 5,000 paid by UPI, 5,000 due, due +7, reminder +5
  await page.setViewportSize({ width: 412, height: 915 });
  await page.fill('input[placeholder*="Search"]', "TYR001");
  await page.waitForTimeout(500);
  await page.locator('div.glass.cursor-pointer').first().click();
  await page.locator('div.glass.cursor-pointer').first().click(); // qty 2 -> 10,000
  await page.click('button:has-text("item")');
  await page.waitForTimeout(300);
  await page.locator('button:has-text("New"):visible').click();
  await page.locator('input[placeholder="Customer name"]:visible').fill("QA Test Buyer");
  await page.locator('input[placeholder*="Phone"]:visible').fill("9876543210");
  await page.locator('input[type="number"]:visible').fill("5000");
  await page.locator('button:has-text("Online (UPI)"):visible').click();
  const today = istToday();
  const rem5 = addDaysIst(today, 5);
  await page.locator('input[type="date"]:visible').nth(1).fill(rem5);
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-new-partial-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-new-partial-1440"), fullPage: true });
  await page.locator('button:has-text("Charge"):visible').click();
  await page.waitForTimeout(1000);

  const qaCust = await C.findOne({ name: "QA Test Buyer" });
  createdCustIds.push(qaCust._id);
  const saleB = await S.findOne({ customer: qaCust._id }, { sort: { createdAt: -1 } });
  createdSaleIds.push(saleB._id);
  console.log("Scenario b DB record:", JSON.stringify({
    _id: saleB._id,
    customer: saleB.customer,
    total: saleB.total,
    paid: saleB.paid,
    due: saleB.due,
    payments: saleB.payments,
    dueDate: saleB.dueDate,
    reminderDate: saleB.reminderDate,
    kind: saleB.kind,
  }, null, 2));

  // Scenario c: Existing customer partial sale
  await page.setViewportSize({ width: 412, height: 915 });
  await page.fill('input[placeholder*="Search"]', "TYR001");
  await page.waitForTimeout(500);
  await page.locator('div.glass.cursor-pointer').first().click();
  await page.click('button:has-text("item")');
  await page.waitForTimeout(300);
  await page.locator('button:has-text("Existing"):visible').click();
  await page.waitForTimeout(400);
  await page.locator('select:visible').selectOption(String(qaCust._id));
  await page.locator('input[type="number"]:visible').fill("1000");
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-existing-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot("checkout-existing-1440"), fullPage: true });
  await page.locator('button:has-text("Charge"):visible').click();
  await page.waitForTimeout(1000);
  const saleC = await S.findOne({ customer: qaCust._id, _id: { $ne: saleB._id } });
  if (saleC) createdSaleIds.push(saleC._id);
  console.log("Scenario c (Existing customer partial): done");

  // Scenario d: Receive 3,000 cash -> oldest sale reduced first
  const payRes = await page.evaluate(async (cid) => {
    const r = await fetch(`/api/customers/${cid}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 3000, method: "cash", note: "QA part pay" }),
    });
    return r.json();
  }, String(qaCust._id));
  const saleBAfter = await S.findOne({ _id: saleB._id });
  console.log("Scenario d: oldest sale due after 3000 cash:", saleBAfter.due, "| totalDue:", payRes.customer?.totalDue);

  // Scenario e: Set due date to yesterday -> Overdue badge & dashboard card
  const yest = addDaysIst(today, -1);
  await S.updateOne({ _id: saleB._id }, { $set: { dueDate: new Date(`${yest}T00:00:00+05:30`), reminderDate: new Date(`${yest}T00:00:00+05:30`) } });

  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3013/dues");
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot("dues-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("dues-1440"), fullPage: true });

  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(`http://localhost:3013/dues/${qaCust._id}`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot("customer-detail-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("customer-detail-1440"), fullPage: true });

  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("http://localhost:3013/dashboard");
  await page.waitForTimeout(700);
  await page.screenshot({ path: shot("dashboard-reminders-412"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("dashboard-reminders-1440"), fullPage: true });

  // Scenario f: Double-tap Charge (same requestId)
  const rid = `qa-dbl-${Date.now()}`;
  const dbl = await page.evaluate(async ({ pid, rid }) => {
    const body = JSON.stringify({ items: [{ id: pid, name: "Tyre", qty: 1 }], method: "cash", type: "retail", paid: 5000, requestId: rid });
    const [r1, r2] = await Promise.all([
      fetch("/api/sales", { method: "POST", headers: { "Content-Type": "application/json" }, body }),
      fetch("/api/sales", { method: "POST", headers: { "Content-Type": "application/json" }, body }),
    ]);
    return [r1.status, r2.status];
  }, { pid: String(origTyr001._id), rid });
  const dblCount = await S.countDocuments({ requestId: rid });
  console.log("Scenario f (Double-tap Charge): statuses", dbl, "| sales created:", dblCount);

  // Scenario g: Validation checks
  const valChecks = await page.evaluate(async (pid) => {
    const post = (b) => fetch("/api/sales", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, err: (await r.json()).error }));
    const item = [{ id: pid, name: "Tyre", qty: 1 }];
    return {
      paidAboveTotal: await post({ items: item, method: "cash", paid: 99999 }),
      dueWithWalkin: await post({ items: item, method: "cash", paid: 1000 }),
      remAfterDue: await post({ items: item, method: "cash", paid: 1000, newCustomer: { name: "X", phone: "999" }, dueDate: "2026-12-10", reminderDate: "2026-12-12" }),
      dueNoPhone: await post({ items: item, method: "cash", paid: 1000, newCustomer: { name: "X", phone: "" } }),
    };
  }, String(origTyr001._id));
  console.log("Scenario g (Validations):", JSON.stringify(valChecks));

  await browser.close();
} finally {
  await P.updateOne({ sku: "TYR001" }, { $set: { price: origTyr001.price, wholesale: origTyr001.wholesale, cost: origTyr001.cost, stock: origTyr001.stock } });
  if (createdCustIds.length) {
    await C.deleteMany({ _id: { $in: createdCustIds } });
    await DP.deleteMany({ customer: { $in: createdCustIds } });
    await S.deleteMany({ customer: { $in: createdCustIds } });
  }
  await S.deleteMany({ requestId: /^qa-dbl-/ });
  await mongoose.disconnect();
  srv.kill();
}
