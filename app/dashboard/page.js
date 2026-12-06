"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { AlertTriangle, Boxes, ShoppingBag, Wallet } from "lucide-react";

export default function DashboardPage() {
  const toast = useToast();
  const [d, setD] = useState(null);
  const [period, setPeriod] = useState("today");

  useEffect(() => {
    api("/api/dashboard")
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [toast]);

  if (!d) return <div className="card">Loading dashboard…</div>;

  const activeMetric = d[period] || d.today;

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-4">
      {/* Period Switch: Today / Week / Month */}
      <div
        role="tablist"
        aria-label="Dashboard period"
        className="grid grid-cols-3 p-1 rounded-full glass w-full"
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
      <div className="grid grid-cols-2 gap-3">
        <Link href="/" className="btn">
          <ShoppingBag className="w-5 h-5" />
          <span>New sale</span>
        </Link>
        <Link href="/inventory" className="btn g">
          <Boxes className="w-5 h-5" />
          <span>Restock</span>
        </Link>
      </div>

      {/* Key Financial Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="card flex flex-col gap-1.5">
          <div className="text-xs font-semibold text-[#FAFAFA]/80">Sales</div>
          <div className="font-display font-bold text-2xl sm:text-3xl tabular text-[#FAFAFA]">
            {inr(activeMetric.total)}
          </div>
        </div>

        {d.showProfit && (
          <div className="card flex flex-col gap-1.5">
            <div className="text-xs font-semibold text-[#FAFAFA]/80">Profit</div>
            <div className="font-display font-bold text-2xl sm:text-3xl tabular text-green-400">
              {inr(activeMetric.profit)}
            </div>
          </div>
        )}
      </div>

      {/* Cash vs Online, Wholesale vs Retail, Dues */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card flex flex-col gap-2">
          <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">
            Payment Methods (Month)
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#FAFAFA]/80">Cash</span>
            <b className="tabular">{inr(d.methods.cash)}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#FAFAFA]/80">Online</span>
            <b className="tabular">{inr(d.methods.online)}</b>
          </div>
          <div className="flex justify-between text-sm text-amber-300">
            <span>Credit</span>
            <b className="tabular">{inr(d.methods.credit)}</b>
          </div>
        </div>

        <div className="card flex flex-col gap-2">
          <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">
            Channel Split (Month)
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
              Wholesale
            </span>
            <b className="tabular">{inr(d.kinds.wholesale)}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#FAFAFA]/80">Retail</span>
            <b className="tabular">{inr(d.kinds.retail)}</b>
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
              {d.dues.count} customers owe
            </div>
          </div>
          <Wallet className="w-7 h-7 text-amber-300" />
        </Link>
      </div>

      {/* Stock per Master */}
      <div className="card">
        <h3 className="font-display font-bold text-base m-0 mb-2">Stock per Master</h3>
        <div className="tw">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
              <span className="badge low tabular">{p.stock} left</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
