import db from "@/lib/db";
import { Customer, Product, Sale, StockLog } from "@/lib/models";
import { can, guard } from "@/lib/rbac";
import { masterIndex } from "@/lib/masters";

export async function GET() {
  const { u, err } = await guard("reports.read");
  if (err) return err;
  await db();

  const showProfit = u.role === "owner" || u.role === "manager" || can(u, "reports.read");
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [sales, customers, lowStock, products, stockLogs] = await Promise.all([
    Sale.find({ createdAt: { $gte: startOfMonth } }).lean(),
    Customer.find({ totalDue: { $gt: 0 } }).lean(),
    Product.find({ $expr: { $lte: ["$stock", "$reorderLevel"] } })
      .sort({ stock: 1 })
      .limit(20)
      .select("name brand size stock reorderLevel master")
      .lean(),
    Product.find({}).select("master stock").lean(),
    StockLog.find({ kind: "in" }).select("product qty").lean(),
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
      if (s.method === "cash") cash += s.total || 0;
      else if (s.method === "online") online += s.total || 0;
      else credit += s.total || 0;
      if (showProfit) {
        const cost = (s.items || []).reduce((c, it) => c + (it.cost || 0) * (it.qty || 0), 0);
        profit += (s.total || 0) - cost;
      }
    }
    return showProfit ? { total, profit, cash, online, credit } : { total, cash, online, credit };
  };

  let cash = 0;
  let online = 0;
  let credit = 0;
  let wholesale = 0;
  let retail = 0;
  for (const s of sales) {
    if (s.method === "cash") cash += s.total || 0;
    else if (s.method === "online") online += s.total || 0;
    else credit += s.total || 0;
    if (s.kind === "wholesale") wholesale += s.total || 0;
    else retail += s.total || 0;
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
    const m = productMasterMap.get(String(l.product)) || "Other";
    ensureMaster(m).in += l.qty || 0;
  }
  for (const s of sales) {
    for (const it of s.items || []) {
      const m = productMasterMap.get(String(it.product)) || "Other";
      ensureMaster(m).sold += it.qty || 0;
    }
  }

  const totalDues = customers.reduce((sum, c) => sum + (c.totalDue || 0), 0);

  return Response.json({
    showProfit,
    today: sumPeriod(startOfDay),
    week: sumPeriod(startOfWeek),
    month: sumPeriod(startOfMonth),
    methods: { cash, online, credit },
    kinds: { wholesale, retail },
    dues: { total: totalDues, count: customers.length },
    lowStock,
    masters: Object.values(masterStats).sort(
      (a, b) => masterIndex(a.master) - masterIndex(b.master) || a.master.localeCompare(b.master)
    ),
  });
}
