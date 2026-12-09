import db from "@/lib/db"; import { Product, StockLog } from "@/lib/models"; import { guard } from "@/lib/rbac";
export async function POST(req) {
  const { u, err } = await guard("inventory.write"); if (err) return err; await db();
  const { id, delta, cost, note = "" } = await req.json(), d = Math.trunc(+delta);
  if (!d) return Response.json({ error: "Enter a quantity" }, { status: 400 });
  const set = d > 0 && +cost > 0 ? { cost: +cost } : {};
  const p = await Product.findOneAndUpdate({ _id: id, stock: { $gte: -d } }, { $inc: { stock: d }, ...(set.cost ? { $set: set } : {}) }, { new: true });
  if (!p) return Response.json({ error: "Stock can't go below 0" }, { status: 409 });
  await StockLog.create({ product: p._id, qty: d, cost: set.cost, kind: d > 0 ? "restock" : "remove", note: String(note || "").trim(), by: u._id });
  return Response.json({ stock: p.stock });
}
