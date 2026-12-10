"use client";
import { useEffect, useState } from "react";
import SaleCustomerDialog from "@/components/SaleCustomerDialog";
import Link from "next/link";
import { AccessDenied, api, inr, useMe, useToast } from "@/components/Shell";
import { AlertTriangle, Boxes, ShoppingBag, Wallet } from "lucide-react";

export default function DashboardPage() {
  const [choosingCustomer, setChoosingCustomer] = useState(false);
  const toast = useToast();
  const me = useMe();
  const [d, setD] = useState(null);
  const [period, setPeriod] = useState("today");

  useEffect(() => {
    api("/api/dashboard")
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [toast]);

  if (me && (me.role === "cashier" || !me.perms?.["reports.read"])) return <AccessDenied />;

  if (!d) return <div className="card">Loading dashboard…</div>;

  const activeMetric = d[period] || d.today;

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="top mb-0">
        <h2>Dashboard</h2>
      </div>
      {/* Period Switch: Today / Week / Month */}
      <div
        role="tablist"
        aria-label="Dashboard period"
        className="grid grid-cols-3 p-1 rounded-full glass w-full max-w-md"
      >
        {[
          ["today", "Today"],
          ["week", "Week"],
          ["month", "Month"],
        ].map(([key, label]) => {
          const active = period === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPeriod(key)}
              className={`min-h-[48px] rounded-full font-semibold text-sm transition ${
                active
                  ? "bg-white text-[#141416] shadow-sm"
                  : "text-[#FAFAFA]/85"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3">
        {choosingCustomer && <SaleCustomerDialog onClose={() => setChoosingCustomer(false)} />}
        <button type="button" className="btn" onClick={() => setChoosingCustomer(true)}>
          <ShoppingBag className="w-5 h-5" />
          <span>New sale</span>
        </button>
        <Link href="/inventory" className="btn g">
          <Boxes className="w-5 h-5" />
          <span>Restock</span>
        </Link>
      </div>

      {/* Dashboard Cards: 1 col mobile, 2 tablet, 4 desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card flex flex-col gap-1.5">
          <div className="text-xs font-semibold text-[#FAFAFA]/80">Sales ({period})</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tabular text-[#FAFAFA]">
            {inr(activeMetric.total)}
          </div>
        </div>

          <div className="card flex flex-col gap-1.5">
            <div className="text-xs font-semibold text-[#FAFAFA]/80">Collected ({period})</div>
            <div className="font-display font-bold text-2xl sm:text-3xl tabular">
              {inr(activeMetric.collected ?? (activeMetric.cash + activeMetric.online))}
            </div>
          </div>
        {d.showProfit && (
          <div className="card flex flex-col gap-1.5">
            <div className="text-xs font-semibold text-[#FAFAFA]/80">Profit ({period})</div>
            <div className="font-display font-bold text-2xl sm:text-3xl tabular text-green-400">
              {inr(activeMetric.profit)}
            </div>
          </div>
        )}

        <div className="card flex flex-col gap-1.5">
          <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">
            Payment Methods ({period})
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#FAFAFA]/80">Cash</span>
            <b className="tabular">{inr(activeMetric.cash)}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#FAFAFA]/80">Online</span>
            <b className="tabular">{inr(activeMetric.online)}</b>
          </div>
          <div className="flex justify-between text-sm text-amber-300">
            <span>Credit given</span>
            <b className="tabular">{inr(activeMetric.credit)}</b>
          </div>
        </div>

        <Link
          href="/dues"
          className="card flex items-center justify-between border-amber-400/40 bg-amber-500/15"
        >
          <div>
            <div className="text-xs font-semibold uppercase text-amber-200">
              Outstanding Dues
            </div>
            <div className="font-display font-extrabold text-2xl text-amber-200 tabular mt-1">
              {inr(d.dues.total)}
            </div>
            <div className="text-xs text-amber-100/80 mt-0.5">
              {d.dues.count} {d.dues.count === 1 ? "customer owes" : "customers owe"}
            </div>
          </div>
          <Wallet className="w-7 h-7 text-amber-300 shrink-0" />
        </Link>

        {d.reminders && (
          <div className="card flex flex-col gap-2 border-amber-400/40 bg-amber-500/10">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase text-amber-200">
                Reminders today and overdue
              </div>
              <span className="badge low">{d.reminders.count}</span>
            </div>
            <div className="font-display font-extrabold text-2xl text-amber-200 tabular">
              {inr(d.reminders.amount)}
            </div>
            {d.reminders.top3?.length > 0 ? (
              <div className="grid gap-1 text-xs">
                {d.reminders.top3.map((r) => (
                  <Link
                    key={r._id}
                    href={`/dues/${r._id}`}
                    className="min-h-[44px] flex items-center justify-between py-1 border-t border-white/10 hover:text-amber-200"
                  >
                    <span className="truncate">{r.name}</span>
                    <b className="tabular text-amber-200">{inr(r.amount)}</b>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-xs text-[#FAFAFA]/70">No reminders due today</div>
            )}
          </div>
        )}
      </div>

      {/* Stock per Master: card list on mobile, real table from md up */}
      <div className="card">
        <h3 className="font-display font-bold text-base m-0 mb-3">Stock per Master</h3>
        <div className="grid grid-cols-1 gap-2 md:hidden">
          {d.masters.map((m) => (
            <div
              key={m.master}
              className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-sm"
            >
              <span className="font-semibold">{m.master}</span>
              <span className="tabular text-xs text-[#FAFAFA]/80">
                In {m.in} · Sold {m.sold} · <b className="text-[#FAFAFA]">Left {m.left}</b>
              </span>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Master</th>
                <th>In</th>
                <th>Sold (Month)</th>
                <th>Left</th>
              </tr>
            </thead>
            <tbody>
              {d.masters.map((m) => (
                <tr key={m.master}>
                  <td className="font-semibold">{m.master}</td>
                  <td className="tabular">{m.in}</td>
                  <td className="tabular">{m.sold}</td>
                  <td className="tabular font-bold">{m.left}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Low Stock (Amber warnings) */}
      <div className="card">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-amber-300" />
          <h3 className="font-display font-bold text-base m-0">
            Low Stock ({d.lowStock.length})
          </h3>
        </div>
        {!d.lowStock.length && (
          <p className="text-sm text-[#FAFAFA]/70 m-0">All items are above reorder level.</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {d.lowStock.map((p) => (
            <div
              key={p._id}
              className="flex items-center justify-between p-3 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-sm"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{p.name}</div>
                <div className="text-xs text-[#FAFAFA]/70 truncate">
                  {p.brand} · {p.size}
                </div>
              </div>
              <span className="badge low tabular shrink-0">{p.stock} left</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
