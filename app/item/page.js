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
  const canEdit = me?.perms?.["products.write"];
  const canStock = me?.perms?.["inventory.write"];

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

  const restock1 = async (v) => {
    try {
      await api("/api/inventory", { id: v._id, delta: 1 });
      toast("Stock updated");
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  if (!data) return <div className="card">Loading item…</div>;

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
                {showCost && <span>Cost: <b>{inr(v.cost)}</b></span>}
              </div>
              {(canStock || canEdit) && (
                <div className="flex gap-2 pt-1">
                  {canStock && (
                    <button type="button" className="btn sm flex-1" onClick={() => restock1(v)}>
                      +1 Stock
                    </button>
                  )}
                  {canEdit && (
                    <Link href={`/products/${v._id}/edit`} className="btn g sm flex-1">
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
                {showCost && <th>Cost</th>}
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
                  {(canStock || canEdit) && (
                    <td className="whitespace-nowrap">
                      <div className="flex gap-2">
                        {canStock && (
                          <button type="button" className="btn sm" onClick={() => restock1(v)}>
                            +1 Stock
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
