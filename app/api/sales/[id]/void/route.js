import db from "@/lib/db";
import { Customer, Product, Sale, StockLog } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function POST(req, { params }) {
  const { u, err } = await guard("sales.create");
  if (err) return err;
  if (!["owner", "manager"].includes(u.role)) {
    return Response.json({ error: "Only owner or manager can void sales" }, { status: 403 });
  }
  const { reason = "" } = await req.json().catch(() => ({}));
  if (!reason.trim()) return Response.json({ error: "Void reason is required" }, { status: 400 });

  await db();
  const sale = await Sale.findById(params.id);
  if (!sale) return Response.json({ error: "Sale not found" }, { status: 404 });
  if (sale.status === "void" || sale.status === "voided") {
    return Response.json({ error: "Sale is already voided" }, { status: 409 });
  }

  for (const it of sale.items || []) {
    const restoreQty = Math.max(0, (it.qty || 0) - (it.returnedQty || 0));
    if (restoreQty > 0) {
      await Product.updateOne({ _id: it.product }, { $inc: { stock: restoreQty } });
      await StockLog.create({ product: it.product, productId: it.product, qty: restoreQty, cost: it.cost || 0, kind: "void", by: u._id });
    }
  }

  const dueReduced = sale.due || 0;
  if (sale.customer && dueReduced > 0) {
    await Customer.updateOne({ _id: sale.customer }, { $inc: { totalDue: -dueReduced } });
  }

  const refundAmount = sale.paid || 0;
  sale.status = "void";
  sale.voidedBy = u._id;
  sale.voidedAt = new Date();
  sale.voidReason = reason.trim();
  sale.due = 0;
  await sale.save();

  return Response.json({ ok: true, refundAmount, dueReduced, sale });
}
