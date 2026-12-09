"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccessDenied, api, inr, useMe, useToast } from "@/components/Shell";
import { ArrowDownToLine, CalendarDays, PackageCheck } from "lucide-react";

const PERIODS = [
  ["today", "Today"],
  ["week", "Week"],
  ["month", "Month"],
];

function dateText(value) {
  return value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";
}

export default function RestocksPage() {
  const me = useMe();
  const toast = useToast();
  const [period, setPeriod] = useState("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!me || (!me.perms?.["inventory.write"] && !me.perms?.["reports.read"])) return;
    const params = period === "custom" && (from || to)
      ? `from=${from}&to=${to}`
      : `period=${period}`;
    api(`/api/restocks?${params}`)
      .then(setData)
      .catch((error) => toast(error.message, 1));
  }, [me, period, from, to, toast]);

  if (me && !me.perms?.["inventory.write"] && !me.perms?.["reports.read"]) return <AccessDenied />;

  const chooseCustom = () => {
    setPeriod("custom");
    if (!from) setFrom(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
    if (!to) setTo(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  };

  return (
    <div className="w-full max-w-6xl mx-auto grid gap-4">
      <div className="top mb-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[var(--theme-primary-container)] flex items-center justify-center shrink-0">
            <ArrowDownToLine className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="m-0">Restocks</h2>
            <p className="m-0 text-sm text-[#FAFAFA]/70">Track every unit received and the cost of incoming stock.</p>
          </div>
        </div>
        <Link href="/inventory" className="btn g min-h-[48px]">Back to Stock</Link>
      </div>

      <div className="card grid gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <CalendarDays className="w-4 h-4 text-[var(--theme-accent)]" />
          <span>View period</span>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" className={`btn min-h-[48px] ${period === value ? "" : "g"}`} onClick={() => setPeriod(value)}>
              {label}
            </button>
          ))}
          <button type="button" className={`btn min-h-[48px] ${period === "custom" ? "" : "g"}`} onClick={chooseCustom}>Custom range</button>
        </div>
        {period === "custom" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
              From
              <input aria-label="Restock start date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
              To
              <input aria-label="Restock end date" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>
        )}
      </div>

      {!data ? (
        <div className="card min-h-[140px] flex items-center justify-center text-sm text-[#FAFAFA]/70">Loading restocks…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
            <div className="card min-h-[150px] flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">Stock Received</div>
                <PackageCheck className="w-5 h-5 text-green-300" />
              </div>
              <div className="font-display font-extrabold text-3xl tabular">{data.totalUnits.toLocaleString("en-IN")} <span className="text-base font-semibold text-[#FAFAFA]/70">units</span></div>
              <div className="text-sm text-[#FAFAFA]/70">Across {data.entryCount.toLocaleString("en-IN")} entries</div>
            </div>
            <div className="card min-h-[150px] flex flex-col justify-between gap-3 border-amber-400/35 bg-amber-500/10">
              <div className="text-xs font-semibold uppercase text-amber-200">Total Cost Spent</div>
              {data.showCost ? (
                <div className="font-display font-extrabold text-3xl text-amber-200 tabular">{inr(data.totalCost)}</div>
              ) : (
                <div className="font-display font-extrabold text-2xl text-amber-200">Hidden</div>
              )}
              <div className="text-sm text-amber-100/75">{data.showCost ? "Recorded purchase cost" : "Owner or manager access required"}</div>
            </div>
          </div>

          <section className="card grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="m-0 font-display font-bold text-lg">What came in</h3>
                <p className="m-0 text-xs text-[#FAFAFA]/65">Newest additions first · Asia/Kolkata time</p>
              </div>
              <span className="badge">{data.entryCount} entries</span>
            </div>

            {!data.entries.length ? (
              <div className="py-12 text-center text-sm text-[#FAFAFA]/65">No incoming stock in this period.</div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table>
                    <thead>
                      <tr><th>Date / Time</th><th>Item</th><th>Qty</th><th>Unit Cost</th><th>Line Cost</th><th>Added By</th></tr>
                    </thead>
                    <tbody>
                      {data.entries.map((entry) => (
                        <tr key={entry._id}>
                          <td className="text-xs text-[#FAFAFA]/70 whitespace-nowrap">{dateText(entry.createdAt)}</td>
                          <td><div className="font-semibold">{entry.productName}</div><div className="text-xs text-[#FAFAFA]/65">{entry.brand} · {entry.variant} · <span className="font-mono">{entry.sku}</span></div></td>
                          <td className="tabular font-bold text-green-300">+{entry.qty}</td>
                          <td className="tabular">{data.showCost ? inr(entry.unitCost) : "—"}</td>
                          <td className="tabular font-bold">{data.showCost ? inr(entry.lineCost) : "—"}</td>
                          <td className="text-sm">{entry.userName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="md:hidden grid gap-2">
                  {data.entries.map((entry) => (
                    <article key={entry._id} className="rounded-2xl bg-white/5 border border-white/10 p-3 grid gap-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0"><div className="font-semibold truncate">{entry.productName}</div><div className="text-xs text-[#FAFAFA]/65 truncate">{entry.brand} · {entry.variant}</div><div className="font-mono text-[11px] text-[#FAFAFA]/55">{entry.sku}</div></div>
                        <span className="badge text-green-300 shrink-0">+{entry.qty}</span>
                      </div>
                      <div className="text-xs text-[#FAFAFA]/65">{dateText(entry.createdAt)} · Added by {entry.userName}</div>
                      <div className="grid grid-cols-2 gap-2 text-sm"><div><span className="text-xs text-[#FAFAFA]/60">Unit cost</span><div className="tabular font-semibold">{data.showCost ? inr(entry.unitCost) : "—"}</div></div><div><span className="text-xs text-[#FAFAFA]/60">Line cost</span><div className="tabular font-bold">{data.showCost ? inr(entry.lineCost) : "—"}</div></div></div>
                      {entry.note && <div className="text-xs text-[#FAFAFA]/65 border-t border-white/10 pt-2">Note: {entry.note}</div>}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
