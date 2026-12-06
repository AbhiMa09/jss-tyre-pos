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
  const cust = await Customer.findOneAndUpdate(
    { _id: params.id, totalDue: { $gte: amt } },
    { $inc: { totalDue: -amt } },
    { new: true }
  );
  if (!cust) {
    return Response.json({ error: "Amount exceeds due or customer not found" }, { status: 409 });
  }
  const payment = await DuePayment.create({
    customer: cust._id,
    amount: amt,
    method,
    note: note.trim(),
    by: u._id,
  });
  return Response.json({ customer: cust, payment }, { status: 201 });
}
