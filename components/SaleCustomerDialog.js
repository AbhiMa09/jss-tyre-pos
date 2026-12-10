"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/components/Shell";

export default function SaleCustomerDialog({ onClose }) {
  const router = useRouter();
  const dialog = useRef(null);
  const [mode, setMode] = useState("existing");
  const [customers, setCustomers] = useState(null);
  const [query, setQuery] = useState("");
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const controller = new AbortController();
    api("/api/customers?recent=1&view=checkout", undefined, "GET", controller.signal)
      .then(setCustomers)
      .catch(e => { if (!controller.signal.aborted) setLoadError(e.message); });
    return () => { controller.abort(); element.close(); };
  }, []);

  function select(id) {
    router.push("/?customerId=" + encodeURIComponent(id));
  }

  async function create(event) {
    event.preventDefault();
    if (saving) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (!fields.name.trim()) { setError("Enter a customer name."); return; }
    setSaving(true);
    setError("");
    try {
      const customer = await api("/api/customers", fields);
      select(customer._id);
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  }

  const term = query.trim().toLowerCase();
  const matches = customers?.filter(c => c.name.toLowerCase().includes(term) || c.phone?.includes(term));
  return (
    <dialog ref={dialog} aria-labelledby="sale-customer-heading"
      onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}
      className="glass text-white w-[calc(100%-2rem)] max-w-md max-h-[85dvh] rounded-3xl p-5 overflow-y-auto backdrop:bg-black/70">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h2 id="sale-customer-heading">New sale</h2>
        <button type="button" className="btn g" disabled={saving} onClick={onClose}>Cancel</button>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {["existing", "new"].map(key => <button type="button" key={key} aria-pressed={mode === key}
          disabled={saving} className={"btn " + (mode === key ? "" : "g")} onClick={() => setMode(key)}>
          {key === "existing" ? "Existing customer" : "New customer"}
        </button>)}
      </div>
      {mode === "existing" ? <div className="grid gap-2">
        <label>Search by name or phone<input className="w-full" value={query} onChange={e => setQuery(e.target.value)} /></label>
        {loadError ? <p role="alert">{loadError}</p> : !matches ? <p role="status">Loading customers…</p> :
          matches.length === 0 ? <p>No matching customers.</p> :
          matches.slice(0, 20).map(c => <button type="button" className="btn g justify-start text-left" key={c._id} onClick={() => select(c._id)}>
            {c.name}{c.phone ? " · " + c.phone : ""}
          </button>)}
      </div> : <form className="grid gap-3" onSubmit={create}>
        <label>Customer name<input name="name" required autoComplete="name" className="w-full" /></label>
        <label>Phone (optional)<input name="phone" type="tel" autoComplete="tel" className="w-full" /></label>
        <label>Address (optional)<input name="address" autoComplete="street-address" className="w-full" /></label>
        {error && <p role="alert">{error}</p>}
        <button className="btn" disabled={saving}>{saving ? "Saving…" : "Save and select items"}</button>
      </form>}
    </dialog>
  );
}
