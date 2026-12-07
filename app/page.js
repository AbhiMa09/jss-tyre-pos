"use client";
import { useEffect, useState, useCallback } from "react";
import { api, inr, useToast } from "@/components/Shell";
import { ShoppingBag, X } from "lucide-react";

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
  const [cartOpen, setCartOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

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

  const set = (p, n) => {
    if (n > (cart[p._id]?.qty || 0) && typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.()) {
      import("@capacitor/haptics")
        .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
        .catch(() => {});
    }
    setCart((c) => {
      const x = { ...c };
      n <= 0 ? delete x[p._id] : (x[p._id] = { p, qty: Math.min(n, p.stock) });
      return x;
    });
  };

  const L = Object.values(cart);
  const totalQty = L.reduce((s, l) => s + l.qty, 0);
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
      if (typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.()) {
        import("@capacitor/haptics")
          .then(({ Haptics, NotificationType }) =>
            Haptics.notification({ type: NotificationType.Success })
          )
          .catch(() => {});
      }
      toast(
        j.due > 0
          ? `Credit sale · Paid ${inr(j.paid)} · Due ${inr(j.due)}`
          : `Sale complete · ${inr(j.total)}`
      );
      setCart({});
      setPaid("");
      setNewCust({ name: "", phone: "" });
      setAddingCust(false);
      setCartOpen(false);
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  const CartBody = (
    <>
      {!L.length && <p className="text-sm text-[#FAFAFA]/70 m-0">Tap an item to add it.</p>}
      {L.map((l) => (
        <div
          key={l.p._id}
          className="flex items-center gap-2 py-2.5 border-b border-white/15 text-sm"
        >
          <span className="flex-1 min-w-0">
            <span className="block font-semibold truncate">{l.p.name}</span>
            <small className="tabular text-[#FAFAFA]/70">{inr(pr(l.p))}</small>
          </span>
          <span className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => set(l.p, l.qty - 1)}
              className="w-9 h-9 rounded-full border border-white/20 bg-black/50 text-[#FAFAFA] font-bold"
            >
              −
            </button>
            <span className="tabular font-semibold w-6 text-center">{l.qty}</span>
            <button
              type="button"
              onClick={() => set(l.p, l.qty + 1)}
              className="w-9 h-9 rounded-full border border-white/20 bg-black/50 text-[#FAFAFA] font-bold"
            >
              +
            </button>
          </span>
          <b className="tabular">{inr(pr(l.p) * l.qty)}</b>
        </div>
      ))}

      <div className="flex items-center justify-between font-display text-2xl font-extrabold my-3 tabular">
        <span>Total</span>
        <span>{inr(total)}</span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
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
        <div className="grid gap-2.5 mb-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35">
          <label className="grid gap-1 text-xs font-semibold text-amber-200">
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
          <div className="flex justify-between text-sm font-bold text-amber-200 tabular">
            <span>Balance Due</span>
            <span>{inr(dueAmt)}</span>
          </div>

          {dueAmt > 0 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-200">Customer</span>
                <button
                  type="button"
                  className="text-xs font-bold underline text-amber-200"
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
    </>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px] lg:gap-5 lg:items-start">
      <div className="min-w-0">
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
            className="w-full sm:flex-1 sm:min-w-[200px]"
            placeholder={
              searchFocused ? "Search brand, size (e.g. 195/55), SKU" : "Search items"
            }
            value={q}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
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

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {d.items.map((p) => (
            <div
              key={p._id}
              onClick={() => p.stock && set(p, (cart[p._id]?.qty || 0) + 1)}
              className={`glass rounded-[20px] p-2.5 flex flex-col gap-1.5 cursor-pointer active:scale-[0.98] transition ${
                !p.stock ? "pointer-events-none" : ""
              }`}
            >
              {p.image && !p.image.includes("placehold.co") ? (
                <img
                  src={p.image}
                  alt=""
                  loading="lazy"
                  className={`w-full aspect-square object-cover rounded-[14px] bg-[#232329] ${!p.stock ? "opacity-50 grayscale" : ""}`}
                />
              ) : (
                <div
                  className={`w-full aspect-square rounded-[14px] p-3 flex flex-col justify-end border border-white/15 ${!p.stock ? "opacity-60" : ""}`}
                  style={{
                    background:
                      "linear-gradient(145deg, var(--theme-primary) 0%, #1C1C20 100%)",
                  }}
                >
                  {p.brand && p.brand !== "General" && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--theme-accent)] truncate mb-1">
                      {p.brand}
                    </span>
                  )}
                  <span className="font-display font-bold text-sm leading-snug text-[#FAFAFA] line-clamp-3">
                    {p.name}
                  </span>
                </div>
              )}
              <b className="text-sm leading-snug line-clamp-2">{p.size || p.name}</b>
              <small className="text-xs text-[#FAFAFA]/70 truncate">
                {p.name}{p.brand && p.brand !== "General" && !p.name.includes(p.brand) ? ` · ${p.brand}` : ""}
              </small>
              <div className="flex items-center justify-between gap-1 mt-auto pt-1">
                <b className="tabular text-sm">{inr(pr(p))}</b>
                <span className={"badge" + (p.stock <= p.reorderLevel ? " low" : "")}>
                  {p.stock ? p.stock + " left" : "Out"}
                </span>
              </div>
            </div>
          ))}
        </div>
        {!d.items.length && <p className="text-sm text-[#FAFAFA]/70 mt-4">No items found.</p>}
        <div className="top mt-4 justify-center">
          <button className="btn g" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Prev
          </button>
          <span className="tabular text-sm">
            {page} / {d.pages}
          </span>
          <button className="btn g" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>
            Next →
          </button>
        </div>
      </div>

      {/* Desktop Right Cart Column (>=1024px) */}
      <div className="hidden lg:block card sticky top-6">
        <h3 className="font-display font-bold text-lg m-0 mb-2">Current sale</h3>
        {CartBody}
      </div>

      {/* Mobile Floating Cart Bar (<1024px) */}
      {L.length > 0 && (
        <div className="lg:hidden fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-4 right-4 z-30">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="btn w-full shadow-lg justify-between px-5"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              <span>{totalQty} items</span>
            </span>
            <span className="tabular font-display font-extrabold text-base">
              {inr(total)} · Checkout
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Bottom Sheet (<1024px) */}
      {cartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/60"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="glass w-full rounded-t-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg m-0">Current sale</h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="w-12 h-12 rounded-full flex items-center justify-center bg-white/10"
                aria-label="Close cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {CartBody}
          </div>
        </div>
      )}
    </div>
  );
}
