"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, inr, useToast } from "@/components/Shell";
import { ArrowLeft } from "lucide-react";

export default function CustomerDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api(`/api/customers/${id}`)
      .then(setData)
      .catch((e) => toast(e.message, 1));
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const payDue = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/customers/${id}`, { amount: Number(amount), method, note });
      toast(`Payment recorded · ${inr(amount)}`);
      setAmount("");
      setNote("");
      load();
    } catch (err) {
      toast(err.message, 1);
    }
  };

  if (!data) return <div className="card">Loading customer…</div>;
  const { customer, sales, payments } = data;

  return (
    <div className="max-w-3xl mx-auto grid gap-4">
      <div className="flex items-center gap-3">
        <Link
          href="/dues"
          className="w-12 h-12 rounded-2xl glass flex items-center justify-center"
          aria-label="Back to Dues"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h2 className="font-display font-bold text-2xl m-0">{customer.name}</h2>
          <div className="text-xs text-[#FAFAFA]/70">{customer.phone || "No phone"}</div>
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 bg-amber-500/15 border-amber-400/35">
        <div>
          <div className="text-xs font-semibold uppercase text-amber-200">Current Due</div>
          <div className="font-display font-extrabold text-3xl text-amber-200 tabular">
            {inr(customer.totalDue)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {customer.phone && (
            <a href={`tel:${customer.phone}`} className="btn g sm">
              Call
            </a>
          )}
          {customer.phone && customer.totalDue > 0 && (() => {
            const open = sales.filter((s) => s.due > 0 && s.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
            const dueStr = open[0]?.dueDate ? new Date(open[0].dueDate).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "soon";
            const msg = `Hi ${customer.name}, reminder from JSS Enterprises: balance due is ${inr(customer.totalDue)} (due ${dueStr}).`;
            const ph = customer.phone.replace(/\D/g, "");
            const wa = `https://wa.me/${ph.length === 10 ? "91" + ph : ph}?text=${encodeURIComponent(msg)}`;
            return (
              <a href={wa} target="_blank" rel="noreferrer" className="btn sm">
                Send reminder
              </a>
            );
          })()}
          {customer.totalDue === 0 && <span className="badge">Settled</span>}
        </div>
      </div>

      {customer.totalDue > 0 && (
        <form onSubmit={payDue} className="card grid gap-3">
          <h3 className="font-display font-bold text-base m-0">Receive Payment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={customer.totalDue}
              required
              placeholder={`Amount (max ${customer.totalDue})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              {["cash", "online"].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={"btn " + (method === m ? "" : "g")}
                  onClick={() => setMethod(m)}
                >
                  {m === "cash" ? "Cash" : "Online"}
                </button>
              ))}
            </div>
          </div>
          <input
            placeholder="Note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button className="btn">Record Payment</button>
        </form>
      )}

      <div className="card grid gap-2">
        <h3 className="font-display font-bold text-base m-0">Unpaid & Credit Sales</h3>
        {!sales.length && <p className="text-sm text-[#FAFAFA]/70 m-0">No sales recorded.</p>}
        {sales.map((s) => {
          const dStr = s.dueDate ? new Date(s.dueDate).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
          const rStr = s.reminderDate ? new Date(s.reminderDate).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "";
          return (
          <div key={s._id} className="grid gap-1.5 py-2.5 border-t border-white/15 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold">
                  {s.items?.length || 0} items · {s.kind}
                </div>
                <div className="text-xs text-[#FAFAFA]/70">
                  {new Date(s.createdAt).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="text-right tabular">
                <div className="font-bold">{inr(s.total)} · Paid {inr(s.paid || 0)}</div>
                {s.due > 0 && <div className="text-xs font-semibold text-amber-300">Due {inr(s.due)}</div>}
              </div>
            </div>
            {s.due > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#FAFAFA]/80">
                <label className="flex items-center gap-1">
                  Due:
                  <input
                    type="date"
                    defaultValue={dStr}
                    onBlur={async (e) => {
                      if (!e.target.value || e.target.value === dStr) return;
                      try {
                        await api(`/api/customers/${id}`, { saleId: s._id, dueDate: e.target.value }, "PATCH");
                        toast("Due date updated");
                        load();
                      } catch (err) { toast(err.message, 1); }
                    }}
                  />
                </label>
                <label className="flex items-center gap-1">
                  Reminder:
                  <input
                    type="date"
                    defaultValue={rStr}
                    max={dStr || undefined}
                    onBlur={async (e) => {
                      if (!e.target.value || e.target.value === rStr) return;
                      try {
                        await api(`/api/customers/${id}`, { saleId: s._id, reminderDate: e.target.value }, "PATCH");
                        toast("Reminder date updated");
                        load();
                      } catch (err) { toast(err.message, 1); }
                    }}
                  />
                </label>
              </div>
            )}
          </div>
          );
        })}
      </div>

      <div className="card grid gap-2">
        <h3 className="font-display font-bold text-base m-0">Payment History</h3>
        {!payments.length && <p className="text-sm text-[#FAFAFA]/70 m-0">No payments yet.</p>}
        {payments.map((p) => (
          <div key={p._id} className="flex items-center justify-between py-2 border-t border-white/15 text-sm">
            <div>
              <div className="font-semibold capitalize">{p.method}</div>
              <div className="text-xs text-[#FAFAFA]/70">
                {new Date(p.createdAt).toLocaleString("en-IN")} {p.note ? `· ${p.note}` : ""}
              </div>
            </div>
            <div className="font-bold text-green-700 tabular">+{inr(p.amount)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
