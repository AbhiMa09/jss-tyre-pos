import db from "@/lib/db";
import { Customer, Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET(req) {
  const { err } = await guard("dues.read");
  if (err) return err;
  await db();
  const { searchParams } = new URL(req.url);
  const duesOnly = searchParams.get("duesOnly") === "1";
  const q = (searchParams.get("q") || "").trim();
  const filter = {};
  if (duesOnly) filter.totalDue = { $gt: 0 };
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }
  const list = await Customer.find(filter).sort({ totalDue: -1, updatedAt: -1 }).lean();
  if (duesOnly && list.length) {
    const ids = list.map((c) => c._id);
    const agg = await Sale.aggregate([
      { $match: { customer: { $in: ids }, due: { $gt: 0 }, dueDate: { $ne: null } } },
      { $group: { _id: "$customer", earliestDueDate: { $min: "$dueDate" } } },
    ]);
    const map = new Map(agg.map((a) => [String(a._id), a.earliestDueDate]));
    for (const c of list) c.earliestDueDate = map.get(String(c._id)) || null;
  }
  return Response.json(list);
}

export async function POST(req) {
  const { err } = await guard("dues.write");
  if (err) return err;
  const { name, phone } = await req.json();
  if (!name?.trim()) return Response.json({ error: "Customer name required" }, { status: 400 });
  await db();
  const c = await Customer.create({ name: name.trim(), phone: (phone || "").trim(), totalDue: 0 });
  return Response.json(c, { status: 201 });
}
