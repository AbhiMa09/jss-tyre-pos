import db from "@/lib/db"; import { Product } from "@/lib/models"; import { guard } from "@/lib/rbac";
export async function GET(_, { params }) {
  const { u, err } = await guard("products.read"); if (err) return err; await db();
  const p = await Product.findById(params.id).lean();
  if (!p) return Response.json({ error: "Not found" }, { status: 404 });
  if (!["owner", "manager"].includes(u.role)) delete p.cost;
  return Response.json(p);
}
export async function PATCH(req, { params }) {
  const { err } = await guard("products.write"); if (err) return err; await db();
  const b = await req.json(); delete b._id; delete b.stock;
  for (const k of ["name", "brand", "size", "sku"]) {
    if (k in b && typeof b[k] === "string") {
      b[k] = b[k].trim();
      if (!b[k]) return Response.json({ error: `${k} cannot be empty` }, { status: 400 });
    }
  }
  try { return Response.json(await Product.findByIdAndUpdate(params.id, b, { new: true })); } catch (e) { return Response.json({ error: e.code === 11000 ? "SKU already exists" : e.message }, { status: 400 }); }
}
export async function DELETE(_, { params }) {
  const { err } = await guard("products.write"); if (err) return err; await db(); await Product.findByIdAndDelete(params.id); return Response.json({ ok: 1 });
}
