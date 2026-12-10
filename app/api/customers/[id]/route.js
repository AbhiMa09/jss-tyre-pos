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
    Sale.find({ customer: params.id }).sort({ createdAt: 1 }).select("billNumber total paid due status createdAt dueDate reminderDate items").lean(),
    DuePayment.find({ customer: params.id }).sort({ createdAt: 1 }).lean(),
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

export async function PATCH(req, { params }) {
  const { err } = await guard("dues.write");
  if (err) return err;
  const body = await req.json();
  const { saleId, dueDate, reminderDate } = body;
  const profileFields = ["name", "phone", "address", "tag", "notes", "preferredPriceList"];
  if (!saleId && profileFields.some((key) => Object.prototype.hasOwnProperty.call(body, key))) {
    const upd = {};
    if (body.name !== undefined) {
      if (!String(body.name).trim()) return Response.json({ error: "Customer name required" }, { status: 400 });
      upd.name = String(body.name).trim();
    }
    if (body.phone !== undefined) upd.phone = String(body.phone || "").trim();
    if (body.address !== undefined) upd.address = String(body.address || "").trim();
    if (body.notes !== undefined) upd.notes = String(body.notes || "").trim();
    if (body.tag !== undefined) {
      if (!["Retail", "Garage", "Fleet", "Mechanic"].includes(body.tag)) return Response.json({ error: "Invalid customer tag" }, { status: 400 });
      upd.tag = body.tag;
    }
    if (body.preferredPriceList !== undefined) {
      if (!["retail", "wholesale"].includes(body.preferredPriceList)) return Response.json({ error: "Invalid preferred price list" }, { status: 400 });
      upd.preferredPriceList = body.preferredPriceList;
    }
    await db();
    const customer = await Customer.findByIdAndUpdate(params.id, upd, { new: true, runValidators: true }).lean();
    if (!customer) return Response.json({ error: "Customer not found" }, { status: 404 });
    return Response.json(customer);
  }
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
