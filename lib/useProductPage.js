"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, useToast } from "@/components/Shell";

export default function useProductPage({ q, page = 1, master = "", low = false, enabled = true }) {
  const toast = useToast();
  const [data, setData] = useState({ items: [], pages: 1, total: 0 });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const previousSearch = useRef(q);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q, page: String(page) });
    if (master) params.set("master", master);
    if (low) params.set("low", "1");
    const load = async () => {
      try {
        const result = await api(`/api/products?${params}`, undefined, "GET", controller.signal);
        if (!controller.signal.aborted) setData(result);
      } catch (error) {
        if (!controller.signal.aborted) toast(error.message, 1);
      }
    };
    const typing = q && q !== previousSearch.current;
    previousSearch.current = q;
    let timer;
    if (typing) timer = setTimeout(load, 200);
    else load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, page, master, low, enabled, revision, toast]);

  return [data, refresh];
}
