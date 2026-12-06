"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, useToast } from "@/components/Shell";
import { ChevronRight, Layers } from "lucide-react";

export default function SectionsPage() {
  const toast = useToast();
  const [sections, setSections] = useState([]);

  useEffect(() => {
    api("/api/sections")
      .then(setSections)
      .catch((e) => toast(e.message, 1));
  }, [toast]);

  return (
    <div className="max-w-4xl mx-auto grid gap-4">
      <div className="top">
        <h2>Sections</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sections.map((s) => (
          <Link
            key={s.master}
            href={`/sections/${encodeURIComponent(s.master)}`}
            className="card flex items-center justify-between gap-3 min-h-[72px] hover:border-black/20 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[var(--theme-primary-container)] text-white flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-base truncate">{s.master}</div>
                <div className="text-xs text-[#FAFAFA]/70 tabular">
                  {s.variants} variants · {s.stock} in stock
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#FAFAFA]/70 shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
