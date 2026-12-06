import db from "@/lib/db";
import { Customer, DuePayment, Product, Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function POST(req) {
  const { u, err } = await guard("sales.create");
  if (err) return err;
  const { items, method = "cash", type = "retail", paid, customerId, newCustomer } = await req.json();
  if (!Array.isArray(items) || items.length === 0) {
    return Response.json({ error: "Cart is empty" }, { status: 400 });
  }

  await db();
  const done = [];
  const lines = [];
  let total = 0;

  for (const it of items) {
    const qty = Number(it.qty || 0);
    if (qty <= 0) continue;
    const p = await Product.findOneAndUpdate(
      { _id: it.id, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true }
    );
    if (!p) {
      for (const d of done) await Product.updateOne({ _id: d.id }, { $inc: { stock: d.qty } });
      return Response.json({ error: "Insufficient stock for " + (it.name || it.id) }, { status: 409 });
    }
    const up = type === "wholesale" ? (p.wholesale > 0 ? p.wholesale : p.price) : p.price;
    done.push({ id: it.id, qty });
    total += up * qty;
    lines.push({ product: p._id, name: p.name, qty, price: up, cost: p.cost || 0 });
  }

  const paidAmt = method === "credit" ? Math.max(0, Math.min(total, Number(paid || 0))) : total;
  const dueAmt = Math.max(0, total - paidAmt);

  let cust = null;
  if (dueAmt > 0) {
    if (customerId) {
      cust = await Customer.findByIdAndUpdate(
        customerId,
        { $inc: { totalDue: dueAmt } },
        { new: true }
      );
    } else if (newCustomer?.name?.trim()) {
      cust = await Customer.create({
        name: newCustomer.name.trim(),
        phone: (newCustomer.phone || "").trim(),
        totalDue: dueAmt,
      });
    }
    if (!cust) {
      for (const d of done) await Product.updateOne({ _id: d.id }, { $inc: { stock: d.qty } });
      return Response.json({ error: "Select or add a customer for credit due" }, { status: 400 });
    }
    if (paidAmt > 0) {
      await DuePayment.create({
        customer: cust._id,
        amount: paidAmt,
        method: "cash",
        note: "Part payment at sale",
        by: u._id,
      });
    }
  }

  const sale = await Sale.create({
    items: lines,
    total,
    paid: paidAmt,
    due: dueAmt,
    customer: cust?._id,
    customerName: cust?.name,
    method,
    kind: type === "wholesale" ? "wholesale" : "retail",
    by: u._id,
  });

  return Response.json(sale, { status: 201 });
}
