import db from "@/lib/db";
import { Customer, Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET(req) {
  const { err } = await guard("dues.read");
  if (err) return err;
  await db();
  const { searchParams } = new URL(req.url);
  const duesOnly = searchParams.get("duesOnly") === "1" || searchParams.get("hasDue") === "true";
  const q = (searchParams.get("q") || "").trim();
  const tag = (searchParams.get("tag") || "").trim();
  const recent = searchParams.get("recent") === "1";
  const filter = {};
  if (duesOnly) filter.totalDue = { $gt: 0 };
  if (["Retail", "Garage", "Fleet", "Mechanic"].includes(tag)) filter.tag = tag;
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { phone: { $regex: q, $options: "i" } },
    ];
  }
  const query = Customer.find(filter).sort(recent ? { updatedAt: -1 } : { totalDue: -1, updatedAt: -1 });
  if (searchParams.get("view") === "checkout") {
    return Response.json(await query.select("name phone totalDue preferredPriceList").lean());
  }
  const list = await query.lean();
  if (!list.length) return Response.json([]);
  const ids = list.map((c) => c._id);
  const [sales, dueDates] = await Promise.all([
    Sale.find({ customer: { $in: ids } }).select("customer total paid due status createdAt").lean(),
    Sale.aggregate([
      { $match: { customer: { $in: ids }, due: { $gt: 0 }, dueDate: { $ne: null } } },
      { $group: { _id: "$customer", earliestDueDate: { $min: "$dueDate" } } },
    ]),
  ]);
  const stats = new Map();
  for (const s of sales) {
    const key = String(s.customer);
    const cur = stats.get(key) || { totalSpend: 0, billCount: 0, lastPurchaseAt: null };
    if (s.status !== "void" && s.status !== "voided") {
      cur.totalSpend += s.total || 0;
      cur.billCount += 1;
      if (!cur.lastPurchaseAt || new Date(s.createdAt) > new Date(cur.lastPurchaseAt)) cur.lastPurchaseAt = s.createdAt;
    }
    stats.set(key, cur);
  }
  const dueMap = new Map(dueDates.map((a) => [String(a._id), a.earliestDueDate]));
  return Response.json(list.map((c) => ({
    ...c,
    totalDue: c.totalDue || 0,
    ...(stats.get(String(c._id)) || { totalSpend: 0, billCount: 0, lastPurchaseAt: null }),
    earliestDueDate: dueMap.get(String(c._id)) || null,
  })));
}

export async function POST(req) {
  const { err } = await guard("dues.write");
  if (err) return err;
  const { name, phone, address = "", tag = "Retail", notes = "", preferredPriceList = "retail" } = await req.json();
  if (!name?.trim()) return Response.json({ error: "Customer name required" }, { status: 400 });
  if (!["Retail", "Garage", "Fleet", "Mechanic"].includes(tag)) return Response.json({ error: "Invalid customer tag" }, { status: 400 });
  if (!["retail", "wholesale"].includes(preferredPriceList)) return Response.json({ error: "Invalid preferred price list" }, { status: 400 });
  await db();
  const c = await Customer.create({ name: name.trim(), phone: String(phone || "").trim(), address: String(address || "").trim(), tag, notes: notes.trim(), preferredPriceList, totalDue: 0 });
  return Response.json(c, { status: 201 });
}
