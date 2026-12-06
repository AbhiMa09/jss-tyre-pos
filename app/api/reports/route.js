import db from "@/lib/db";
import { Sale } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET(req) {
  const { u, err } = await guard("reports.read");
  if (err) return err;
  await db();

  const sp = new URL(req.url).searchParams;
  const to = sp.get("to") ? new Date(sp.get("to") + "T23:59:59.999Z") : new Date();
  const from = sp.get("from")
    ? new Date(sp.get("from") + "T00:00:00.000Z")
    : new Date(to.getTime() - 30 * 86400000);

  const showProfit = ["owner", "manager"].includes(u.role);
  const sales = await Sale.find({ createdAt: { $gte: from, $lte: to } })
    .sort({ createdAt: -1 })
    .limit(200)
    .lean();

  let total = 0;
  let profit = 0;
  let cash = 0;
  let online = 0;
  let credit = 0;
  let wholesale = 0;
  let retail = 0;

  for (const s of sales) {
    total += s.total || 0;
    if (showProfit) {
      const cost = (s.items || []).reduce((c, it) => c + (it.cost || 0) * (it.qty || 0), 0);
      profit += (s.total || 0) - cost;
    } else {
      (s.items || []).forEach((it) => delete it.cost);
    }
    if (s.method === "cash") cash += s.total || 0;
    else if (s.method === "online") online += s.total || 0;
    else credit += s.total || 0;
    if (s.kind === "wholesale") wholesale += s.total || 0;
    else retail += s.total || 0;
  }

  return Response.json({
    showProfit,
    count: sales.length,
    total,
    ...(showProfit ? { profit } : {}),
    methods: { cash, online, credit },
    kinds: { wholesale, retail },
    sales: sales.slice(0, 50),
  });
}
