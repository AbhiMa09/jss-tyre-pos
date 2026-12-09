"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";

const FILTERS = [["", "All"], ["due", "Owes Due"], ["Garage", "Garage"], ["Fleet", "Fleet"], ["Retail", "Retail"], ["Mechanic", "Mechanic"]];

export default function CustomersPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payCust, setPayCust] = useState(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ q });
    if (filter === "due") params.set("hasDue", "true");
    else if (filter) params.set("tag", filter);
    api(`/api/customers?${params}`)
      .then(setList)
      .catch((e) => toast(e.message, 1))
      .finally(() => setLoading(false));
  }, [q, filter, toast]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const pay = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/customers/${payCust._id}/pay`, { amount: Number(amount), method });
      toast("Payment recorded");
      setPayCust(null);
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid gap-4 pb-24 lg:pb-0">
      <div className="top mb-0">
        <h2>Customers</h2>
        <input className="w-full sm:flex-1 sm:min-w-[220px]" placeholder="Search name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([key, label]) => (
          <button key={key} type="button" className={`btn sm min-h-[48px] ${filter === key ? "" : "g"}`} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>
      {loading ? <div className="card">Loading customers…</div> : !list.length ? <div className="card text-center py-8 text-[#FAFAFA]/70">No customers match this filter.</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map((c) => (
            <div key={c._id} className="card grid gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-lg truncate">{c.name}</div>
                  <div className="text-sm text-[#FAFAFA]/70">{c.phone || "No phone"}</div>
                  <span className="badge mt-2 inline-block">{c.tag || "Retail"}</span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-[#FAFAFA]/70">Current due</div>
                  <div className={`font-display font-extrabold text-xl tabular ${c.totalDue ? "text-amber-200" : ""}`}>{inr(c.totalDue)}</div>
                </div>
              </div>
              <div className="text-xs text-[#FAFAFA]/65">{c.billCount || 0} bills · Lifetime {inr(c.totalSpend)}</div>
              <div className="flex gap-2">
                <Link href={`/customers/${c._id}`} className="btn g flex-1">View</Link>
                {c.totalDue > 0 && <button type="button" className="btn flex-1" onClick={() => { setPayCust(c); setAmount(String(c.totalDue)); setMethod("cash"); }}>Receive Payment</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {payCust && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-end md:items-center justify-center" onClick={() => setPayCust(null)}>
          <form className="glass w-full md:max-w-sm rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] grid gap-3" onClick={(e) => e.stopPropagation()} onSubmit={pay}>
            <h3 className="font-display font-bold text-lg m-0">Receive Payment · {payCust.name}</h3>
            <input type="number" inputMode="numeric" min="1" max={payCust.totalDue} required value={amount} onChange={(e) => setAmount(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">{[["cash", "Cash"], ["upi", "Online (UPI)"]].map(([m, label]) => <button key={m} type="button" className={`btn ${method === m ? "" : "g"}`} onClick={() => setMethod(m)}>{label}</button>)}</div>
            <div className="flex gap-2"><button type="button" className="btn g flex-1" onClick={() => setPayCust(null)}>Cancel</button><button className="btn flex-1">Save Payment</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
