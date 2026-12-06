"use client";
import { useEffect, useState, useCallback } from "react";
import { api, inr, useToast } from "@/components/Shell";

export default function POS() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [brands, setBrands] = useState([]);
  const [page, setPage] = useState(1);
  const [d, setD] = useState({ items: [], pages: 1, total: 0 });
  const [cart, setCart] = useState({});
  const [pay, setPay] = useState("cash");
  const [mode, setMode] = useState("wholesale");
  const [paid, setPaid] = useState("");
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [newCust, setNewCust] = useState({ name: "", phone: "" });
  const [addingCust, setAddingCust] = useState(false);

  const pr = (p) => (mode === "wholesale" ? (p.wholesale > 0 ? p.wholesale : p.price) : p.price);

  useEffect(() => {
    api("/api/brands").then(setBrands).catch(() => {});
  }, []);

  useEffect(() => {
    if (pay === "credit") {
      api("/api/customers").then(setCustomers).catch(() => {});
    }
  }, [pay]);

  const load = useCallback(
    () =>
      api(`/api/products?q=${encodeURIComponent(q)}&master=${encodeURIComponent(brand)}&page=${page}`)
        .then(setD)
        .catch((e) => toast(e.message, 1)),
    [q, brand, page, toast]
  );

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const set = (p, n) =>
    setCart((c) => {
      const x = { ...c };
      n <= 0 ? delete x[p._id] : (x[p._id] = { p, qty: Math.min(n, p.stock) });
      return x;
    });

  const L = Object.values(cart);
  const total = L.reduce((s, l) => s + pr(l.p) * l.qty, 0);
  const paidAmt = pay === "credit" ? Math.max(0, Math.min(total, Number(paid || 0))) : total;
  const dueAmt = Math.max(0, total - paidAmt);

  const go = async () => {
    try {
      const body = {
        items: L.map((l) => ({ id: l.p._id, name: l.p.name, qty: l.qty })),
        method: pay,
        type: mode,
        paid: paidAmt,
      };
      if (pay === "credit" && dueAmt > 0) {
        if (addingCust) {
          if (!newCust.name.trim()) return toast("Enter customer name", 1);
          body.newCustomer = newCust;
        } else {
          if (!customerId) return toast("Select a customer for credit", 1);
          body.customerId = customerId;
        }
      }
      const j = await api("/api/sales", body);
      toast(
        j.due > 0
          ? `Credit sale · Paid ${inr(j.paid)} · Due ${inr(j.due)}`
          : `Sale complete · ${inr(j.total)}`
      );
      setCart({});
      setPaid("");
      setNewCust({ name: "", phone: "" });
      setAddingCust(false);
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  return (
    <div className="pos">
      <div>
        <div className="top">
          <h2>Sell</h2>
          {["wholesale", "retail"].map((m) => (
            <button
              key={m}
              type="button"
              className={"btn " + (mode === m ? "" : "g")}
              style={
                mode === m && m === "wholesale"
                  ? { background: "var(--theme-accent)", color: "var(--theme-accent-ink)" }
                  : undefined
              }
              onClick={() => {
                setMode(m);
                setCart({});
              }}
            >
              {m === "wholesale" ? "Wholesale" : "Retail"}
            </button>
          ))}
          <input
            style={{ flex: 2, minWidth: 200 }}
            placeholder="Search brand, size (e.g. 195/55), SKU"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="chips">
          <span
            className={"chip" + (!brand ? " on" : "")}
            onClick={() => {
              setBrand("");
              setPage(1);
            }}
          >
            All
          </span>
          {brands.map((b) => (
            <span
              key={b}
              className={"chip" + (brand === b ? " on" : "")}
              onClick={() => {
                setBrand(b);
                setPage(1);
              }}
            >
              {b}
            </span>
          ))}
        </div>

        <div className="grid">
          {d.items.map((p) => (
            <div
              key={p._id}
              className={"p" + (p.stock ? "" : " out")}
              onClick={() => set(p, (cart[p._id]?.qty || 0) + 1)}
            >
              <img src={p.image} alt="" loading="lazy" />
              <b>{p.name}</b>
              <small>
                {p.brand} · {p.size}
              </small>
              <div className="row" style={{ marginTop: 6 }}>
                <b className="tabular" style={{ margin: 0 }}>
                  {inr(pr(p))}
                </b>
                <span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>
                  {p.stock ? p.stock + " left" : "Out"}
                </span>
              </div>
            </div>
          ))}
        </div>
        {!d.items.length && <p style={{ color: "var(--mut)" }}>No items found.</p>}
        <div className="top" style={{ marginTop: 14, justifyContent: "center" }}>
          <button className="btn g" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Prev
          </button>
          <span>
            {page} / {d.pages}
          </span>
          <button className="btn g" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>
            Next →
          </button>
        </div>
      </div>

      <div className="card cart">
        <h3 className="font-display font-bold text-lg m-0 mb-2">Current sale</h3>
        {!L.length && <p style={{ color: "var(--mut)" }}>Tap an item to add it.</p>}
        {L.map((l) => (
          <div className="ci" key={l.p._id}>
            <span className="n">
              {l.p.name}
              <br />
              <small className="tabular">{inr(pr(l.p))}</small>
            </span>
            <span className="q">
              <button type="button" onClick={() => set(l.p, l.qty - 1)}>
                −
              </button>
              <span className="tabular font-semibold">{l.qty}</span>
              <button type="button" onClick={() => set(l.p, l.qty + 1)}>
                +
              </button>
            </span>
            <b className="tabular">{inr(pr(l.p) * l.qty)}</b>
          </div>
        ))}

        <div className="tot row">
          <span>Total</span>
          <span>{inr(total)}</span>
        </div>

        <div className="pay">
          {[
            ["cash", "Cash"],
            ["online", "Online"],
            ["credit", "Credit"],
          ].map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={"btn " + (pay === m ? "" : "g")}
              onClick={() => setPay(m)}
            >
              {label}
            </button>
          ))}
        </div>

        {pay === "credit" && L.length > 0 && (
          <div className="grid gap-2.5 mb-3 p-3 rounded-2xl bg-amber-50/90 border border-amber-200">
            <label className="grid gap-1 text-xs font-semibold text-amber-900">
              Part payment received (₹)
              <input
                type="number"
                inputMode="numeric"
                min="0"
                max={total}
                placeholder="0"
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
              />
            </label>
            <div className="flex justify-between text-sm font-bold text-amber-900 tabular">
              <span>Balance Due</span>
              <span>{inr(dueAmt)}</span>
            </div>

            {dueAmt > 0 && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-900">Customer</span>
                  <button
                    type="button"
                    className="text-xs font-bold underline text-amber-900"
                    onClick={() => setAddingCust((v) => !v)}
                  >
                    {addingCust ? "Select existing" : "+ New customer"}
                  </button>
                </div>

                {addingCust ? (
                  <div className="grid gap-2">
                    <input
                      placeholder="Customer name"
                      value={newCust.name}
                      onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
                    />
                    <input
                      placeholder="Phone (optional)"
                      type="tel"
                      inputMode="tel"
                      value={newCust.phone}
                      onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
                    />
                  </div>
                ) : (
                  <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                    <option value="">Choose customer…</option>
                    {customers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} {c.totalDue > 0 ? `(Due ${inr(c.totalDue)})` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>
        )}

        <button className="btn w-full" disabled={!L.length} onClick={go}>
          {pay === "credit" && dueAmt > 0 ? `Save Credit · Due ${inr(dueAmt)}` : `Charge ${inr(total)}`}
        </button>
        {!!L.length && (
          <button className="btn g w-full mt-2" onClick={() => setCart({})}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
