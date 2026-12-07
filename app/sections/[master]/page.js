"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, inr, useToast } from "@/components/Shell";
import { ArrowLeft, ChevronRight } from "lucide-react";

export default function SectionDetailPage() {
  const { master } = useParams();
  const masterName = decodeURIComponent(master || "");
  const toast = useToast();
  const [items, setItems] = useState([]);

  useEffect(() => {
    api(`/api/sections?master=${encodeURIComponent(masterName)}`)
      .then(setItems)
      .catch((e) => toast(e.message, 1));
  }, [masterName, toast]);

  return (
    <div className="max-w-4xl mx-auto grid gap-4">
      <div className="flex items-center gap-3">
        <Link
          href="/sections"
          className="w-12 h-12 rounded-2xl glass flex items-center justify-center"
          aria-label="Back to Sections"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h2 className="font-display font-bold text-2xl m-0">{masterName}</h2>
          <div className="text-xs text-[#FAFAFA]/70 tabular">{items.length} items</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {items.map((it) => (
          <Link
            key={`${it.brand}-${it.name}`}
            href={`/item?master=${encodeURIComponent(masterName)}&brand=${encodeURIComponent(
              it.brand || ""
            )}&name=${encodeURIComponent(it.name || "")}`}
            className="card flex items-center justify-between gap-3 min-h-[68px] hover:border-black/20 transition"
          >
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{it.name}</div>
              <div className="text-xs text-[#FAFAFA]/70 truncate">
                {it.brand && it.brand !== "General" ? `${it.brand} · ` : ""}
                {it.variants} {it.variants === 1 ? "variant" : "variants"}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="text-right">
                <span className="font-bold text-sm tabular block">{it.stock} in stock</span>
                {it.minPrice > 0 && (
                  <span className="text-[11px] text-[#FAFAFA]/70 tabular">
                    {it.minPrice === it.maxPrice
                      ? inr(it.minPrice)
                      : `${inr(it.minPrice)}–${inr(it.maxPrice)}`}
                  </span>
                )}
              </div>
              <ChevronRight className="w-5 h-5 text-[#FAFAFA]/70" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
