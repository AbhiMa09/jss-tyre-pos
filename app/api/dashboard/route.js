import db from "@/lib/db";
import { Customer, Product, Sale, StockLog } from "@/lib/models";
import { guard } from "@/lib/rbac";
import { masterIndex } from "@/lib/masters";

export async function GET() {
  const { u, err } = await guard("reports.read");
  if (err) return err;
  await db();

  const showProfit = u.role === "owner" || u.role === "manager";
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const since = startOfWeek < startOfMonth ? startOfWeek : startOfMonth;
  const [sales, openDueSales, dues, lowStock, products, stockLogs] = await Promise.all([
    // Older bills still contribute when a payment was received during this period.
    Sale.find({
      status: { $nin: ["void", "voided"] },
      $or: [{ createdAt: { $gte: since } }, { "payments.at": { $gte: since } }],
    }).select(`createdAt paid method payments total due kind items.product items.price items.qty items.priceList${showProfit ? " items.cost" : ""}`).lean(),
    Sale.find({ due: { $gt: 0 } }).select("customer customerName due dueDate reminderDate").lean(),
    Customer.aggregate([
      { $match: { totalDue: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: "$totalDue" }, count: { $sum: 1 } } },
    ]),
    Product.find({ $expr: { $lte: ["$stock", "$reorderLevel"] } })
      .sort({ stock: 1 })
      .limit(20)
      .select("name brand size stock reorderLevel master")
      .lean(),
    Product.find({}).select("master stock").lean(),
    StockLog.aggregate([
      { $match: { kind: "in" } },
      { $group: { _id: "$product", qty: { $sum: "$qty" } } },
    ]),
  ]);

  const sumPeriod = (since) => {
    let total = 0;
    let profit = 0;
    let cash = 0;
    let online = 0;
    let credit = 0;
    for (const s of sales) {
      if (new Date(s.createdAt) < since) continue;
      total += s.total || 0;
      credit += s.due || 0;
      if (showProfit) {
        const cost = (s.items || []).reduce((c, it) => c + (it.cost || 0) * (it.qty || 0), 0);
        profit += (s.total || 0) - cost;
      }
    }
    for (const s of sales) {
      const payments = Array.isArray(s.payments) && s.payments.length
        ? s.payments
        : (s.paid || 0) > 0 ? [{ amount: s.paid, method: s.method, at: s.createdAt }] : [];
      for (const p of payments) {
        if (new Date(p.at || s.createdAt) < since) continue;
        if (p.method === "cash") cash += p.amount || 0;
        else online += p.amount || 0;
      }
    }
    const collected = cash + online;
    return showProfit ? { total, collected, profit, cash, online, credit } : { total, collected, cash, online, credit };
  };

  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const endOfTodayIst = new Date(`${todayIst}T23:59:59+05:30`);
  const remByCust = new Map();
  for (const s of openDueSales) {
    const isDueOrRem = (s.reminderDate && new Date(s.reminderDate) <= endOfTodayIst) || (s.dueDate && new Date(s.dueDate) <= endOfTodayIst);
    if (!isDueOrRem || !s.customer) continue;
    const k = String(s.customer);
    const cur = remByCust.get(k) || { _id: k, name: s.customerName || "Customer", amount: 0 };
    cur.amount += s.due || 0;
    remByCust.set(k, cur);
  }
  const remList = [...remByCust.values()].sort((a, b) => b.amount - a.amount);
  const reminders = {
    count: remList.length,
    amount: remList.reduce((s, r) => s + r.amount, 0),
    top3: remList.slice(0, 3),
  };

  let credit = 0;
  let wholesale = 0;
  let retail = 0;
  const monthSales = sales.filter((s) => s.createdAt >= startOfMonth);
  for (const s of monthSales) {
    if (s.method !== "cash" && s.method !== "online") credit += s.total || 0;
    for (const it of s.items || []) {
      const lineAmt = (it.price || 0) * (it.qty || 0);
      const kl = it.priceList || (s.kind === "wholesale" ? "wholesale" : "retail");
      if (kl === "wholesale") wholesale += lineAmt;
      else retail += lineAmt;
    }
  }

  const productMasterMap = new Map();
  const masterStats = {};
  const ensureMaster = (m) => {
    const key = m || "Other";
    if (!masterStats[key]) masterStats[key] = { master: key, in: 0, sold: 0, left: 0 };
    return masterStats[key];
  };

  for (const p of products) {
    productMasterMap.set(String(p._id), p.master || "Other");
    ensureMaster(p.master).left += p.stock || 0;
  }
  for (const l of stockLogs) {
    const m = productMasterMap.get(String(l._id)) || "Other";
    ensureMaster(m).in += l.qty || 0;
  }
  for (const s of monthSales) {
    for (const it of s.items || []) {
      const m = productMasterMap.get(String(it.product)) || "Other";
      ensureMaster(m).sold += it.qty || 0;
    }
  }

  const monthTotals = sumPeriod(startOfMonth);
  return Response.json({
    showProfit,
    today: sumPeriod(startOfDay),
    week: sumPeriod(startOfWeek),
    month: monthTotals,
    methods: { cash: monthTotals.cash, online: monthTotals.online, credit },
    kinds: { wholesale, retail },
    dues: { total: dues[0]?.total || 0, count: dues[0]?.count || 0 },
    reminders,
    lowStock,
    masters: Object.values(masterStats).sort(
      (a, b) => masterIndex(a.master) - masterIndex(b.master) || a.master.localeCompare(b.master)
    ),
  });
}
