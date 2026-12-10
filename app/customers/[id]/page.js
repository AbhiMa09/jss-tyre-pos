"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api, inr, useToast } from "@/components/Shell";

export default function CustomerProfilePage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [tab, setTab] = useState("bills");
  const [expandedBill, setExpandedBill] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", tag: "Retail", notes: "", preferredPriceList: "retail" });
  const [pay, setPay] = useState({ amount: "", method: "cash", note: "" });

  const load = useCallback(() => api(`/api/customers/${id}`).then((d) => { setData(d); setForm(d.customer); }).catch((e) => toast(e.message, 1)), [id, toast]);
  useEffect(() => { load(); }, [load]);
  if (!data) return <div className="card">Loading customer…</div>;
  const { customer, sales, payments } = data;
  const activeSales = sales.filter((s) => !["void", "voided"].includes(s.status));
  const totalSpend = activeSales.reduce((sum, s) => sum + (s.total || 0), 0);
  const nextDue = activeSales.filter((s) => s.due > 0).sort((a, b) => new Date(a.dueDate || "9999") - new Date(b.dueDate || "9999"))[0];

  const save = async (e) => { e.preventDefault(); try { await api(`/api/customers/${id}`, form, "PATCH"); toast("Customer updated"); setEditOpen(false); load(); } catch (e) { toast(e.message, 1); } };
  const receive = async (e) => { e.preventDefault(); try { await api(`/api/customers/${id}/pay`, { amount: Number(pay.amount), method: pay.method, note: pay.note }); toast("Payment recorded"); setPayOpen(false); setPay({ amount: "", method: "cash", note: "" }); load(); } catch (e) { toast(e.message, 1); } };

  return (
    <div className="max-w-5xl mx-auto grid gap-4 pb-24 lg:pb-0">
      <div className="flex items-center gap-3"><Link href="/customers" className="w-12 h-12 rounded-2xl glass flex items-center justify-center" aria-label="Back to Customers">←</Link><div><h2 className="m-0">{customer.name}</h2><div className="text-sm text-[#FAFAFA]/70">{customer.phone || "No phone"}</div>{customer.address && <div className="text-sm break-words">{customer.address}</div>}</div></div>
      <div className="card grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="badge">{customer.tag || "Retail"}</span><p className="text-sm text-[#FAFAFA]/75 mt-3 mb-0">{customer.notes || "No notes yet."}</p></div><button type="button" className="btn g" onClick={() => setEditOpen(true)}>Edit Details</button></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2"><div className="p-3 rounded-2xl bg-white/5"><small>Lifetime Spend</small><b className="block text-xl tabular">{inr(totalSpend)}</b></div><div className="p-3 rounded-2xl bg-amber-500/15"><small>Current Due</small><b className="block text-xl text-amber-200 tabular">{inr(customer.totalDue)}</b></div><div className="p-3 rounded-2xl bg-white/5"><small>Next Due</small><b className="block text-sm mt-1">{nextDue?.dueDate ? new Date(nextDue.dueDate).toLocaleDateString("en-IN") : "—"}</b></div><div className="p-3 rounded-2xl bg-white/5"><small>Total Bills</small><b className="block text-xl tabular">{activeSales.length}</b></div></div>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" disabled={!customer.totalDue} onClick={() => { setPay({ ...pay, amount: String(customer.totalDue) }); setPayOpen(true); }}>Receive Payment</button><Link className="btn g" href={`/?customerId=${customer._id}`}>New Sale for Customer</Link></div>
      </div>
      <div className="flex gap-2"><button className={`btn sm ${tab === "bills" ? "" : "g"}`} onClick={() => setTab("bills")}>Bills History</button><button className={`btn sm ${tab === "payments" ? "" : "g"}`} onClick={() => setTab("payments")}>Payment Ledger</button></div>
      {tab === "bills" ? <div className="card overflow-x-auto"><table><thead><tr><th>Bill #</th><th>Date</th><th>Total</th><th>Paid</th><th>Due</th><th>Status</th></tr></thead><tbody>{sales.map((s) => { const voided = ["void", "voided"].includes(s.status); const status = voided ? "Voided" : s.due > 0 ? "Partial" : "Paid"; const open = expandedBill === s._id; return <><tr key={s._id} onClick={() => setExpandedBill(open ? null : s._id)} className="cursor-pointer"><td className="font-mono text-xs">{s.billNumber || "—"}</td><td className="text-xs">{new Date(s.createdAt).toLocaleDateString("en-IN")}</td><td className="tabular">{inr(s.total)}</td><td className="tabular">{inr(s.paid)}</td><td className="tabular text-amber-200">{inr(s.due)}</td><td><span className={"badge " + (voided ? "low" : "")}>{status}</span></td></tr>{open && <tr key={`${s._id}-items`}><td colSpan="6"><div className="grid gap-1.5 py-1">{(s.items || []).map((it, i) => <div key={`${s._id}-${i}`} className="flex flex-wrap justify-between gap-2 text-xs"><span>{it.name} · {it.qty} × {inr(it.price)}</span><b className="tabular">{inr((it.price || 0) * (it.qty || 0))}</b></div>)}</div></td></tr>}</>; })}</tbody></table></div> : <div className="grid gap-2">{payments.map((p) => <div key={p._id} className="card"><div className="flex justify-between gap-3"><b>{inr(p.amount)}</b><span className="badge">{p.method === "upi" || p.method === "online" ? "UPI" : "Cash"}</span></div><div className="text-xs text-[#FAFAFA]/70 mt-1">{new Date(p.createdAt).toLocaleString("en-IN")}</div>{p.allocations?.length > 0 && <div className="text-xs mt-2">Allocated to {p.allocations.map((a) => `${a.sale} · ${inr(a.amount)}`).join(", ")}</div>}</div>)}</div>}
      {editOpen && <div className="fixed inset-0 z-50 bg-black/65 flex items-end md:items-center justify-center" onClick={() => setEditOpen(false)}><form className="glass w-full md:max-w-lg rounded-t-[28px] md:rounded-[28px] p-5 grid gap-3" onClick={(e) => e.stopPropagation()} onSubmit={save}><h3 className="m-0">Edit Customer Details</h3><input required placeholder="Name" value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /><input placeholder="Phone" value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /><input aria-label="Address (optional)" placeholder="Address (optional)" value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /><select value={form.tag || "Retail"} onChange={(e) => setForm({ ...form, tag: e.target.value })}>{["Retail", "Garage", "Fleet", "Mechanic"].map((x) => <option key={x}>{x}</option>)}</select><select value={form.preferredPriceList || "retail"} onChange={(e) => setForm({ ...form, preferredPriceList: e.target.value })}><option value="retail">Preferred: Retail</option><option value="wholesale">Preferred: Wholesale</option></select><textarea placeholder="Notes" value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /><div className="flex gap-2"><button type="button" className="btn g flex-1" onClick={() => setEditOpen(false)}>Cancel</button><button className="btn flex-1">Save</button></div></form></div>}
      {payOpen && <div className="fixed inset-0 z-50 bg-black/65 flex items-end md:items-center justify-center" onClick={() => setPayOpen(false)}><form className="glass w-full md:max-w-sm rounded-t-[28px] md:rounded-[28px] p-5 grid gap-3" onClick={(e) => e.stopPropagation()} onSubmit={receive}><h3 className="m-0">Receive Payment</h3><input type="number" min="1" max={customer.totalDue} required value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /><div className="grid grid-cols-2 gap-2">{[["cash", "Cash"], ["upi", "Online (UPI)"]].map(([m, label]) => <button key={m} type="button" className={`btn ${pay.method === m ? "" : "g"}`} onClick={() => setPay({ ...pay, method: m })}>{label}</button>)}</div><input placeholder="Note (optional)" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /><div className="flex gap-2"><button type="button" className="btn g flex-1" onClick={() => setPayOpen(false)}>Cancel</button><button className="btn flex-1">Save Payment</button></div></form></div>}
    </div>
  );
}
