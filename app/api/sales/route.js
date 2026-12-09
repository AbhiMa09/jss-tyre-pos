import db from "@/lib/db";
import { Counter, Customer, Product, Sale, StockLog } from "@/lib/models";
import { can, guard } from "@/lib/rbac";

export async function GET(req) {
  const { err } = await guard("sales.create");
  if (err) return err;
  await db();
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  const f = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    f.$or = [{ billNumber: rx }, { customerName: rx }];
  }
  const sales = await Sale.find(f).sort({ createdAt: -1 }).limit(100).lean();
  return Response.json(sales);
}

function istTodayStr() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function addDaysIst(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function istDateToUtc(dateStr) {
  return new Date(`${dateStr}T00:00:00+05:30`);
}

export async function POST(req) {
  const { u, err } = await guard("sales.create");
  if (err) return err;
  const {
    items,
    method = "cash",
    type = "retail",
    paid,
    discount = 0,
    discountType = "amt",
    customerId,
    newCustomer,
    dueDate,
    reminderDate,
    requestId,
  } = await req.json();

  if (!Array.isArray(items) || items.length === 0) {
    return Response.json({ error: "Cart is empty" }, { status: 400 });
  }

  await db();
  if (requestId) {
    const existing = await Sale.findOne({ requestId }).lean();
    if (existing) return Response.json(existing, { status: 200 });
  }

  const done = [];
  const lines = [];
  let subtotal = 0;

  const rollbackStock = async () => {
    for (const d of done) await Product.updateOne({ _id: d.id }, { $inc: { stock: d.qty } });
  };

  for (const it of items) {
    const qty = Number(it.qty || 0);
    if (qty <= 0) continue;
    const p = await Product.findOneAndUpdate(
      { _id: it.id, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true }
    );
    if (!p) {
      await rollbackStock();
      const found = await Product.findById(it.id).select("name sku").lean().catch(() => null);
      const label = it.name || found?.name || found?.sku || it.id || "item";
      return Response.json({ error: "Insufficient stock for " + label }, { status: 409 });
    }
    const lineList = it.priceList || it.type || (type === "wholesale" ? "wholesale" : "retail");
    const listPrice = lineList === "wholesale" ? (p.wholesale > 0 ? p.wholesale : p.price) : p.price;
    let actualPrice = listPrice;
    let priceChangedBy;
    if (it.price !== undefined && it.price !== null && it.price !== "" && Number(it.price) !== listPrice) {
      if (!can(u, "sales.discount")) {
        done.push({ id: it.id, qty });
        await rollbackStock();
        return Response.json({ error: "Price edit requires sales.discount permission" }, { status: 403 });
      }
      actualPrice = Math.max(0, Number(it.price));
      if (actualPrice < (p.cost || 0) && !["owner", "manager"].includes(u.role)) {
        done.push({ id: it.id, qty });
        await rollbackStock();
        return Response.json({ error: "Below-cost price requires owner or manager" }, { status: 403 });
      }
      priceChangedBy = u._id;
    }
    done.push({ id: it.id, qty });
    subtotal += actualPrice * qty;
    lines.push({
      product: p._id,
      name: p.name,
      qty,
      listPrice,
      price: actualPrice,
      cost: p.cost || 0,
      priceList: lineList,
      ...(priceChangedBy ? { priceChangedBy } : {}),
    });
  }

  let discountAmt = discountType === "pct"
    ? Math.round(subtotal * (Math.max(0, Math.min(100, Number(discount || 0))) / 100))
    : Math.max(0, Number(discount || 0));
  if (discountAmt > subtotal) discountAmt = subtotal;
  if (discountAmt > 0 && !can(u, "sales.discount")) {
    await rollbackStock();
    return Response.json({ error: "Bill discount requires sales.discount permission" }, { status: 403 });
  }
  const total = Math.max(0, subtotal - discountAmt);

  let paidAmt = total;
  if (paid !== undefined && paid !== null && paid !== "") {
    paidAmt = Number(paid);
    if (Number.isNaN(paidAmt) || paidAmt < 0 || paidAmt > total) {
      await rollbackStock();
      return Response.json({ error: "Paid amount must be between 0 and total" }, { status: 400 });
    }
  }
  const dueAmt = Math.max(0, total - paidAmt);

  let dueDt = null;
  let remDt = null;
  if (dueAmt > 0) {
    const today = istTodayStr();
    const dStr = dueDate || addDaysIst(today, 7);
    const rStr = reminderDate || addDaysIst(dStr, -1);
    if (rStr > dStr) {
      await rollbackStock();
      return Response.json({ error: "Reminder date cannot be after due date" }, { status: 400 });
    }
    dueDt = istDateToUtc(dStr);
    remDt = istDateToUtc(rStr);
  }

  let cust = null;
  let createdNewCust = false;
  if (dueAmt > 0) {
    if (customerId) {
      cust = await Customer.findByIdAndUpdate(
        customerId,
        { $inc: { totalDue: dueAmt } },
        { new: true }
      );
    } else if (newCustomer?.name?.trim()) {
      const phone = (newCustomer.phone || "").trim();
      if (!phone) {
        await rollbackStock();
        return Response.json({ error: "Phone is required when balance is due" }, { status: 400 });
      }
      cust = await Customer.create({
        name: newCustomer.name.trim(),
        phone,
        totalDue: dueAmt,
      });
      createdNewCust = true;
    }
    if (!cust) {
      await rollbackStock();
      return Response.json({ error: "Select or add a customer for credit due" }, { status: 400 });
    }
  } else if (customerId) {
    cust = await Customer.findById(customerId).lean();
  } else if (newCustomer?.name?.trim()) {
    cust = await Customer.create({
      name: newCustomer.name.trim(),
      phone: (newCustomer.phone || "").trim(),
      totalDue: 0,
    });
    createdNewCust = true;
  }

  let ctr;
  try {
    ctr = await Counter.findOneAndUpdate({ _id: "sale" }, { $inc: { seq: 1 } }, { upsert: true, new: true });
    const billNumber = `JSS-${String(ctr.seq).padStart(6, "0")}`;
    const lists = new Set(lines.map((l) => l.priceList));
    const kind = lists.size > 1 ? "mixed" : (lines[0]?.priceList || (type === "wholesale" ? "wholesale" : "retail"));
    const sale = await Sale.create({
      billNumber,
      items: lines,
      subtotal,
      discount: discountAmt,
      total,
      paid: paidAmt,
      due: dueAmt,
      payments: paidAmt > 0 ? [{ method, amount: paidAmt, at: new Date() }] : [],
      dueDate: dueDt,
      reminderDate: remDt,
      requestId: requestId || undefined,
      customer: cust?._id,
      customerName: cust?.name,
      method,
      kind,
      by: u._id,
    });
    for (const l of lines) {
      await StockLog.create({ product: l.product, productId: l.product, qty: -l.qty, cost: l.cost, kind: "sale", by: u._id });
    }
    return Response.json(sale, { status: 201 });
  } catch (e) {
    if (ctr) await Counter.updateOne({ _id: "sale", seq: ctr.seq }, { $inc: { seq: -1 } }).catch(() => {});
    await rollbackStock();
    if (dueAmt > 0 && cust) {
      if (createdNewCust) await Customer.findByIdAndDelete(cust._id);
      else await Customer.updateOne({ _id: cust._id }, { $inc: { totalDue: -dueAmt } });
    }
    if (e.code === 11000 && requestId) {
      const existing = await Sale.findOne({ requestId }).lean();
      if (existing) return Response.json(existing, { status: 200 });
    }
    return Response.json({ error: e.message }, { status: 400 });
  }
}
