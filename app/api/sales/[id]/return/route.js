import db from "@/lib/db";
import { Customer, Product, Sale, StockLog } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function POST(req, { params }) {
  const { u, err } = await guard("sales.create");
  if (err) return err;
  if (!["owner", "manager"].includes(u.role)) {
    return Response.json({ error: "Only owner or manager can process returns" }, { status: 403 });
  }
  const { items = [], method = "cash" } = await req.json();
  if (!Array.isArray(items) || !items.length) {
    return Response.json({ error: "Select items to return" }, { status: 400 });
  }

  await db();
  const sale = await Sale.findById(params.id);
  if (!sale) return Response.json({ error: "Sale not found" }, { status: 404 });
  if (sale.status === "void" || sale.status === "voided") return Response.json({ error: "Cannot return a voided sale" }, { status: 409 });

  const subtotal = sale.subtotal || (sale.items || []).reduce((s, it) => s + (it.price || 0) * (it.qty || 0), 0);
  const discRatio = subtotal > 0 ? (sale.discount || 0) / subtotal : 0;

  let refund = 0;
  for (const r of items) {
    const qty = Number(r.qty || 0);
    if (qty <= 0) continue;
    const line = (sale.items || []).find((it) => String(it.product) === String(r.productId || r.id));
    if (!line) return Response.json({ error: "Item not found on sale" }, { status: 400 });
    const avail = (line.qty || 0) - (line.returnedQty || 0);
    if (qty > avail) {
      return Response.json({ error: `Return qty (${qty}) exceeds available (${avail})` }, { status: 400 });
    }
    line.returnedQty = (line.returnedQty || 0) + qty;
    const lineGross = (line.price || 0) * qty;
    refund += Math.round(lineGross * (1 - discRatio));

    if (r.condition === "restock") {
      await Product.updateOne({ _id: line.product }, { $inc: { stock: qty } });
      await StockLog.create({ product: line.product, productId: line.product, qty, cost: line.cost || 0, kind: "return", by: u._id });
    } else {
      await StockLog.create({ product: line.product, productId: line.product, qty: 0, cost: line.cost || 0, kind: "return-damaged", by: u._id });
    }
  }

  const dueReduced = Math.min(sale.due || 0, refund);
  const cashRefund = Math.max(0, refund - dueReduced);
  sale.due = Math.max(0, (sale.due || 0) - dueReduced);
  if (sale.customer && dueReduced > 0) {
    await Customer.updateOne({ _id: sale.customer }, { $inc: { totalDue: -dueReduced } });
  }
  await sale.save();

  return Response.json({ ok: true, refund, dueReduced, cashRefund, method, sale });
}
