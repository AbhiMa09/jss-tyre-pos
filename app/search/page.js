"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { Search as SearchIcon } from "lucide-react";

export default function SearchPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [d, setD] = useState({ items: [], total: 0 });

  const load = useCallback(() => {
    api(`/api/products?q=${encodeURIComponent(q)}`)
      .then(setD)
      .catch((e) => toast(e.message, 1));
  }, [q, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="max-w-4xl mx-auto grid gap-4">
      <div className="top">
        <h2>Search</h2>
        <div className="relative flex-1 min-w-[220px]">
          <SearchIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FAFAFA]/60" />
          <input
            className="w-full pl-10"
            autoFocus
            placeholder="Try '2 way dye', 'TVS 90/90', 'A1 patch'..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="text-xs font-semibold text-[#FAFAFA]/70 tabular">
        {d.total} matching variants
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {d.items.map((p) => (
          <Link
            key={p._id}
            href={`/item?master=${encodeURIComponent(p.master || "")}&brand=${encodeURIComponent(
              p.brand || ""
            )}&name=${encodeURIComponent(p.name || "")}`}
            className="card flex items-center gap-3 min-h-[72px] hover:border-black/20 transition"
          >
            <img
              src={p.image}
              alt=""
              className="w-12 h-12 rounded-xl object-cover bg-[#eef0f4] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm truncate">{p.name}</div>
              <div className="text-xs text-[#FAFAFA]/70 truncate">
                {p.master} · {p.brand} · {p.size}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-bold text-sm tabular">{inr(p.price)}</div>
              <span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>
                {p.stock} left
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
