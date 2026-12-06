import db from "@/lib/db"; import { Product } from "@/lib/models"; import { guard } from "@/lib/rbac";
export async function GET(req) {
  const { u, err } = await guard("products.read"); if (err) return err;
  await db();
  const s = new URL(req.url).searchParams, q = s.get("q"), page = Math.max(1, +s.get("page") || 1), lim = 24, f = {};
  if (q) f.$and = q.trim().split(/\s+/).map(t => { const rx = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); return { $or: [{ name: rx }, { sku: rx }, { size: rx }, { brand: rx }, { master: rx }] }; });
  if (s.get("brand")) f.brand = s.get("brand");
  if (s.get("master")) f.master = s.get("master");
  if (s.get("low")) f.$expr = { $lte: ["$stock", "$reorderLevel"] };
  const [items, total] = await Promise.all([Product.find(f).sort({ master: 1, brand: 1, size: 1 }).skip((page - 1) * lim).limit(lim).lean(), Product.countDocuments(f)]);
  if (!["owner", "manager"].includes(u.role)) items.forEach(i => delete i.cost);
  return Response.json({ items, total, pages: Math.max(1, Math.ceil(total / lim)) });
}
export async function POST(req) {
  const { err } = await guard("products.write"); if (err) return err; await db();
  try { return Response.json(await Product.create(await req.json()), { status: 201 }); } catch (e) { return Response.json({ error: e.code === 11000 ? "SKU already exists" : e.message }, { status: 400 }); }
}
