"use client";
import { useEffect, useState } from "react";
import { AccessDenied, api, useMe, useToast } from "@/components/Shell";
import { RefreshCw, Sparkles } from "lucide-react";

export default function SettingsPage() {
  const me = useMe();
  const toast = useToast();
  const canEdit = me?.perms?.["products.write"];
  const [lists, setLists] = useState({ brands: [], names: [] });
  const [field, setField] = useState("brand");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [updateAvailable, setUpdateAvailable] = useState(false);

  const load = () => {
    api("/api/settings/rename")
      .then(setLists)
      .catch(() => {});
  };

  useEffect(() => {
    load();
    const clientVersion = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";
    api("/api/version")
      .then((v) => {
        if (v?.version && v.version !== clientVersion) setUpdateAvailable(true);
      })
      .catch(() => {});
  }, []);

  if (me && (me.role === "cashier" || !me.perms?.["products.read"])) return <AccessDenied />;

  const rename = async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/settings/rename", { field, from, to });
      toast(`Updated ${res.updated} variants`);
      setFrom("");
      setTo("");
      load();
    } catch (err) {
      toast(err.message, 1);
    }
  };

  const options = field === "brand" ? lists.brands : lists.names;

  return (
    <div className="max-w-3xl mx-auto grid gap-4">
      <div className="top">
        <h2>Settings</h2>
      </div>

      {updateAvailable && (
        <div className="card flex items-center justify-between gap-3 bg-amber-500/15 border-amber-400/35">
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <div className="font-bold text-sm text-amber-200">New version available</div>
              <div className="text-xs text-amber-100/80">
                Refresh to load the latest JSS Enterprises POS update.
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              setUpdateAvailable(false);
              window.location.reload();
            }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Update</span>
          </button>
        </div>
      )}

      {canEdit && (
        <form onSubmit={rename} className="card grid gap-3">
          <h3 className="font-display font-bold text-base m-0">
            Edit Company or Item Name
          </h3>
          <p className="text-xs text-[#FAFAFA]/70 m-0">
            Fix spelling across all variants without touching code.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["brand", "Company (Brand)"],
              ["name", "Item Name"],
            ].map(([f, label]) => (
              <button
                key={f}
                type="button"
                className={"btn " + (field === f ? "" : "g")}
                onClick={() => {
                  setField(f);
                  setFrom("");
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <select aria-label={`Current ${field === "brand" ? "company" : "item"}`} required value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">Select current {field === "brand" ? "company" : "item"}…</option>
            {options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <input
            required
            placeholder="New spelling"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />

          <button className="btn">Rename Everywhere</button>
        </form>
      )}
    </div>
  );
}
