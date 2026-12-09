import db from "@/lib/db";
import { Customer, DuePayment, Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function POST(req, { params }) {
  const { u, err } = await guard("dues.write");
  if (err) return err;
  const { amount, method = "cash", note = "" } = await req.json();
  const amt = Number(amount || 0);
  if (amt <= 0) return Response.json({ error: "Enter a valid amount" }, { status: 400 });

  await db();
  const cust = await Customer.findById(params.id);
  if (!cust) return Response.json({ error: "Customer not found" }, { status: 404 });
  if (amt > cust.totalDue) return Response.json({ error: "Amount exceeds due" }, { status: 409 });

  let remaining = amt;
  const allocations = [];
  const unpaid = await Sale.find({ customer: params.id, due: { $gt: 0 }, status: { $nin: ["void", "voided"] } }).sort({ createdAt: 1 });
  for (const s of unpaid) {
    if (remaining <= 0) break;
    const apply = Math.min(s.due, remaining);
    s.due = Math.max(0, s.due - apply);
    s.paid = (s.paid || 0) + apply;
    s.payments = s.payments || [];
    s.payments.push({ method, amount: apply, at: new Date() });
    await s.save();
    allocations.push({ sale: s._id, amount: apply });
    remaining -= apply;
  }

  const openSales = await Sale.find({ customer: params.id, due: { $gt: 0 }, status: { $nin: ["void", "voided"] } }, { due: 1 }).lean();
  cust.totalDue = openSales.reduce((sum, s) => sum + (s.due || 0), 0);
  await cust.save();

  const payment = await DuePayment.create({
    customer: cust._id,
    amount: amt,
    method,
    note: note.trim(),
    allocations,
    by: u._id,
  });
  return Response.json({ customer: cust, payment }, { status: 201 });
}
