import db from "@/lib/db";
import { Product, StockLog, User } from "@/lib/models";
import { guard } from "@/lib/rbac";

const TZ = "Asia/Kolkata";

function istDate(value) {
  return new Date(`${value}T00:00:00+05:30`);
}

function addDays(value, days) {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function todayIst() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}

function dateRange(searchParams) {
  const today = todayIst();
  const period = searchParams.get("period") || "month";
  const requestedFrom = searchParams.get("from");
  const requestedTo = searchParams.get("to");

  if (requestedFrom || requestedTo) {
    const from = requestedFrom || requestedTo;
    const to = requestedTo || requestedFrom;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return null;
    return { from: istDate(from), to: new Date(`${to}T23:59:59.999+05:30`), period: "custom" };
  }

  if (period === "today") return { from: istDate(today), to: new Date(`${today}T23:59:59.999+05:30`), period };
  if (period === "week") {
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    const monday = addDays(today, day === 0 ? -6 : 1 - day);
    return { from: istDate(monday), to: new Date(`${today}T23:59:59.999+05:30`), period };
  }
  if (period === "month") {
    const first = `${today.slice(0, 8)}01`;
    return { from: istDate(first), to: new Date(`${today}T23:59:59.999+05:30`), period };
  }
  return null;
}

export async function GET(req) {
  const inventoryGuard = await guard("inventory.write");
  let u = inventoryGuard.u;
  if (!u) {
    const reportsGuard = await guard("reports.read");
    if (reportsGuard.err) return reportsGuard.err;
    u = reportsGuard.u;
  }

  const range = dateRange(new URL(req.url).searchParams);
  if (!range) return Response.json({ error: "Invalid date range" }, { status: 400 });

  await db();
  const logs = await StockLog.find({
    createdAt: { $gte: range.from, $lte: range.to },
    $or: [
      { kind: { $in: ["restock", "in"] } },
      { type: { $in: ["restock", "in"] } },
    ],
  }).sort({ createdAt: -1 }).lean();

  const productIds = [...new Set(logs.map((log) => String(log.product || log.productId)).filter(Boolean))];
  const userIds = [...new Set(logs.map((log) => String(log.by)).filter(Boolean))];
  const [products, users] = await Promise.all([
    Product.find({ _id: { $in: productIds } }).select("name brand size sku cost").lean(),
    User.find({ _id: { $in: userIds } }).select("name").lean(),
  ]);
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  const userMap = new Map(users.map((user) => [String(user._id), user]));
  const showCost = ["owner", "manager"].includes(u.role) || u.role === "owner";

  const entries = logs.map((log) => {
    const product = productMap.get(String(log.product || log.productId)) || {};
    const qty = Math.max(0, Number(log.qty || 0));
    const unitCost = Number(log.cost ?? product.cost ?? 0) || 0;
    return {
      _id: log._id,
      createdAt: log.createdAt,
      productName: product.name || "Unknown product",
      brand: product.brand || "General",
      variant: product.size || product.name || "—",
      sku: product.sku || "—",
      qty,
      unitCost: showCost ? unitCost : null,
      lineCost: showCost ? qty * unitCost : null,
      note: log.note || "",
      userName: userMap.get(String(log.by))?.name || "System",
    };
  });

  return Response.json({
    period: range.period,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    showCost,
    totalUnits: entries.reduce((sum, entry) => sum + entry.qty, 0),
    totalCost: showCost ? entries.reduce((sum, entry) => sum + entry.lineCost, 0) : null,
    entryCount: entries.length,
    entries,
  });
}
