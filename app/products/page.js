"use client";
import { useEffect, useState, useCallback } from "react"; import { api, inr, useMe, useToast } from "@/components/Shell";
const E = { sku: "", name: "", brand: "", size: "", pattern: "", category: "Car", price: "", cost: "", stock: 0, reorderLevel: 4, image: "" };
const F = [["sku", "SKU"], ["name", "Name"], ["master", "Master"], ["brand", "Company"], ["size", "Variant / size"], ["price", "Retail price", "number"], ["wholesale", "Wholesale price", "number"], ["cost", "Cost price", "number"], ["stock", "Opening stock", "number"], ["reorderLevel", "Low-stock alert at", "number"]];
export default function Products() {
  const me = useMe(), toast = useToast(), W = me.perms["products.write"], [q, setQ] = useState(""), [page, setPage] = useState(1), [d, setD] = useState({ items: [], pages: 1 }), [f, setF] = useState(null);
  const load = useCallback(() => api(`/api/products?q=${encodeURIComponent(q)}&page=${page}`).then(setD).catch(e => toast(e.message, 1)), [q, page]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const up = async e => { const fd = new FormData(); fd.append("file", e.target.files[0]); const r = await fetch("/api/upload", { method: "POST", body: fd }), j = await r.json(); r.ok ? setF({ ...f, image: j.url }) : toast(j.error, 1); };
  const save = async e => { e.preventDefault(); try { f._id ? await api("/api/products/" + f._id, f, "PATCH") : await api("/api/products", f); toast("Saved"); setF(null); load(); } catch (x) { toast(x.message, 1); } };
  const del = async p => { if (confirm("Delete " + p.name + "?")) { await api("/api/products/" + p._id, {}, "DELETE"); load(); } };
  return <div><div className="top"><h2>Products</h2><input placeholder="🔍 Search" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />{W && <button className="btn" onClick={() => setF({ ...E })}>+ Add product</button>}</div>
    {f && <form className="card" onSubmit={save} style={{ marginBottom: 14 }}><div className="form">
      {F.filter(x => !(x[0] === "stock" && f._id)).map(([k, l, t]) => <label key={k}>{l}<input type={t || "text"} required={["sku", "name", "price"].includes(k)} value={f[k] ?? ""} onChange={e => setF({ ...f, [k]: t ? +e.target.value : e.target.value })} /></label>)}
      <label>Photo<input type="file" accept="image/*" onChange={up} />{f.image && <img src={f.image} alt="" style={{ width: 70, borderRadius: 8 }} />}</label></div>
      <button className="btn">Save</button> <button type="button" className="btn g" onClick={() => setF(null)}>Cancel</button></form>}
    <div className="card tw"><table><thead><tr><th></th><th>Product</th><th>SKU</th><th>Price</th>{me.role !== "cashier" && me.role !== "stock" && <th>Cost</th>}<th>Stock</th>{W && <th></th>}</tr></thead>
      <tbody>{d.items.map(p => <tr key={p._id}><td><img src={p.image} alt="" /></td><td><b>{p.name}</b><br /><small>{p.brand} · {p.size}</small></td><td>{p.sku}</td><td>{inr(p.price)}</td>
        {p.cost !== undefined && <td>{inr(p.cost)}</td>}<td><span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>{p.stock}</span></td>
        {W && <td style={{ whiteSpace: "nowrap" }}><button className="btn g sm" onClick={() => setF(p)}>Edit</button> <button className="btn r sm" onClick={() => del(p)}>Delete</button></td>}</tr>)}</tbody></table></div>
    <div className="top" style={{ marginTop: 14, justifyContent: "center" }}><button className="btn g" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button><span>{page} / {d.pages}</span><button className="btn g" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next →</button></div></div>;
}
