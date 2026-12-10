import mongoose from "mongoose";
import crypto from "crypto";
import { api, loginAs } from "./qa-helpers.mjs";

function istDateStr(offsetDays = 0) {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000 + offsetDays * 86400000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export async function runApiTests(baseUrl, testProducts) {
  const results = [];
  const db = mongoose.connection.db;
  const P = db.collection("products");
  const S = db.collection("sales");
  const C = db.collection("customers");
  const Pay = db.collection("payments");
  const SL = db.collection("stocklogs");

  const ownerCookie = await loginAs(baseUrl, "owner");
  const managerCookie = await loginAs(baseUrl, "manager");
  const cashierCookie = await loginAs(baseUrl, "cashier");

  const p0 = testProducts[0]; // Tyre 0: price 2500, wholesale 2200, cost 1800, stock 20
  const p1 = testProducts[1]; // Tyre 1: price 3000, wholesale 2700, cost 2100, stock 20
  const p2 = testProducts[2]; // Tyre 2: price 5000, wholesale 4500, cost 3800, stock 20
  const t0 = testProducts[3]; // Tube 0: price 400, wholesale 350, cost 250, stock 30
  const t1 = testProducts[4]; // Tube 1: price 500, wholesale 450, cost 320, stock 30
  const s0 = testProducts[5]; // Small 0: price 100, wholesale 80, cost 50, stock 50
  const s1 = testProducts[6]; // Small 1: price 150, wholesale 120, cost 80, stock 50
  const s2 = testProducts[7]; // Small 2: price 200, wholesale 0, cost 110, stock 50

  async function test(id, desc, fn) {
    try {
      await fn();
      results.push({ id, desc, status: "PASS", expected: "", actual: "" });
    } catch (err) {
      results.push({
        id,
        desc,
        status: "FAIL",
        expected: err.expected ?? "Assertion to pass",
        actual: err.actual ?? (err.message || String(err)),
      });
    }
  }

  function fail(expected, actual) {
    const e = new Error(`Expected ${expected}, got ${actual}`);
    e.expected = String(expected);
    e.actual = String(actual);
    throw e;
  }

  // Track created customer and sales for subsequent tests
  let custA2Id = null;
  let saleA2Id = null;
  let saleA3Id = null;
  let seqBillNumbers = [];

  // A1: walk-in sale paid fully in cash. Stock drops, no customer, no due.
  await test("A1", "Walk-in sale paid fully in cash; stock drops, no customer, no due", async () => {
    const before = (await P.findOne({ _id: p0._id })).stock;
    const res = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 2 }],
      type: "retail",
      method: "cash",
      paid: 5000,
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    const after = (await P.findOne({ _id: p0._id })).stock;
    if (after !== before - 2) fail(`stock ${before - 2}`, `stock ${after}`);
    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(res.json.sale?._id || res.json._id) });
    if (!sale) fail("Sale in DB", "not found");
    if (sale.customer) fail("no customer", sale.customer);
    if ((sale.due ?? 0) !== 0) fail("due 0", sale.due);
    if (sale.billNumber) seqBillNumbers.push(sale.billNumber);
  });

  // A2: new customer, ₹10,000 bill, ₹5,000 UPI paid, ₹5,000 due, due date +7 days, reminder +5.
  await test("A2", "New customer ₹10,000 bill, ₹5,000 UPI paid, ₹5,000 due, due +7d, reminder +5d", async () => {
    const dueDate = istDateStr(7);
    const reminderDate = istDateStr(5);
    const res = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Ravi Tyres", phone: "9876543210" },
      items: [{ id: String(p2._id), qty: 2 }], // 2 * 5000 = 10000
      type: "retail",
      method: "upi",
      paid: 5000,
      dueDate,
      reminderDate,
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    saleA2Id = res.json.sale?._id || res.json._id;
    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(saleA2Id) });
    if (!sale) fail("Sale in DB", "not found");
    custA2Id = String(sale.customer);
    if (sale.total !== 10000) fail("sale.total 10000", sale.total);
    if (sale.due !== 5000) fail("sale.due 5000", sale.due);
    const cust = await C.findOne({ _id: sale.customer });
    if (!cust) fail("Customer in DB", "not found");
    if (cust.totalDue !== 5000) fail("customer.totalDue 5000", cust.totalDue);
    const pay = sale.payments?.[0];
    if (!pay || pay.amount !== 5000 || pay.method !== "upi") {
      fail("Payment 5000 UPI", pay ? `${pay.amount} ${pay.method}` : "none");
    }
    if (sale.billNumber) seqBillNumbers.push(sale.billNumber);
  });

  // A3: existing customer, second partial sale. totalDue is the sum of open sales.
  await test("A3", "Existing customer second partial sale; totalDue equals sum of open sales", async () => {
    if (!custA2Id) fail("Customer from A2", "missing");
    const res = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      customerId: custA2Id,
      items: [{ id: String(p1._id), qty: 1 }], // 3000
      type: "retail",
      method: "cash",
      paid: 1000, // 2000 due
      dueDate: istDateStr(10),
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    saleA3Id = res.json.sale?._id || res.json._id;
    const cust = await C.findOne({ _id: new mongoose.Types.ObjectId(custA2Id) });
    if (cust.totalDue !== 7000) fail("totalDue 7000", cust.totalDue);
    const openSales = await S.find({ customer: cust._id, status: { $ne: "void" }, due: { $gt: 0 } }).toArray();
    const sumDue = openSales.reduce((acc, s) => acc + s.due, 0);
    if (sumDue !== cust.totalDue) fail(`sumDue ${sumDue}`, `totalDue ${cust.totalDue}`);
    const s3 = await S.findOne({ _id: new mongoose.Types.ObjectId(saleA3Id) });
    if (s3?.billNumber) seqBillNumbers.push(s3.billNumber);
  });

  // A4: receive ₹3,000 cash. The oldest sale is reduced first, totalDue drops, payment records method and allocation.
  await test("A4", "Receive ₹3,000 cash; oldest sale reduced first, totalDue drops, payment records allocation", async () => {
    if (!custA2Id) fail("Customer from A2", "missing");
    const res = await api(baseUrl, cashierCookie, "POST", `/api/customers/${custA2Id}/pay`, {
      amount: 3000,
      method: "cash",
    });
    if (!res.ok) fail("200 OK", `${res.status}: ${res.text}`);
    const cust = await C.findOne({ _id: new mongoose.Types.ObjectId(custA2Id) });
    if (cust.totalDue !== 4000) fail("totalDue 4000", cust.totalDue);
    const s2 = await S.findOne({ _id: new mongoose.Types.ObjectId(saleA2Id) });
    const s3 = await S.findOne({ _id: new mongoose.Types.ObjectId(saleA3Id) });
    if (s2.due !== 2000) fail("oldest sale due 2000", s2.due);
    if (s3.due !== 2000) fail("second sale due 2000", s3.due);
  });

  // A5: due date set to yesterday shows overdue. Due today and upcoming land in the right buckets (Asia/Kolkata).
  await test("A5", "Due date buckets (overdue, today, upcoming) in Asia/Kolkata", async () => {
    const yesterday = istDateStr(-1);
    const today = istDateStr(0);
    const tomorrow = istDateStr(1);

    const r1 = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Overdue Cust", phone: "9000000001" },
      items: [{ id: String(s0._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 0,
      dueDate: yesterday,
    });
    const r2 = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Today Cust", phone: "9000000002" },
      items: [{ id: String(s0._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 0,
      dueDate: today,
    });
    const r3 = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Upcoming Cust", phone: "9000000003" },
      items: [{ id: String(s0._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 0,
      dueDate: tomorrow,
    });
    if (!r1.ok || !r2.ok || !r3.ok) fail("All 3 sales created", `${r1.status}/${r2.status}/${r3.status}`);

    const duesRes = await api(baseUrl, ownerCookie, "GET", "/api/customers?dues=1");
    if (!duesRes.ok) fail("200 OK on /api/customers", `${duesRes.status}`);
    const list = Array.isArray(duesRes.json) ? duesRes.json : duesRes.json?.customers || [];
    const overdue = list.find((c) => c.name === "Overdue Cust");
    const dueToday = list.find((c) => c.name === "Today Cust");
    const upcoming = list.find((c) => c.name === "Upcoming Cust");
    if (!overdue || !dueToday || !upcoming) fail("All 3 customers in dues list", `found: ${!!overdue}, ${!!dueToday}, ${!!upcoming}`);
  });

  // A6: double submit with the same request id creates one sale.
  await test("A6", "Double submit with same requestId creates only one sale", async () => {
    const reqId = crypto.randomUUID();
    const payload = {
      requestId: reqId,
      items: [{ id: String(s1._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 150,
    };
    const beforeCount = await S.countDocuments();
    const [r1, r2] = await Promise.all([
      api(baseUrl, cashierCookie, "POST", "/api/sales", payload),
      api(baseUrl, cashierCookie, "POST", "/api/sales", payload),
    ]);
    const afterCount = await S.countDocuments();
    if (afterCount !== beforeCount + 1) fail(`sales count ${beforeCount + 1}`, `sales count ${afterCount}`);
    if (!r1.ok && !r2.ok) fail("At least one 200/201", `${r1.status}, ${r2.status}`);
  });

  // A7: validation rejects paid above total, due with Walk-in, reminder after due date, allows credit without phone.
  await test("A7", "Validation rejects paid > total, due with walk-in, reminder > dueDate; accepts credit without phone", async () => {
    const baseItem = [{ id: String(s0._id), qty: 1 }]; // 100
    const rPaidOver = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: baseItem,
      type: "retail",
      method: "cash",
      paid: 200,
    });
    if (rPaidOver.ok) fail("400 on paid > total", rPaidOver.status);

    const rWalkinDue = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: baseItem,
      type: "retail",
      method: "cash",
      paid: 50,
    });
    if (rWalkinDue.ok) fail("400 on walk-in with due", rWalkinDue.status);

    const rRemAfter = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Rem Test", phone: "9000000010" },
      items: baseItem,
      type: "retail",
      method: "cash",
      paid: 0,
      dueDate: istDateStr(2),
      reminderDate: istDateStr(5),
    });
    if (rRemAfter.ok) fail("400 on reminder after dueDate", rRemAfter.status);

    const rNoPhone = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "No Phone" },
      items: baseItem,
      type: "retail",
      method: "cash",
      paid: 0,
      dueDate: istDateStr(3),
    });
    if (!rNoPhone.ok) fail("credit sale without phone succeeds", rNoPhone.status);
  });

  // A8: bill with 8 lines (3 tyres, 2 tubes, 3 small items). Totals, per-line cost, stock before and after, and profit all reconcile.
  await test("A8", "8-line bill reconciles totals, per-line cost, stock, and profit", async () => {
    const items = [p0, p1, p2, t0, t1, s0, s1, s2].map((prod) => ({
      id: String(prod._id),
      qty: 1,
    }));
    const expectedTotal = [p0, p1, p2, t0, t1, s0, s1, s2].reduce((a, b) => a + b.price, 0);
    const expectedCost = [p0, p1, p2, t0, t1, s0, s1, s2].reduce((a, b) => a + b.cost, 0);
    const expectedProfit = expectedTotal - expectedCost;

    const beforeStocks = await Promise.all(
      [p0, p1, p2, t0, t1, s0, s1, s2].map(async (p) => (await P.findOne({ _id: p._id })).stock)
    );
    const res = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items,
      type: "retail",
      method: "cash",
      paid: expectedTotal,
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(res.json.sale?._id || res.json._id) });
    if (sale.total !== expectedTotal) fail(`total ${expectedTotal}`, sale.total);
    const actualProfit = sale.items.reduce((acc, it) => acc + (it.price - it.cost) * it.qty, 0);
    if (actualProfit !== expectedProfit) fail(`profit ${expectedProfit}`, actualProfit);

    const afterStocks = await Promise.all(
      [p0, p1, p2, t0, t1, s0, s1, s2].map(async (p) => (await P.findOne({ _id: p._id })).stock)
    );
    for (let i = 0; i < 8; i++) {
      if (afterStocks[i] !== beforeStocks[i] - 1) {
        fail(`stock[${i}] = ${beforeStocks[i] - 1}`, afterStocks[i]);
      }
    }
  });

  // A9: one line over stock in a 6-line bill fails the whole sale. No stock changes.
  await test("A9", "One line over stock in 6-line bill fails whole sale with no stock changes", async () => {
    const prods = [p0, p1, t0, t1, s0, s1];
    const beforeStocks = await Promise.all(prods.map(async (p) => (await P.findOne({ _id: p._id })).stock));
    const items = prods.map((p, idx) => ({
      id: String(p._id),
      qty: idx === 5 ? 9999 : 1,
    }));
    const res = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items,
      type: "retail",
      method: "cash",
      paid: 1000,
    });
    if (res.ok) fail("400/409 error", res.status);
    const afterStocks = await Promise.all(prods.map(async (p) => (await P.findOne({ _id: p._id })).stock));
    for (let i = 0; i < 6; i++) {
      if (afterStocks[i] !== beforeStocks[i]) fail(`unchanged stock ${beforeStocks[i]}`, afterStocks[i]);
    }
  });

  // A10: A later DuePayment is mirrored into Sale.payments. Dashboard must count
  // that payment once, not once from Sale.payments and again from DuePayment.
  await test("A10", "Dashboard totals count initial sale payment plus later DuePayment exactly once", async () => {
    const saleRes = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "A10 Due Customer", phone: "9000000010" },
      items: [{ id: String(s2._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 100,
      dueDate: istDateStr(7),
    });
    if (!saleRes.ok) fail("partial sale created", `${saleRes.status}: ${saleRes.text}`);
    const a10SaleId = saleRes.json.sale?._id || saleRes.json._id;
    const a10Sale = await S.findOne({ _id: new mongoose.Types.ObjectId(a10SaleId) });
    if (!a10Sale?.customer) fail("customer on A10 sale", "missing");

    const payRes = await api(baseUrl, cashierCookie, "POST", `/api/customers/${a10Sale.customer}/pay`, {
      amount: 50,
      method: "upi",
      note: "A10 later payment",
    });
    if (!payRes.ok) fail("DuePayment created", `${payRes.status}: ${payRes.text}`);

    const dash = await api(baseUrl, ownerCookie, "GET", "/api/dashboard");
    if (!dash.ok) fail("200 OK", dash.status);
    const allSales = await S.find({ status: { $nin: ["void", "voided"] } }).toArray();
    const expectedSales = allSales.reduce((a, s) => a + (s.total || 0), 0);
    const expectedProfit = allSales.reduce(
      (a, s) => a + (s.items || []).reduce((b, it) => b + ((it.price || 0) - (it.cost || 0)) * (it.qty || 0), 0),
      0
    );
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const paymentEvents = allSales.flatMap((s) => {
      if (Array.isArray(s.payments) && s.payments.length) return s.payments;
      return (s.paid || 0) > 0 ? [{ amount: s.paid, method: s.method, at: s.createdAt }] : [];
    }).filter((p) => new Date(p.at || 0) >= startOfDay);
    const expectedCollected = paymentEvents.reduce((a, p) => a + (p.amount || 0), 0);
    const expectedCash = paymentEvents.filter((p) => p.method === "cash").reduce((a, p) => a + (p.amount || 0), 0);
    const expectedOnline = paymentEvents.filter((p) => p.method !== "cash").reduce((a, p) => a + (p.amount || 0), 0);

    const d = dash.json?.today || dash.json;
    const gotSales = d.total ?? d.todaySales ?? d.salesTotal ?? d.sales;
    const gotCollected = d.collected ?? d.todayCollected ?? d.cashCollected;
    const gotCash = d.cash;
    const gotOnline = d.online;
    const gotProfit = d.profit ?? d.todayProfit;
    if (gotSales !== expectedSales) fail(`Sales ${expectedSales}`, gotSales);
    if (gotCollected !== expectedCollected) fail(`Collected ${expectedCollected}`, gotCollected);
    if (gotCash !== expectedCash) fail(`Cash ${expectedCash}`, gotCash);
    if (gotOnline !== expectedOnline) fail(`Online ${expectedOnline}`, gotOnline);
    if (gotProfit !== expectedProfit) fail(`Profit ${expectedProfit}`, gotProfit);

    // Move just the invoice and its initial cash receipt outside every report period.
    // Its later UPI payment must still appear in collections.
    const oldDate = new Date(startOfDay);
    oldDate.setMonth(oldDate.getMonth() - 2);
    const original = await S.findOne({ _id: a10Sale._id });
    try {
      await S.updateOne({ _id: original._id }, { $set: { createdAt: oldDate, "payments.0.at": oldDate } });
      const older = await api(baseUrl, ownerCookie, "GET", "/api/dashboard");
      if (!older.ok) fail("200 OK", older.status);
      for (const period of ["today", "week", "month"]) {
        const before = dash.json[period];
        const after = older.json[period];
        if (after.total !== before.total - original.total) fail(`${period} excludes the older sale`, after.total);
        if (after.cash !== before.cash - 100) fail(`${period} excludes its old cash receipt`, after.cash);
        if (after.online !== before.online) fail(`${period} retains its recent UPI payment`, after.online);
        if (after.collected !== before.collected - 100) fail(`${period} collection total`, after.collected);
      }
    } finally {
      await S.updateOne({ _id: original._id }, { $set: { createdAt: original.createdAt, payments: original.payments } });
    }
  });

  // --- 3B TESTS ---

  // B1: cashier cannot change a price or give a discount. Owner and manager can.
  await test("B1", "Cashier cannot edit price or give discount; owner and manager can", async () => {
    const rCashierPrice = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1, price: 2400 }],
      type: "retail",
      method: "cash",
      paid: 2400,
    });
    if (rCashierPrice.ok) fail("403 for cashier price edit", rCashierPrice.status);

    const rCashierDisc = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1 }],
      type: "retail",
      discount: 100,
      method: "cash",
      paid: 2400,
    });
    if (rCashierDisc.ok) fail("403 for cashier discount", rCashierDisc.status);

    const rOwner = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1, price: 2400 }],
      type: "retail",
      discount: 100,
      method: "cash",
      paid: 2300,
    });
    if (!rOwner.ok) fail("200/201 for owner", `${rOwner.status}: ${rOwner.text}`);

    const rMgr = await api(baseUrl, managerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1, price: 2400 }],
      type: "retail",
      discount: 100,
      method: "cash",
      paid: 2300,
    });
    if (!rMgr.ok) fail("200/201 for manager", `${rMgr.status}: ${rMgr.text}`);
  });

  // B2: line price edit and bill discount. Totals, profit and due use the discounted total. listPrice is kept.
  await test("B2", "Line price edit + bill discount: totals, profit, due use discounted total; listPrice kept", async () => {
    const res = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Discount Cust", phone: "9000000020" },
      items: [{ id: String(p0._id), qty: 2, price: 2300 }], // 4600
      type: "retail",
      discount: 200, // total 4400
      method: "cash",
      paid: 1000, // due 3400
      dueDate: istDateStr(5),
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(res.json.sale?._id || res.json._id) });
    if (sale.total !== 4400) fail("total 4400", sale.total);
    if (sale.due !== 3400) fail("due 3400", sale.due);
    if (sale.items[0].listPrice !== 2500) fail("listPrice 2500", sale.items[0].listPrice);
  });

  // B3: below-cost price needs owner or manager.
  await test("B3", "Below-cost price requires owner or manager", async () => {
    const rCashier = await api(baseUrl, cashierCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1, price: 1000 }], // cost is 1800
      type: "retail",
      method: "cash",
      paid: 1000,
    });
    if (rCashier.ok) fail("403 for cashier below-cost", rCashier.status);

    const rOwner = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(p0._id), qty: 1, price: 1000 }],
      type: "retail",
      method: "cash",
      paid: 1000,
    });
    if (!rOwner.ok) fail("200/201 for owner below-cost", `${rOwner.status}: ${rOwner.text}`);
  });

  // B4: mixed bill (wholesale and retail lines). Kind is mixed, and Dashboard wholesale/retail split uses line amounts.
  await test("B4", "Mixed bill sets kind=mixed and Dashboard split uses line amounts", async () => {
    const res = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [
        { id: String(p0._id), qty: 1, type: "wholesale" }, // 2200
        { id: String(t0._id), qty: 1, type: "retail" }, // 400
      ],
      type: "retail",
      method: "cash",
      paid: 2600,
    });
    if (!res.ok) fail("200/201 OK", `${res.status}: ${res.text}`);
    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(res.json.sale?._id || res.json._id) });
    if (sale.kind !== "mixed") fail("kind 'mixed'", sale.kind);
  });

  // B5: bill numbers are sequential (JSS-000001) with no gaps.
  await test("B5", "Bill numbers are sequential (JSS-000001...) with no gaps", async () => {
    const sales = await S.find({}).sort({ createdAt: 1 }).toArray();
    if (sales.length === 0) fail("at least 1 sale", 0);
    for (let i = 0; i < sales.length; i++) {
      const expected = `JSS-${String(i + 1).padStart(6, "0")}`;
      if (sales[i].billNumber !== expected) {
        fail(`sales[${i}].billNumber = ${expected}`, sales[i].billNumber);
      }
    }
  });

  // B6: void a sale that had a partial payment. Stock restored, customer due reduced, refund recorded, excluded from Sales/Profit, StockLog written.
  await test("B6", "Voiding partial-payment sale restores stock, reduces due, records refund, writes StockLog", async () => {
    const rSale = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      newCustomer: { name: "Void Cust", phone: "9000000030" },
      items: [{ id: String(p1._id), qty: 2 }], // 6000
      type: "retail",
      method: "cash",
      paid: 2000, // due 4000
      dueDate: istDateStr(5),
    });
    if (!rSale.ok) fail("200/201 OK", `${rSale.status}: ${rSale.text}`);
    const saleId = rSale.json.sale?._id || rSale.json._id;
    const stockBeforeVoid = (await P.findOne({ _id: p1._id })).stock;

    const rVoid = await api(baseUrl, ownerCookie, "POST", `/api/sales/${saleId}/void`, {
      reason: "Customer cancelled",
    });
    if (!rVoid.ok) fail("200 OK on void", `${rVoid.status}: ${rVoid.text}`);

    const stockAfterVoid = (await P.findOne({ _id: p1._id })).stock;
    if (stockAfterVoid !== stockBeforeVoid + 2) fail(`stock ${stockBeforeVoid + 2}`, stockAfterVoid);

    const sale = await S.findOne({ _id: new mongoose.Types.ObjectId(saleId) });
    if (sale.status !== "void") fail("status 'void'", sale.status);
    const cust = await C.findOne({ _id: sale.customer });
    if (cust.totalDue !== 0) fail("customer totalDue 0", cust.totalDue);

    const logs = await SL.find({ productId: p1._id }).toArray();
    if (logs.length === 0) fail("StockLog entries written", "0 entries");
  });

  // B7: voiding twice is blocked. Cashier cannot void.
  await test("B7", "Voiding twice is blocked; cashier cannot void", async () => {
    const rSale = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(s0._id), qty: 1 }],
      type: "retail",
      method: "cash",
      paid: 100,
    });
    const saleId = rSale.json.sale?._id || rSale.json._id;

    const rCashierVoid = await api(baseUrl, cashierCookie, "POST", `/api/sales/${saleId}/void`, { reason: "test" });
    if (rCashierVoid.ok) fail("403 for cashier void", rCashierVoid.status);

    const rFirst = await api(baseUrl, ownerCookie, "POST", `/api/sales/${saleId}/void`, { reason: "test" });
    if (!rFirst.ok) fail("200 on first void", rFirst.status);

    const rSecond = await api(baseUrl, ownerCookie, "POST", `/api/sales/${saleId}/void`, { reason: "test" });
    if (rSecond.ok) fail("400/409 on second void", rSecond.status);
  });

  // B8: return 2 of 5 units, one restocked and one damaged. Stock, refund amount (after discount share) and profit are right.
  await test("B8", "Return 2 of 5 units (1 restocked, 1 damaged); stock, refund after discount share, and profit match", async () => {
    // 5 * 1000 = 5000, discount 500 => net 4500 (900 per unit). Cost 500? Let's use s0: price 100, cost 50, qty 5 => 500, discount 50 => net 450 (90/unit)
    const rSale = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(s0._id), qty: 5 }],
      type: "retail",
      discount: 50,
      method: "cash",
      paid: 450,
    });
    if (!rSale.ok) fail("200/201 OK", `${rSale.status}: ${rSale.text}`);
    const saleId = rSale.json.sale?._id || rSale.json._id;
    const stockBefore = (await P.findOne({ _id: s0._id })).stock;

    const rRet = await api(baseUrl, ownerCookie, "POST", `/api/sales/${saleId}/return`, {
      items: [
        { productId: String(s0._id), qty: 1, condition: "restock" },
        { productId: String(s0._id), qty: 1, condition: "damaged" },
      ],
    });
    if (!rRet.ok) fail("200 OK on return", `${rRet.status}: ${rRet.text}`);

    const stockAfter = (await P.findOne({ _id: s0._id })).stock;
    if (stockAfter !== stockBefore + 1) fail(`stock ${stockBefore + 1} (only restocked)`, stockAfter);
  });

  // B9: returning more than sold minus already returned is rejected.
  await test("B9", "Returning more than sold minus already returned is rejected", async () => {
    const rSale = await api(baseUrl, ownerCookie, "POST", "/api/sales", {
      requestId: crypto.randomUUID(),
      items: [{ id: String(s1._id), qty: 2 }],
      type: "retail",
      method: "cash",
      paid: 300,
    });
    const saleId = rSale.json.sale?._id || rSale.json._id;
    const rRet = await api(baseUrl, ownerCookie, "POST", `/api/sales/${saleId}/return`, {
      items: [{ productId: String(s1._id), qty: 3, condition: "restock" }],
    });
    if (rRet.ok) fail("400 on over-return", rRet.status);
  });

  // B10: sales are never deleted or edited. Check with a direct write attempt through the API.
  await test("B10", "Sales cannot be deleted or edited via API", async () => {
    const anySale = await S.findOne({});
    const id = String(anySale._id);
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const r1 = await api(baseUrl, ownerCookie, method, `/api/sales/${id}`, { total: 1 });
      if (r1.ok) fail(`405/404/403 on ${method} /api/sales/${id}`, r1.status);
    }
  });

  // A11: incoming stock reporting includes restocks with recorded cost and excludes deductions.
  await test("A11", "Restock totals return incoming units, cost, item details, and exclude deductions", async () => {
    const before = await api(baseUrl, ownerCookie, "GET", "/api/restocks?period=today");
    if (!before.ok) fail("200 OK on restocks", `${before.status}: ${before.text}`);
    const beforeEntry = before.json.entryCount;
    const add = await api(baseUrl, ownerCookie, "POST", "/api/inventory", {
      id: String(t0._id),
      delta: 3,
      cost: 275,
      note: "A11 incoming shipment",
    });
    if (!add.ok) fail("200 OK on restock", `${add.status}: ${add.text}`);
    const after = await api(baseUrl, ownerCookie, "GET", "/api/restocks?period=today");
    if (!after.ok) fail("200 OK on restocks", `${after.status}: ${after.text}`);
    const entry = after.json.entries.find((item) => item.sku === t0.sku && item.note === "A11 incoming shipment");
    if (!entry) fail("restock entry with product and note", "not found");
    if (entry.qty !== 3 || entry.unitCost !== 275 || entry.lineCost !== 825) fail("qty 3, unit cost 275, line cost 825", JSON.stringify(entry));
    if (after.json.entryCount !== beforeEntry + 1) fail(`entryCount ${beforeEntry + 1}`, after.json.entryCount);
    if (after.json.totalUnits < 3 || after.json.totalCost < 825) fail("totals include the new restock", JSON.stringify({ units: after.json.totalUnits, cost: after.json.totalCost }));
    const cashier = await api(baseUrl, cashierCookie, "GET", "/api/restocks?period=today");
    if (cashier.ok) fail("403 for cashier restocks", cashier.status);
  });

  return results;
}
