import fs from "fs";
import { spawn } from "child_process";
import mongoose from "mongoose";
import { chromium } from "playwright";

fs.readFileSync(".env.local", "utf8").split(/\r?\n/).forEach((l) => {
  const m = l.match(/^\s*([^#=]+)=(.*)$/);
  if (m) process.env[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
});

if (!process.env.QA_MONGODB_URI) throw new Error("QA_MONGODB_URI missing");

await mongoose.connect(process.env.QA_MONGODB_URI);
console.log("QA DB:", mongoose.connection.name);
const P = mongoose.connection.collection("products");
const S = mongoose.connection.collection("sales");
const C = mongoose.connection.collection("customers");
const DP = mongoose.connection.collection("duepayments");
const SL = mongoose.connection.collection("stocklogs");

const p1 = await P.findOne({ sku: "TYR001" });
const p2 = await P.findOne({ sku: "TYR002" });
const orig1 = { price: p1.price, wholesale: p1.wholesale, cost: p1.cost, stock: p1.stock };
const orig2 = { price: p2.price, wholesale: p2.wholesale, cost: p2.cost, stock: p2.stock };
await P.updateOne({ _id: p1._id }, { $set: { price: 1000, wholesale: 800, cost: 600, stock: 20 } });
await P.updateOne({ _id: p2._id }, { $set: { price: 500, wholesale: 400, cost: 300, stock: 20 } });

const srv = spawn("npx.cmd", ["next", "dev", "-p", "3016"], {
  env: { ...process.env, MONGODB_URI: process.env.QA_MONGODB_URI },
  shell: true,
  stdio: "ignore",
});

const waitReady = async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch("http://localhost:3016/");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server failed to start");
};

const createdSales = [];
let createdCust = null;

try {
  await waitReady();
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("http://localhost:3016/");
  await page.waitForSelector('input[type="email"]', { timeout: 25000 });
  await page.fill('input[type="email"]', "owner@shop.com");
  await page.fill('input[type="password"]', process.env.SEED_PASSWORD || "admin123");
  await page.click('button[type="submit"]');
  await page.waitForSelector("main h2", { timeout: 15000 });

  // 1. Mixed bill + sequential billNumber
  const mixed = await page.evaluate(async ({ id1, id2 }) => {
    const r = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          { id: id1, name: "P1", qty: 5, priceList: "wholesale" },
          { id: id2, name: "P2", qty: 2, priceList: "retail" },
        ],
        method: "cash",
        paid: 2000,
        newCustomer: { name: "Stage2 QA Cust", phone: "9998887776" },
      }),
    });
    return r.json();
  }, { id1: String(p1._id), id2: String(p2._id) });
  createdSales.push(mixed._id);
  createdCust = mixed.customer;
  console.log("Mixed bill:", { billNumber: mixed.billNumber, kind: mixed.kind, total: mixed.total, due: mixed.due });

  // 2. Dashboard split
  const dash = await page.evaluate(() => fetch("/api/dashboard").then((r) => r.json()));
  console.log("Dashboard kinds:", dash.kinds);

  // 3. Partial return (2 of 5 units: 1 restock, 1 damaged) + reject > sold
  const retOk = await page.evaluate(async ({ sid, pid }) => {
    const r = await fetch(`/api/sales/${sid}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [
          { productId: pid, qty: 1, condition: "restock" },
          { productId: pid, qty: 1, condition: "damaged" },
        ],
        method: "cash",
      }),
    });
    return r.json();
  }, { sid: String(mixed._id), pid: String(p1._id) });
  console.log("Return 2 of 5:", { refund: retOk.refund, dueReduced: retOk.dueReduced, cashRefund: retOk.cashRefund });

  const retOver = await page.evaluate(async ({ sid, pid }) => {
    const r = await fetch(`/api/sales/${sid}/return`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ productId: pid, qty: 10, condition: "restock" }] }),
    });
    return { status: r.status, body: await r.json() };
  }, { sid: String(mixed._id), pid: String(p1._id) });
  console.log("Return > sold:", retOver);

  // 4. Customer FIFO pay
  const payRes = await page.evaluate(async (cid) => {
    const r = await fetch(`/api/customers/${cid}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 500, method: "cash" }),
    });
    return { status: r.status, allocations: (await r.json()).payment?.allocations };
  }, String(createdCust));
  console.log("Customer /pay FIFO:", payRes);

  // 5. Void + double void
  const v1 = await page.evaluate(async (sid) => {
    const r = await fetch(`/api/sales/${sid}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "QA void test" }),
    });
    return { status: r.status, refundAmount: (await r.json()).refundAmount };
  }, String(mixed._id));
  const v2 = await page.evaluate(async (sid) => {
    const r = await fetch(`/api/sales/${sid}/void`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "QA void twice" }),
    });
    return { status: r.status, body: await r.json() };
  }, String(mixed._id));
  console.log("Void & double-void:", v1, v2);

  await browser.close();
} finally {
  await P.updateOne({ _id: p1._id }, { $set: orig1 });
  await P.updateOne({ _id: p2._id }, { $set: orig2 });
  if (createdSales.length) await S.deleteMany({ _id: { $in: createdSales.map((id) => new mongoose.Types.ObjectId(id)) } });
  if (createdCust) {
    await C.deleteOne({ _id: new mongoose.Types.ObjectId(createdCust) });
    await DP.deleteMany({ customer: new mongoose.Types.ObjectId(createdCust) });
  }
  await SL.deleteMany({ product: { $in: [p1._id, p2._id] } });
  await mongoose.disconnect();
  srv.kill();
}
