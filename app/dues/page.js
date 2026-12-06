"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api, inr, useToast } from "@/components/Shell";
import { ChevronRight, Search } from "lucide-react";

export default function DuesPage() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    api(`/api/customers?duesOnly=1&q=${encodeURIComponent(q)}`)
      .then(setList)
      .catch((e) => toast(e.message, 1))
      .finally(() => setLoading(false));
  }, [q, toast]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const totalDues = list.reduce((s, c) => s + (c.totalDue || 0), 0);

  return (
    <div className="max-w-3xl mx-auto grid gap-4">
      <div className="top">
        <h2>Dues</h2>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#FAFAFA]/70" />
          <input
            className="w-full pl-10"
            placeholder="Search customer name or phone"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="card flex items-center justify-between bg-amber-500/15 border-amber-400/35">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-200">
            Total Outstanding Dues
          </div>
          <div className="font-display font-extrabold text-3xl text-amber-200 tabular mt-0.5">
            {inr(totalDues)}
          </div>
        </div>
        <span className="badge low">{list.length} customers</span>
      </div>

      <div className="grid gap-2.5">
        {!loading && list.length === 0 && (
          <div className="card text-center py-8 text-[#FAFAFA]/70">
            No customers currently owe the shop.
          </div>
        )}
        {list.map((c) => (
          <Link
            key={c._id}
            href={`/dues/${c._id}`}
            className="card flex items-center justify-between gap-3 min-h-[64px] hover:border-amber-400 transition"
          >
            <div className="min-w-0">
              <div className="font-bold text-base truncate">{c.name}</div>
              <div className="text-xs text-[#FAFAFA]/70">{c.phone || "No phone"}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-lg text-amber-300 tabular">
                {inr(c.totalDue)}
              </span>
              <ChevronRight className="w-5 h-5 text-[#FAFAFA]/70" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
