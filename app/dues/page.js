"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { ChevronRight, Search } from "lucide-react";

export default function DuesPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payCust, setPayCust] = useState(null);
  const [payAmt, setPayAmt] = useState("");
  const [payMethod, setPayMethod] = useState("cash");

  const submitPay = async (e) => {
    e.preventDefault();
    const amt = Number(payAmt || 0);
    if (amt <= 0) return toast("Enter valid amount", 1);
    try {
      await api(`/api/customers/${payCust._id}/pay`, { amount: amt, method: payMethod });
      toast("Payment recorded");
      setPayCust(null);
      setPayAmt("");
      load();
    } catch (err) {
      toast(err.message, 1);
    }
  };

  const load = useCallback(() => {
    setLoading(true);
    api(`/api/customers?duesOnly=1&q=${encodeURIComponent(q)}`)
      .then(setList)
      .catch((e) => toast(e.message, 1))
      .finally(() => setLoading(false));
  }, [q, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const todayIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const dueStatus = (dt) => {
    if (!dt) return null;
    const dStr = new Date(dt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const diff = Math.round((new Date(`${dStr}T00:00:00Z`) - new Date(`${todayIst}T00:00:00Z`)) / 86400000);
    if (diff < 0) return { key: "overdue", label: `Overdue ${Math.abs(diff)} day${Math.abs(diff) === 1 ? "" : "s"}`, dStr };
    if (diff === 0) return { key: "today", label: "Due today", dStr };
    return { key: "upcoming", label: `Due in ${diff} day${diff === 1 ? "" : "s"}`, dStr };
  };

  const filtered = list.filter((c) => {
    if (tab === "all") return true;
    const st = dueStatus(c.earliestDueDate);
    return st?.key === tab;
  });

  const totalDues = list.reduce((s, c) => s + (c.totalDue || 0), 0);

  return (
    <div className="w-full max-w-3xl mx-auto grid grid-cols-1 gap-4">
      <div className="top">
        <h2>Dues</h2>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FAFAFA]/70" />
          <input
            className="w-full pl-10"
            placeholder="Search customer name or phone"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="card flex items-center justify-between bg-amber-500/15 border-amber-400/35">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-200">
            Total Outstanding Dues
          </div>
          <div className="font-display font-extrabold text-3xl text-amber-200 tabular mt-0.5">
            {inr(totalDues)}
          </div>
        </div>
        <span className="badge low">{list.length} customers</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ["all", "All"],
          ["overdue", "Overdue"],
          ["today", "Due today"],
          ["upcoming", "Upcoming"],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={"btn sm min-h-[48px] " + (tab === k ? "" : "g")}
            onClick={() => setTab(k)}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {!loading && filtered.length === 0 && (
          <div className="card text-center py-8 text-[#FAFAFA]/70">
            No customers match this filter.
          </div>
        )}
        {filtered.map((c) => {
          const st = dueStatus(c.earliestDueDate);
          return (
            <div
              key={c._id}
              className="card grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-2 min-h-[64px]"
            >
              <Link href={`/customers/${c._id}`} className="flex items-center justify-between gap-2 min-w-0 min-h-[48px]">
                <div className="min-w-0">
                  <div className="font-bold text-base truncate">{c.name}</div>
                  <div className="text-xs text-[#FAFAFA]/70">
                    {c.phone || "No phone"}
                    {st ? ` · Due ${st.dStr}` : ""}
                  </div>
                  {st && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/35">
                      {st.label}
                    </span>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 shrink-0 text-[#FAFAFA]/70" />
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-extrabold text-lg text-amber-300 tabular">
                  {inr(c.totalDue)}
                </span>
                {c.totalDue > 0 && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      setPayCust(c);
                      setPayAmt(String(c.totalDue));
                      setPayMethod("cash");
                    }}
                  >
                    Receive Payment
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {payCust && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => setPayCust(null)}
        >
          <form
            onSubmit={submitPay}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full md:max-w-sm rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] grid gap-3"
          >
            <h3 className="font-display font-bold text-lg m-0">
              Receive Payment · {payCust.name}
            </h3>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={payCust.totalDue}
              required
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              {[["cash", "Cash"], ["upi", "Online (UPI)"]].map(([m, lbl]) => (
                <button
                  key={m}
                  type="button"
                  className={"btn sm " + (payMethod === m ? "" : "g")}
                  onClick={() => setPayMethod(m)}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn g flex-1" onClick={() => setPayCust(null)}>
                Cancel
              </button>
              <button type="submit" className="btn flex-1">
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
