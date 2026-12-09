"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AccessDenied, api, inr, useMe, useToast } from "@/components/Shell";
import { Plus } from "lucide-react";

export default function ProductsPage() {
  const me = useMe();
  const toast = useToast();
  const canEdit = me?.perms?.["products.write"];
  const showCost = me && ["owner", "manager"].includes(me.role);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState({ items: [], pages: 1, total: 0 });

  const load = useCallback(
    () =>
      api(`/api/products?q=${encodeURIComponent(q)}&page=${page}`)
        .then(setD)
        .catch((e) => toast(e.message, 1)),
    [q, page, toast]
  );

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  if (me && (me.role === "cashier" || !me.perms?.["products.read"])) return <AccessDenied />;

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="top mb-0">
        <h2>Products</h2>
        <input
          className="w-full sm:flex-1 sm:min-w-[200px]"
          placeholder="Search items"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        {canEdit && (
          <Link href="/products/new" className="btn">
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </Link>
        )}
      </div>

      {/* Mobile Cards (<768px) */}
      <div className="grid grid-cols-1 gap-2.5 md:hidden">
        {d.items.map((p) => (
          <div key={p._id} className="card flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm truncate">{p.size || p.name}</div>
              <div className="text-xs text-[#FAFAFA]/70 truncate">
                {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""} · <span className="font-mono">{p.sku}</span>
              </div>
              <div className="text-xs tabular mt-1">
                <b>{inr(p.price)}</b> · W: {p.wholesale > 0 ? inr(p.wholesale) : "—"}
                {showCost ? ` · C: ${inr(p.cost)}` : ""}
              </div>
            </div>
            {canEdit && (
              <Link href={`/products/${p._id}/edit`} className="btn g sm shrink-0">
                Edit
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table (>=768px) */}
      <div className="hidden md:block card overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Variant / Item</th>
              <th>SKU</th>
              <th>Retail</th>
              <th>Wholesale</th>
              {showCost && <th>Cost</th>}
              <th>Stock</th>
              {canEdit && <th></th>}
            </tr>
          </thead>
          <tbody>
            {d.items.map((p) => (
              <tr key={p._id}>
                <td>
                  <b>{p.size || p.name}</b>
                  <br />
                  <small className="text-[#FAFAFA]/70">
                    {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""}
                  </small>
                </td>
                <td className="font-mono text-xs text-[#FAFAFA]/70">{p.sku}</td>
                <td className="tabular font-bold">{inr(p.price)}</td>
                <td className="tabular">{p.wholesale > 0 ? inr(p.wholesale) : "—"}</td>
                {showCost && <td className="tabular text-[#FAFAFA]/70">{inr(p.cost)}</td>}
                <td>
                  <span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>
                    {p.stock}
                  </span>
                </td>
                {canEdit && (
                  <td>
                    <Link href={`/products/${p._id}/edit`} className="btn g sm">
                      Edit
                    </Link>
                  </td>
                )}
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
