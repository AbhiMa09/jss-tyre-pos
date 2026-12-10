import db from "@/lib/db"; import { Product } from "@/lib/models"; import { guard } from "@/lib/rbac"; import { masterIndex } from "@/lib/masters";
const sizeCollator = new Intl.Collator(undefined, { numeric: true });

export async function GET(req) {
  const { u, err } = await guard("products.read"); if (err) return err;
  await db();
  const s = new URL(req.url).searchParams;
  if (s.get("nextSku")) {
    const m = s.get("master") || "Tyre";
    const pfx = m === "Tubeless Kit" ? "TLK" : m.replace(/\s/g, "").slice(0, 3).toUpperCase();
    const existing = await Product.find({ sku: new RegExp(`^${pfx}\\d+$`, "i") }, { sku: 1 }).lean();
    let max = 0;
    for (const p of existing) {
      const n = parseInt(p.sku.slice(pfx.length), 10);
      if (n > max) max = n;
    }
    let next = max + 1;
    let sku = `${pfx}${String(next).padStart(3, "0")}`;
    while (await Product.exists({ sku })) {
      next++;
      sku = `${pfx}${String(next).padStart(3, "0")}`;
    }
    return Response.json({ sku });
  }
  const q = s.get("q"), page = Math.max(1, +s.get("page") || 1), lim = 24, f = {};
  if (q) f.$and = q.trim().split(/\s+/).map(t => {
    const rx = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const fields = [{ name: rx }, { size: rx }, { brand: rx }, { master: rx }];
    if (!/^\d{1,2}$/.test(t)) fields.push({ sku: rx });
    return { $or: fields };
  });
  if (s.get("brand")) f.brand = s.get("brand");
  if (s.get("master")) f.master = s.get("master");
  if (s.get("low")) f.$expr = { $lte: ["$stock", "$reorderLevel"] };
  const all = await Product.find(f).lean();
  all.sort((a, b) => masterIndex(a.master) - masterIndex(b.master) || (a.name || "").localeCompare(b.name || "") || sizeCollator.compare(a.size || "", b.size || ""));
  const total = all.length;
  const items = all.slice((page - 1) * lim, page * lim);
  if (!["owner", "manager"].includes(u.role)) items.forEach(i => delete i.cost);
  return Response.json({ items, total, pages: Math.max(1, Math.ceil(total / lim)) });
}
export async function POST(req) {
  const { err } = await guard("products.write"); if (err) return err; await db();
  try { return Response.json(await Product.create(await req.json()), { status: 201 }); } catch (e) { return Response.json({ error: e.code === 11000 ? "SKU already exists" : e.message }, { status: 400 }); }
}
