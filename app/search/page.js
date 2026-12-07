"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { Search as SearchIcon } from "lucide-react";

const EXAMPLES = ["2 way dye", "TVS 90/90", "A1 patch"];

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
    <div className="w-full flex flex-col gap-4">
      <div className="top mb-0">
        <h2>Search</h2>
        <div className="relative flex-1 min-w-[220px]">
          <SearchIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FAFAFA]/60" />
          <input
            className="w-full pl-10"
            autoFocus
            placeholder="Search items"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setQ(ex)}
            className="chip text-xs min-h-[38px] py-1.5 px-3"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="text-xs font-semibold text-[#FAFAFA]/70 tabular">
        {d.total} {d.total === 1 ? "matching variant" : "matching variants"}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {d.items.map((p) => (
          <Link
            key={p._id}
            href={`/item?master=${encodeURIComponent(p.master || "")}&brand=${encodeURIComponent(
              p.brand || ""
            )}&name=${encodeURIComponent(p.name || "")}`}
            className="card flex items-center gap-3 min-h-[72px] hover:border-white/35 transition"
          >
            {p.image && !p.image.includes("placehold.co") ? (
              <img
                src={p.image}
                alt=""
                className="w-12 h-12 rounded-xl object-cover bg-[#232329] shrink-0"
              />
            ) : (
              <div
                className="w-12 h-12 rounded-xl p-1.5 flex items-end border border-white/15 shrink-0"
                style={{
                  background: "linear-gradient(145deg, var(--theme-primary) 0%, #1C1C20 100%)",
                }}
              >
                <span className="text-[10px] font-bold leading-tight text-[#FAFAFA] line-clamp-2">
                  {p.master}
                </span>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm truncate">{p.size || p.name}</div>
              <div className="text-xs text-[#FAFAFA]/70 truncate">
                {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""}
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
