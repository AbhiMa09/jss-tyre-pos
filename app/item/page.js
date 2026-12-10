"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, inr, useMe, useToast } from "@/components/Shell";
import { ArrowLeft } from "lucide-react";

function ItemContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const toast = useToast();
  const master = sp.get("master") || "";
  const brand = sp.get("brand") || "";
  const name = sp.get("name") || "";
  const [data, setData] = useState(null);

  const showCost = me && ["owner", "manager"].includes(me.role);
  const canSell = me?.perms?.["sales.create"];
  const canEdit = me?.perms?.["products.write"];
  const canStock = me?.perms?.["inventory.write"];
  const [qtys, setQtys] = useState({});
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState("");
  const [restockCost, setRestockCost] = useState("");

  const getQty = (id) => qtys[id] || 1;
  const setQty = (id, n) => setQtys((prev) => ({ ...prev, [id]: Math.max(1, n) }));

  const addToCart = (v) => {
    const qty = getQty(v._id);
    try {
      const saved = JSON.parse(localStorage.getItem("cart") || "{}");
      saved[v._id] = { p: v, qty: (saved[v._id]?.qty || 0) + qty };
      localStorage.setItem("cart", JSON.stringify(saved));
    } catch {}
    toast(`Added ${qty} × ${v.size || v.name} to cart`);
  };

  const load = () => {
    api(
      `/api/item?master=${encodeURIComponent(master)}&brand=${encodeURIComponent(
        brand
      )}&name=${encodeURIComponent(name)}`
    )
      .then(setData)
      .catch((e) => toast(e.message, 1));
  };

  useEffect(() => {
    load();
  }, [master, brand, name]);

  const submitRestock = async (e) => {
    e.preventDefault();
    const delta = Number(restockQty || 0);
    if (delta <= 0) return toast("Enter quantity", 1);
    try {
      const body = { id: restockTarget._id, delta };
      if (restockCost !== "") body.cost = Number(restockCost);
      await api("/api/inventory", body);
      toast("Stock updated");
      setRestockTarget(null);
      setRestockQty("");
      setRestockCost("");
      load();
    } catch (err) {
      toast(err.message, 1);
    }
  };

  if (!data) return <div className="card">Loading item…</div>;
  if (!data.variants?.length) {
    return (
      <div className="max-w-4xl mx-auto grid gap-4">
        <div className="card p-6 text-center text-sm text-[#FAFAFA]/75">Item not found</div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto grid gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="w-12 h-12 rounded-2xl glass flex items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="font-display font-bold text-2xl m-0">{name}</h2>
          <div className="text-xs text-[#FAFAFA]/70">
            {master} · {brand} · {data.variants.length} variants
          </div>
        </div>
      </div>

      <div className="card">
        <div className="grid grid-cols-1 gap-2.5 md:hidden">
          {data.variants.map((v) => (
            <div key={v._id} className="p-3 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{v.size || "Standard"}</span>
                <span className={"badge" + (v.stock <= v.reorderLevel ? " low" : "")}>{v.stock}</span>
              </div>
              <div className="font-mono text-xs text-[#FAFAFA]/70">{v.sku}</div>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-white/10 tabular">
                <span>Retail: <b>{inr(v.price)}</b></span>
                <span>Wholesale: <b>{inr(v.wholesale > 0 ? v.wholesale : v.price)}</b></span>
                {showCost && <span>Buying rate: <b>{inr(v.cost)}</b></span>}
              </div>
              {(canSell || canStock || canEdit) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {canSell && (
                    <div className="flex items-center gap-1.5">
                      <button type="button" className="btn g sm" onClick={() => setQty(v._id, getQty(v._id) - 1)}>-</button>
                      <span className="w-6 text-center font-bold tabular">{getQty(v._id)}</span>
                      <button type="button" className="btn g sm" onClick={() => setQty(v._id, getQty(v._id) + 1)}>+</button>
                      <button type="button" className="btn sm" onClick={() => addToCart(v)}>Add to cart</button>
                    </div>
                  )}
                  {canStock && (
                    <button
                      type="button"
                      className="btn g sm"
                      onClick={() => { setRestockTarget(v); setRestockQty(""); setRestockCost(""); }}
                    >
                      Restock
                    </button>
                  )}
                  {canEdit && (
                    <Link href={`/products/${v._id}/edit`} className="btn g sm">
                      Edit
                    </Link>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Variant / Size</th>
                <th>SKU</th>
                <th>Retail</th>
                <th>Wholesale</th>
                {showCost && <th>Buying rate</th>}
                <th>Stock</th>
                {(canStock || canEdit) && <th></th>}
              </tr>
            </thead>
            <tbody>
              {data.variants.map((v) => (
                <tr key={v._id}>
                  <td className="font-semibold">{v.size || "Standard"}</td>
                  <td className="font-mono text-xs text-[#FAFAFA]/70">{v.sku}</td>
                  <td className="tabular font-bold">{inr(v.price)}</td>
                  <td className="tabular">
                    {inr(v.wholesale > 0 ? v.wholesale : v.price)}
                  </td>
                  {showCost && <td className="tabular text-[#FAFAFA]/70">{inr(v.cost)}</td>}
                  <td>
                    <span className={"badge" + (v.stock <= v.reorderLevel ? " low" : "")}>
                      {v.stock}
                    </span>
                  </td>
                  {(canSell || canStock || canEdit) && (
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {canSell && (
                          <div className="flex items-center gap-1">
                            <button type="button" className="btn g sm" onClick={() => setQty(v._id, getQty(v._id) - 1)}>-</button>
                            <span className="w-6 text-center font-bold tabular">{getQty(v._id)}</span>
                            <button type="button" className="btn g sm" onClick={() => setQty(v._id, getQty(v._id) + 1)}>+</button>
                            <button type="button" className="btn sm" onClick={() => addToCart(v)}>Add to cart</button>
                          </div>
                        )}
                        {canStock && (
                          <button
                            type="button"
                            className="btn g sm"
                            onClick={() => { setRestockTarget(v); setRestockQty(""); setRestockCost(""); }}
                          >
                            Restock
                          </button>
                        )}
                        {canEdit && (
                          <Link href={`/products/${v._id}/edit`} className="btn g sm">
                            Edit
                          </Link>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {restockTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
          onClick={() => setRestockTarget(null)}
        >
          <form
            onSubmit={submitRestock}
            onClick={(e) => e.stopPropagation()}
            className="glass w-full md:max-w-sm rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] grid gap-3"
          >
            <h3 className="font-display font-bold text-lg m-0">
              Restock · {restockTarget.size || restockTarget.name}
            </h3>
            <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/80">
              Quantity to add
              <input
                type="number"
                inputMode="numeric"
                min="1"
                required
                placeholder="0"
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/80">
              Buying rate (optional)
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder="Optional"
                value={restockCost}
                onChange={(e) => setRestockCost(e.target.value)}
              />
            </label>
            <div className="flex gap-2">
              <button type="button" className="btn g flex-1" onClick={() => setRestockTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="btn flex-1">
                Save Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function ItemPage() {
  return (
    <Suspense fallback={<div className="card">Loading item…</div>}>
      <ItemContent />
    </Suspense>
  );
}
