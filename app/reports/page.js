"use client";
import { useEffect, useState, useCallback } from "react";
import { api, inr, useToast } from "@/components/Shell";

export default function ReportsPage() {
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [d, setD] = useState(null);

  const load = useCallback(() => {
    api(`/api/reports?from=${from}&to=${to}`)
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [from, to, toast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-5xl mx-auto grid gap-4">
      <div className="top">
        <h2>Reports</h2>
        <div className="flex items-center gap-2 flex-wrap">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="text-xs text-[#FAFAFA]/70">to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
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
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Channel</th>
                    <th>Method</th>
                    <th>Items</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {d.sales.map((s) => (
                    <tr key={s._id}>
                      <td className="text-xs text-[#FAFAFA]/70">
                        {new Date(s.createdAt).toLocaleString("en-IN")}
                      </td>
                      <td className="capitalize text-xs font-semibold">{s.kind}</td>
                      <td className="capitalize text-xs">{s.method}</td>
                      <td className="tabular">{s.items?.length || 0}</td>
                      <td className="tabular font-bold">{inr(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
