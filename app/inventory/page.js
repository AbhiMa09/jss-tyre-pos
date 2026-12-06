"use client";
import { useEffect, useState, useCallback } from "react"; import { api, useToast } from "@/components/Shell";
export default function Inventory() {
  const toast = useToast(), [q, setQ] = useState(""), [low, setLow] = useState(false), [page, setPage] = useState(1), [d, setD] = useState({ items: [], pages: 1 }), [v, setV] = useState({}), [c, setC] = useState({});
  const load = useCallback(() => api(`/api/products?q=${encodeURIComponent(q)}&page=${page}${low ? "&low=1" : ""}`).then(setD).catch(e => toast(e.message, 1)), [q, page, low]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const apply = async (p, sign) => { try { await api("/api/inventory", { id: p._id, delta: sign * Math.abs(+v[p._id] || 0), cost: sign > 0 ? +c[p._id] || undefined : undefined }); toast("Stock updated"); setV({ ...v, [p._id]: "" }); load(); } catch (e) { toast(e.message, 1); } };
  return <div><div className="top"><h2>Inventory</h2><input placeholder="🔍 Search" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
    <button className={"btn " + (low ? "" : "g")} onClick={() => { setLow(!low); setPage(1); }}>⚠ Low stock only</button></div>
    <div className="card tw"><table><thead><tr><th></th><th>Product</th><th>In stock</th><th>Restock / remove</th></tr></thead><tbody>
      {d.items.map(p => <tr key={p._id}><td><img src={p.image} alt="" /></td><td><b>{p.name}</b><br /><small>{p.sku}</small></td>
        <td><span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>{p.stock}</span></td>
        <td style={{ whiteSpace: "nowrap" }}><input type="number" min="1" placeholder="Qty" style={{ width: 80 }} value={v[p._id] || ""} onChange={e => setV({ ...v, [p._id]: e.target.value })} /> <input type="number" min="0" placeholder="Cost ₹ (optional)" style={{ width: 130 }} value={c[p._id] || ""} onChange={e => setC({ ...c, [p._id]: e.target.value })} /> <button className="btn sm" onClick={() => apply(p, 1)}>+ Restock</button> <button className="btn r sm" onClick={() => apply(p, -1)}>− Remove</button></td></tr>)}</tbody></table></div>
    <div className="top" style={{ marginTop: 14, justifyContent: "center" }}><button className="btn g" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button><span>{page} / {d.pages}</span><button className="btn g" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next →</button></div></div>;
}
