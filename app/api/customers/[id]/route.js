import db from "@/lib/db";
import { Customer, DuePayment, Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET(_req, { params }) {
  const { err } = await guard("dues.read");
  if (err) return err;
  await db();
  const customer = await Customer.findById(params.id).lean();
  if (!customer) return Response.json({ error: "Customer not found" }, { status: 404 });
  const [sales, payments] = await Promise.all([
    Sale.find({ customer: params.id }).sort({ createdAt: -1 }).limit(50).lean(),
    DuePayment.find({ customer: params.id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  return Response.json({ customer, sales, payments });
}

export async function POST(req, { params }) {
  const { u, err } = await guard("dues.write");
  if (err) return err;
  const { amount, method = "cash", note = "" } = await req.json();
  const amt = Number(amount || 0);
  if (amt <= 0) return Response.json({ error: "Enter a valid amount" }, { status: 400 });

  await db();
  const cust = await Customer.findById(params.id);
  if (!cust) return Response.json({ error: "Customer not found" }, { status: 404 });
  if (amt > cust.totalDue) {
    return Response.json({ error: "Amount exceeds due" }, { status: 409 });
  }

  let remaining = amt;
  const unpaid = await Sale.find({ customer: params.id, due: { $gt: 0 } }).sort({ createdAt: 1 });
  for (const s of unpaid) {
    if (remaining <= 0) break;
    const apply = Math.min(s.due, remaining);
    s.due = Math.max(0, s.due - apply);
    s.paid = (s.paid || 0) + apply;
    s.payments = s.payments || [];
    s.payments.push({ method, amount: apply, at: new Date() });
    await s.save();
    remaining -= apply;
  }

  const openSales = await Sale.find({ customer: params.id, due: { $gt: 0 } }, { due: 1 }).lean();
  cust.totalDue = openSales.reduce((sum, s) => sum + (s.due || 0), 0);
  await cust.save();

  const payment = await DuePayment.create({
    customer: cust._id,
    amount: amt,
    method,
    note: note.trim(),
    by: u._id,
  });
  return Response.json({ customer: cust, payment }, { status: 201 });
}

export async function PATCH(req, { params }) {
  const { err } = await guard("dues.write");
  if (err) return err;
  const { saleId, dueDate, reminderDate } = await req.json();
  if (!saleId) return Response.json({ error: "saleId required" }, { status: 400 });
  if (dueDate && reminderDate && reminderDate > dueDate) {
    return Response.json({ error: "Reminder date cannot be after due date" }, { status: 400 });
  }

  await db();
  const upd = {};
  if (dueDate) upd.dueDate = new Date(`${dueDate}T00:00:00+05:30`);
  if (reminderDate) upd.reminderDate = new Date(`${reminderDate}T00:00:00+05:30`);
  const sale = await Sale.findOneAndUpdate(
    { _id: saleId, customer: params.id, due: { $gt: 0 } },
    upd,
    { new: true }
  );
  if (!sale) return Response.json({ error: "Unpaid sale not found" }, { status: 404 });
  return Response.json(sale);
}
