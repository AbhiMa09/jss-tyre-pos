"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AccessDenied, api, useMe, useToast } from "@/components/Shell";
import { AlertTriangle } from "lucide-react";

export default function Inventory() {
  const me = useMe();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(1);
  const [d, setD] = useState({ items: [], pages: 1 });
  const [v, setV] = useState({});
  const [c, setC] = useState({});

  const load = useCallback(
    () =>
      api(`/api/products?q=${encodeURIComponent(q)}&page=${page}${low ? "&low=1" : ""}`)
        .then(setD)
        .catch((e) => toast(e.message, 1)),
    [q, page, low, toast]
  );

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  if (me && (me.role === "cashier" || !me.perms?.["inventory.write"])) return <AccessDenied />;

  const apply = async (p, sign) => {
    try {
      await api("/api/inventory", {
        id: p._id,
        delta: sign * Math.abs(+v[p._id] || 0),
        cost: sign > 0 ? +c[p._id] || undefined : undefined,
      });
      toast("Stock updated");
      setV({ ...v, [p._id]: "" });
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="top mb-0">
        <h2>Stock</h2>
        <Link href="/restocks" className="btn g min-h-[48px]">Restocks</Link>
        <input
          className="w-full sm:flex-1 sm:min-w-[200px]"
          placeholder="Search items"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <button
          type="button"
          className={"btn " + (low ? "" : "g")}
          onClick={() => {
            setLow(!low);
            setPage(1);
          }}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Low stock only</span>
        </button>
      </div>

      {/* Mobile Card List (<768px) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {d.items.map((p) => (
          <div key={p._id} className="card flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">{p.size || p.name}</div>
                <div className="text-xs text-[#FAFAFA]/70 truncate">
                  {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""} · {p.sku}
                </div>
              </div>
              <span className={"badge shrink-0" + (p.stock <= p.reorderLevel ? " low" : "")}>
                {p.stock} left
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                placeholder="Qty"
                value={v[p._id] || ""}
                onChange={(e) => setV({ ...v, [p._id]: e.target.value })}
              />
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="Cost ₹ (opt)"
                value={c[p._id] || ""}
                onChange={(e) => setC({ ...c, [p._id]: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn sm min-h-[48px]" onClick={() => apply(p, 1)}>
                + Restock
              </button>
              <button type="button" className="btn r sm" onClick={() => apply(p, -1)}>
                − Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>=768px) */}
      <div className="hidden md:block card overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>In stock</th>
              <th>Restock / remove</th>
            </tr>
          </thead>
          <tbody>
            {d.items.map((p) => (
              <tr key={p._id}>
                <td>
                  <b>{p.size || p.name}</b>
                  <br />
                  <small className="text-[#FAFAFA]/70">
                    {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""} · <span className="font-mono">{p.sku}</span>
                  </small>
                </td>
                <td>
                  <span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>
                    {p.stock}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      className="w-24"
                      value={v[p._id] || ""}
                      onChange={(e) => setV({ ...v, [p._id]: e.target.value })}
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Cost ₹ (opt)"
                      className="w-32"
                      value={c[p._id] || ""}
                      onChange={(e) => setC({ ...c, [p._id]: e.target.value })}
                    />
                    <button type="button" className="btn sm min-h-[48px]" onClick={() => apply(p, 1)}>
                      + Restock
                    </button>
                    <button type="button" className="btn r sm" onClick={() => apply(p, -1)}>
                      − Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="top justify-center">
        <button className="btn g" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          ← Prev
        </button>
        <span className="tabular text-sm">
          {page} / {d.pages}
        </span>
        <button className="btn g" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}
