"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AccessDenied, api, inr, useMe, useToast } from "@/components/Shell";

export default function ReportsPage() {
  const me = useMe();
  const canVoidReturn = me && ["owner", "manager"].includes(me.role);
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [d, setD] = useState(null);
  const [retSale, setRetSale] = useState(null);
  const [retLines, setRetLines] = useState({});
  const [actionId, setActionId] = useState("");

  const voidSale = async (s) => {
    if (!window.confirm(`Void ${s.billNumber || "this sale"}? Stock will be restored and any customer due will be reduced.`)) return;
    const reason = window.prompt("Void reason (optional):", "")?.trim() || "Voided from reports";
    setActionId(`void:${s._id}`);
    try {
      const result = await api(`/api/sales/${s._id}/void`, { reason });
      const impact = [
        result.refundAmount ? `refund ${inr(result.refundAmount)}` : "no refund",
        result.dueReduced ? `due reduced ${inr(result.dueReduced)}` : "no due change",
      ].join(" · ");
      toast(`Sale voided · ${impact}`);
      load();
    } catch (err) {
      toast(err.message, 1);
    } finally {
      setActionId("");
    }
  };

  const openReturn = (s) => {
    const init = {};
    for (const it of s.items || []) {
      init[String(it.product)] = { qty: 0, condition: "restock" };
    }
    setRetLines(init);
    setRetSale(s);
  };

  const submitReturn = async (e) => {
    e.preventDefault();
    const items = Object.entries(retLines)
      .filter(([, v]) => Number(v.qty) > 0)
      .map(([productId, v]) => ({ productId, qty: Number(v.qty), condition: v.condition }));
    if (!items.length) return toast("Enter return quantity", 1);
    setActionId(`return:${retSale._id}`);
    try {
      const result = await api(`/api/sales/${retSale._id}/return`, { items, method: "cash" });
      toast(`Return processed · refund ${inr(result.refund)}${result.dueReduced ? ` · due reduced ${inr(result.dueReduced)}` : ""}`);
      setRetSale(null);
      load();
    } catch (err) {
      toast(err.message, 1);
    } finally {
      setActionId("");
    }
  };

  const load = useCallback(() => {
    api(`/api/reports?from=${from}&to=${to}`)
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [from, to, toast]);

  useEffect(() => {
    load();
  }, [load]);

  if (me && !me.perms?.["reports.read"]) return <AccessDenied />;

  return (
    <div className="max-w-5xl mx-auto grid gap-4">
      <div className="top">
        <h2>Reports</h2>
        <Link href="/restocks" className="btn g min-h-[48px]">Restocks</Link>
        <div className="flex items-center gap-2 flex-wrap">
          <input aria-label="Report start date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-xs text-[#FAFAFA]/70">to</span>
          <input aria-label="Report end date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {!d ? (
        <div className="card">Loading reports…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="card">
              <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">Sales</div>
              <div className="font-display font-extrabold text-2xl tabular">{d.count}</div>
            </div>
            <div className="card">
              <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">Revenue</div>
              <div className="font-display font-extrabold text-2xl tabular">{inr(d.total)}</div>
            </div>
            {d.showProfit && (
              <div className="card">
                <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">Profit</div>
                <div className="font-display font-extrabold text-2xl text-green-400 tabular">
                  {inr(d.profit)}
                </div>
              </div>
            )}
            <div className="card">
              <div className="text-xs font-semibold uppercase text-[#FAFAFA]/70">Wholesale</div>
              <div className="font-display font-extrabold text-2xl tabular">
                {inr(d.kinds.wholesale)}
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="font-display font-bold text-base m-0 mb-2">Recent Sales</h3>
            <div className="hidden md:block tw">
              <table>
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Date</th>
                    <th>Channel</th>
                    <th>Method</th>
                    <th>Items</th>
                    <th>Total</th>
                    {canVoidReturn && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {d.sales.map((s) => {
                    const isVoid = s.status === "void" || s.status === "voided";
                    return (
                    <tr key={s._id}>
                      <td className="font-mono text-xs">
                        {s.billNumber || "—"}
                        {isVoid && <span className="ml-1.5 badge low">Voided</span>}
                      </td>
                      <td className="text-xs text-[#FAFAFA]/70">
                        {new Date(s.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="capitalize text-xs font-semibold">{s.kind}</td>
                      <td className="capitalize text-xs">{s.method}</td>
                      <td className="tabular">{s.items?.length || 0}</td>
                      <td className="tabular font-bold">{inr(s.total)}</td>
                      {canVoidReturn && (
                        <td className="whitespace-nowrap">
                          <div className="flex gap-1.5">
                            <button type="button" className="btn g sm" disabled={isVoid || !!actionId} onClick={() => openReturn(s)}>
                              Return
                            </button>
                            <button type="button" className="btn g sm" disabled={isVoid || !!actionId} onClick={() => voidSale(s)}>
                              {actionId === `void:${s._id}` ? "Voiding…" : "Void"}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="md:hidden grid gap-2">
              {d.sales.map((s) => {
                const isVoid = s.status === "void" || s.status === "voided";
                return (
                  <article key={s._id} className="rounded-2xl bg-white/5 border border-white/10 p-3 grid gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-xs font-bold">{s.billNumber || "—"}</div>
                        <div className="text-xs text-[#FAFAFA]/70">{new Date(s.createdAt).toLocaleString("en-IN")}</div>
                      </div>
                      <span className={`badge ${isVoid ? "low" : ""}`}>{isVoid ? "Voided" : s.due > 0 ? "Partial" : "Paid"}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div><span className="text-xs text-[#FAFAFA]/65">Customer</span><div className="truncate">{s.customerName || "Walk-in"}</div></div>
                      <div><span className="text-xs text-[#FAFAFA]/65">Payment</span><div className="capitalize">{s.method || "—"}</div></div>
                      <div><span className="text-xs text-[#FAFAFA]/65">Total</span><div className="font-bold tabular">{inr(s.total)}</div></div>
                      <div><span className="text-xs text-[#FAFAFA]/65">Items</span><div className="tabular">{s.items?.length || 0}</div></div>
                    </div>
                    {canVoidReturn && (
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" className="btn g min-h-[48px]" disabled={isVoid || !!actionId} onClick={() => openReturn(s)}>Return</button>
                        <button type="button" className="btn g min-h-[48px]" disabled={isVoid || !!actionId} onClick={() => voidSale(s)}>{actionId === `void:${s._id}` ? "Voiding…" : "Void"}</button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}

      {retSale && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => setRetSale(null)}
        >
          <form
            onSubmit={submitReturn}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full md:max-w-md rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] grid gap-3 max-h-[85vh] overflow-y-auto"
          >
            <h3 className="font-display font-bold text-lg m-0">
              Return Items · {retSale.billNumber || ""}
            </h3>
            {(retSale.items || []).map((it) => {
              const pid = String(it.product);
              const avail = Math.max(0, (it.qty || 0) - (it.returnedQty || 0));
              const cur = retLines[pid] || { qty: 0, condition: "restock" };
              return (
                <div key={pid} className="p-2.5 rounded-xl bg-white/5 border border-white/10 grid gap-1.5 text-xs">
                  <div className="font-semibold">{it.name} (avail: {avail})</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max={avail}
                      aria-label={`Return quantity for ${it.name}`}
                      value={cur.qty}
                      onChange={(e) => setRetLines({ ...retLines, [pid]: { ...cur, qty: e.target.value } })}
                      className="w-20"
                    />
                    {[["restock", "Restock"], ["damaged", "Damaged"]].map(([c, lbl]) => (
                      <button
                        key={c}
                        type="button"
                        className={"btn sm " + (cur.condition === c ? "" : "g")}
                        onClick={() => setRetLines({ ...retLines, [pid]: { ...cur, condition: c } })}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="flex gap-2">
              <button type="button" className="btn g flex-1" onClick={() => setRetSale(null)}>Cancel</button>
              <button type="submit" className="btn flex-1">Process Return</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
