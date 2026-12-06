"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { AlertTriangle, Wallet } from "lucide-react";

export default function DashboardPage() {
  const toast = useToast();
  const [d, setD] = useState(null);

  useEffect(() => {
    api("/api/dashboard")
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [toast]);

  if (!d) return <div className="card">Loading dashboard…</div>;

  const periods = [
    ["Today", d.today],
    ["This Week", d.week],
    ["This Month", d.month],
  ];

  return (
    <div className="max-w-5xl mx-auto grid gap-4">
      <div className="top">
        <h2>Dashboard</h2>
      </div>

      {/* Today / Week / Month */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {periods.map(([label, val]) => (
          <div key={label} className="card grid gap-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#52525B]">
              {label}
            </div>
            <div className="font-display font-extrabold text-3xl tabular">
              {inr(val.total)}
            </div>
            {d.showProfit && (
              <div className="text-xs font-semibold text-green-700 tabular">
                Profit {inr(val.profit)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Cash vs Online, Wholesale vs Retail, Dues */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="card grid gap-2">
          <div className="text-xs font-semibold uppercase text-[#52525B]">
            Payment Methods (Month)
          </div>
          <div className="flex justify-between text-sm">
            <span>Cash</span>
            <b className="tabular">{inr(d.methods.cash)}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span>Online</span>
            <b className="tabular">{inr(d.methods.online)}</b>
          </div>
          <div className="flex justify-between text-sm text-amber-800">
            <span>Credit</span>
            <b className="tabular">{inr(d.methods.credit)}</b>
          </div>
        </div>

        <div className="card grid gap-2">
          <div className="text-xs font-semibold uppercase text-[#52525B]">
            Channel Split (Month)
          </div>
          <div className="flex justify-between text-sm">
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#FFD60A] text-[#141416]">
              Wholesale
            </span>
            <b className="tabular">{inr(d.kinds.wholesale)}</b>
          </div>
          <div className="flex justify-between text-sm">
            <span>Retail</span>
            <b className="tabular">{inr(d.kinds.retail)}</b>
          </div>
        </div>

        <Link
          href="/dues"
          className="card flex items-center justify-between bg-amber-50/90 border-amber-200"
        >
          <div>
            <div className="text-xs font-semibold uppercase text-amber-900">
              Outstanding Dues
            </div>
            <div className="font-display font-extrabold text-2xl text-amber-900 tabular mt-1">
              {inr(d.dues.total)}
            </div>
            <div className="text-xs text-amber-800 mt-0.5">
              {d.dues.count} customers owe
            </div>
          </div>
          <Wallet className="w-7 h-7 text-amber-800" />
        </Link>
      </div>

      {/* Stock In / Sold / Left per Master */}
      <div className="card">
        <h3 className="font-display font-bold text-base m-0 mb-2">
          Stock per Master
        </h3>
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
          <AlertTriangle className="w-5 h-5 text-amber-700" />
          <h3 className="font-display font-bold text-base m-0">
            Low Stock ({d.lowStock.length})
          </h3>
        </div>
        {!d.lowStock.length && (
          <p className="text-sm text-[#52525B] m-0">All items are above reorder level.</p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {d.lowStock.map((p) => (
            <div
              key={p._id}
              className="flex items-center justify-between p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-sm"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{p.name}</div>
                <div className="text-xs text-[#52525B] truncate">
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
