"use client";
import { useEffect, useRef, useState } from "react";
import useProductPage from "@/lib/useProductPage";
import { useSearchParams } from "next/navigation";
import { api, inr, useMe, useToast } from "@/components/Shell";
import { Pencil, ShoppingBag, X } from "lucide-react";

export default function POS() {
  const searchParams = useSearchParams();
  const me = useMe();
  const toast = useToast();
  const canDiscount = me && (["owner", "manager"].includes(me.role) || me.perms?.["sales.discount"]);
  const isMgr = me && ["owner", "manager"].includes(me.role);
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [brands, setBrands] = useState([]);
  const [page, setPage] = useState(1);
  const [d, refreshProducts] = useProductPage({ q, page, master: brand });
  const [cart, setCart] = useState({});
  const [pay, setPay] = useState("cash");
  const [mode, setMode] = useState("wholesale");
  const [paid, setPaid] = useState("");
  const initialCustomer = useRef(searchParams.get("customerId") || "");
  const [pendingCustomer, setPendingCustomer] = useState(Boolean(initialCustomer.current));
  const [customerError, setCustomerError] = useState("");
  const [custType, setCustType] = useState(pendingCustomer ? "existing" : "walkin");
  const [custSearch, setCustSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [newCust, setNewCust] = useState({ name: "", phone: "", address: "" });
  const [dueDate, setDueDate] = useState("");
  const [reminderDate, setReminderDate] = useState("");
  const [discount, setDiscount] = useState("");
  const [discountType, setDiscountType] = useState("amt");
  const [editingPriceId, setEditingPriceId] = useState("");
  const [charging, setCharging] = useState(false);
  const [reqId, setReqId] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);


  const pr = (p) => (mode === "wholesale" ? (p.wholesale > 0 ? p.wholesale : p.price) : p.price);

  useEffect(() => {
    api("/api/brands").then(setBrands).catch(() => {});
  }, []);

  useEffect(() => {
    if (custType === "existing") {
      const controller = new AbortController();
      api("/api/customers?recent=1&view=checkout", undefined, "GET", controller.signal).then(list => {
        setCustomers(list);
        if (!initialCustomer.current) return;
        const selected = list.find(c => c._id === initialCustomer.current);
        if (!selected) { setCustomerError("Customer could not be found."); return; }
        setCustomerId(selected._id);
        setMode(selected.preferredPriceList === "wholesale" ? "wholesale" : "retail");
        initialCustomer.current = "";
        setPendingCustomer(false);
        window.history.replaceState(null, "", "/");
      }).catch(e => { if (!controller.signal.aborted) { setCustomerError(e.message); toast(e.message, 1); } });
      return () => controller.abort();
    }
  }, [custType, toast]);

  const istToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const addDaysIst = (dStr, n) => {
    const [y, m, d] = dStr.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  };

  const set = (p, n) => {
    if (n > (cart[p._id]?.qty || 0) && typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.()) {
      import("@capacitor/haptics")
        .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
        .catch(() => {});
    }
    const nextQty = Math.min(Math.max(0, Math.trunc(Number(n) || 0)), p.stock);
    setCart((c) => {
      const x = { ...c };
      nextQty <= 0
        ? delete x[p._id]
        : (x[p._id] = { ...x[p._id], p, qty: nextQty, priceList: x[p._id]?.priceList || mode });
      return x;
    });
  };

  const lineList = (l) => l.priceList || mode;
  const lineListPrice = (l) => {
    const k = lineList(l);
    return k === "wholesale" ? (l.p.wholesale > 0 ? l.p.wholesale : l.p.price) : l.p.price;
  };
  const linePrice = (l) => (l.customPrice !== undefined ? l.customPrice : lineListPrice(l));
  const L = Object.values(cart);
  const totalQty = L.reduce((s, l) => s + l.qty, 0);
  const subtotal = L.reduce((s, l) => s + linePrice(l) * l.qty, 0);
  const discRaw = Number(discount || 0);
  const discountAmt = discountType === "pct"
    ? Math.round(subtotal * (Math.max(0, Math.min(100, discRaw)) / 100))
    : Math.max(0, Math.min(subtotal, discRaw));
  const total = Math.max(0, subtotal - discountAmt);
  const paidNum = paid === "" ? total : Number(paid);
  const paidValid = !Number.isNaN(paidNum) && paidNum >= 0 && paidNum <= total;
  const paidAmt = paidValid ? paidNum : 0;
  const dueAmt = Math.max(0, total - paidAmt);
  const effDueDate = dueDate || addDaysIst(istToday(), 7);
  const effRemDate = reminderDate || addDaysIst(effDueDate, -1);

  const go = async () => {
    if (charging) return;
    if (!paidValid) return toast("Paid amount must be between 0 and total", 1);
    if (dueAmt > 0) {
      if (custType === "walkin") return toast("Select Existing or New customer when balance is due", 1);
      if (custType === "existing" && !customerId) return toast("Select a customer", 1);
      if (custType === "new") {
        if (!newCust.name.trim()) return toast("Enter customer name", 1);
      }
      if (effRemDate > effDueDate) return toast("Reminder date cannot be after due date", 1);
    }
    const idemp = reqId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setReqId(idemp);
    setCharging(true);
    try {
      const body = {
        items: L.map((l) => ({
          id: l.p._id,
          name: l.p.name,
          qty: l.qty,
          priceList: lineList(l),
          ...(l.customPrice !== undefined ? { price: l.customPrice } : {}),
        })),
        method: pay,
        type: mode,
        paid: paidAmt,
        discount: discountAmt,
        discountType: "amt",
        requestId: idemp,
      };
      if (custType === "existing" && customerId) body.customerId = customerId;
      if (custType === "new" && newCust.name.trim()) body.newCustomer = newCust;
      if (dueAmt > 0) {
        body.dueDate = effDueDate;
        body.reminderDate = effRemDate;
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
        (j.billNumber ? `${j.billNumber} · ` : "") +
          (j.due > 0
            ? `Sale saved · Paid ${inr(j.paid)} · Due ${inr(j.due)}`
            : `Sale complete · ${inr(j.total)}`)
      );
      setCart({});
      setPaid("");
      setDiscount("");
      setEditingPriceId("");
      setCustType("walkin");
      setCustomerId("");
      setCustSearch("");
      setNewCust({ name: "", phone: "", address: "" });
      setDueDate("");
      setReminderDate("");
      setReqId("");
      setCartOpen(false);
      refreshProducts();
    } catch (e) {
      toast(e.message, 1);
    } finally {
      setCharging(false);
    }
  };

  const CartBody = (
    <>
      {!L.length && <p className="text-sm text-[#FAFAFA]/70 m-0">Tap an item to add it.</p>}
      {L.map((l) => {
        const listK = lineList(l);
        const listP = lineListPrice(l);
        const curP = linePrice(l);
        const changed = curP !== listP;
        const pct = listP > 0 ? Math.round(((curP - listP) / listP) * 100) : 0;
        const belowCost = isMgr && l.p.cost > 0 && curP < l.p.cost;
        return (
        <div
          key={l.p._id}
          className="grid gap-1.5 py-2.5 border-b border-white/15 text-sm"
        >
          <div className="flex items-center gap-2">
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5">
                <span className="font-semibold truncate">{l.p.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCart((c) => ({
                      ...c,
                      [l.p._id]: { ...c[l.p._id], priceList: listK === "wholesale" ? "retail" : "wholesale" },
                    }))
                  }}
                  className="min-h-[44px] px-2.5 rounded-full text-[10px] font-bold bg-white/15 border border-white/20 text-[#FAFAFA] shrink-0"
                >
                  {changed ? "Custom" : listK === "wholesale" ? "Wholesale" : "Retail"}
                </button>
              </span>
              <span className="flex flex-wrap items-center gap-1.5 text-xs">
                {changed && <span className="line-through text-[#FAFAFA]/50 tabular">{inr(listP)}</span>}
                <button
                  type="button"
                  disabled={!canDiscount}
                  onClick={() => setEditingPriceId(editingPriceId === l.p._id ? "" : l.p._id)}
                  aria-label={canDiscount ? `Edit price for ${l.p.name}` : `Unit price for ${l.p.name}`}
                  className={"min-h-[44px] px-2 rounded-lg border inline-flex items-center gap-1.5 tabular " + (canDiscount ? "border-[#FFD60A]/70 text-[#FFD60A] bg-[#FFD60A]/10" : "border-white/15 text-[#FAFAFA]/70")}
                >
                  {inr(curP)}
                  {canDiscount && <Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
                {changed && (
                  <span className="text-[11px] font-bold text-amber-300 tabular">
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </span>
                )}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => set(l.p, l.qty - 1)}
                className="w-11 h-11 min-h-[44px] rounded-full border border-white/20 bg-black/50 text-[#FAFAFA] font-bold"
              >
                −
              </button>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max={l.p.stock}
                value={l.qty}
                aria-label={`Quantity for ${l.p.name}`}
                className="w-[4.25rem] min-h-[44px] px-2 text-center tabular font-semibold"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  set(l.p, Number.isFinite(next) && next > 0 ? next : 1);
                }}
              />
              <button
                type="button"
                onClick={() => set(l.p, l.qty + 1)}
                className="w-11 h-11 min-h-[44px] rounded-full border border-white/20 bg-black/50 text-[#FAFAFA] font-bold"
              >
                +
              </button>
            </span>
            <b className="tabular">{inr(curP * l.qty)}</b>
          </div>
          {editingPriceId === l.p._id && canDiscount && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                className="flex-1"
                value={l.customPrice !== undefined ? l.customPrice : listP}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value || 0));
                  setCart((c) => ({ ...c, [l.p._id]: { ...c[l.p._id], customPrice: val } }));
                }}
              />
              <button
                type="button"
                className="btn g sm"
                onClick={() => {
                  setCart((c) => {
                    const x = { ...c[l.p._id] };
                    delete x.customPrice;
                    return { ...c, [l.p._id]: x };
                  });
                  setEditingPriceId("");
                }}
              >
                Reset
              </button>
            </div>
          )}
          {belowCost && (
            <div className="text-xs font-semibold text-amber-300">
              Below cost ({inr(l.p.cost)})
            </div>
          )}
        </div>
        );
      })}

      {canDiscount && L.length > 0 && (
        <div className="grid gap-1.5 py-2 border-b border-white/15">
          <div className="flex items-center justify-between text-xs font-semibold text-[#FAFAFA]/75">
            <span>Bill discount</span>
            <div className="flex gap-1">
              {[["amt", "₹"], ["pct", "%"]].map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  className={"btn sm " + (discountType === k ? "" : "g")}
                  onClick={() => setDiscountType(k)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            placeholder={discountType === "pct" ? "Discount %" : "Discount ₹"}
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />
        </div>
      )}

      <div className="flex items-center justify-between font-display text-2xl font-extrabold my-3 tabular">
        <span>Total</span>
        <span>{inr(total)}</span>
      </div>

      {/* Customer Step */}
      {L.length > 0 && (
        <div className="grid gap-2 mb-3">
          <div className="text-xs font-semibold text-[#FAFAFA]/75">Customer</div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              ["walkin", "Walk-in"],
              ["existing", "Existing"],
              ["new", "New"],
            ].map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={"btn sm " + (custType === k ? "" : "g")}
                onClick={() => setCustType(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
          {custType === "existing" && (
            <div className="grid gap-1.5">
              <div className="flex flex-wrap gap-1.5" aria-label="Recent customers">
                {customers.slice(0, 5).map((c) => (
                  <button
                    key={c._id}
                    type="button"
                    className={"btn sm " + (customerId === String(c._id) ? "" : "g")}
                    onClick={() => {
                      setCustomerId(String(c._id));
                      if (["retail", "wholesale"].includes(c.preferredPriceList)) setMode(c.preferredPriceList);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <input
                placeholder="Search customer name or phone"
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
              />
              <select
                value={customerId}
                onChange={(e) => {
                  const next = customers.find((c) => String(c._id) === e.target.value);
                  setCustomerId(e.target.value);
                  if (next && ["retail", "wholesale"].includes(next.preferredPriceList)) setMode(next.preferredPriceList);
                }}
              >
                <option value="">Choose customer…</option>
                {customers
                  .filter((c) => {
                    const s = custSearch.trim().toLowerCase();
                    if (!s) return true;
                    return (c.name || "").toLowerCase().includes(s) || (c.phone || "").toLowerCase().includes(s);
                  })
                  .map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""} {c.totalDue > 0 ? `· Due ${inr(c.totalDue)}` : ""}
                    </option>
                  ))}
              </select>
            </div>
          )}
          {custType === "new" && (
            <div className="grid gap-1.5">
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
              <input placeholder="Address (optional)" aria-label="Address (optional)" value={newCust.address}
                onChange={(e) => setNewCust({ ...newCust, address: e.target.value })} />
            </div>
          )}
        </div>
      )}

      {/* Payment */}
      {L.length > 0 && (
        <div className="grid gap-2.5 mb-3">
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Paying now (₹)
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max={total}
              placeholder={String(total)}
              value={paid}
              onChange={(e) => setPaid(e.target.value)}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["cash", "Cash"],
              ["upi", "Online (UPI)"],
            ].map(([m, label]) => (
              <button
                key={m}
                type="button"
                className={"btn sm " + (pay === m ? "" : "g")}
                onClick={() => setPay(m)}
              >
                {label}
              </button>
            ))}
          </div>
          {dueAmt > 0 && (
            <div className="grid gap-2 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35">
              <div className="flex justify-between text-sm font-bold text-amber-200 tabular">
                <span>Balance Due</span>
                <span>{inr(dueAmt)}</span>
              </div>
              <div className="grid gap-1">
                <span className="text-xs font-semibold text-amber-200">Due date</span>
                <div className="flex flex-wrap gap-1.5">
                  {[7, 15, 30].map((d) => {
                    const val = addDaysIst(istToday(), d);
                    return (
                      <button
                        key={d}
                        type="button"
                        className={"btn sm " + (effDueDate === val ? "" : "g")}
                        onClick={() => {
                          setDueDate(val);
                          if (effRemDate > val) setReminderDate(addDaysIst(val, -1));
                        }}
                      >
                        +{d}d
                      </button>
                    );
                  })}
                </div>
                <input
                  type="date"
                  value={effDueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value);
                    if (effRemDate > e.target.value) setReminderDate(addDaysIst(e.target.value, -1));
                  }}
                />
              </div>
              <div className="grid gap-1">
                <span className="text-xs font-semibold text-amber-200">Reminder date</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    [0, "Same day"],
                    [-1, "1d before"],
                    [-3, "3d before"],
                  ].map(([off, lbl]) => {
                    const val = addDaysIst(effDueDate, off);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        className={"btn sm " + (effRemDate === val ? "" : "g")}
                        onClick={() => setReminderDate(val)}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="date"
                  max={effDueDate}
                  value={effRemDate}
                  onChange={(e) => setReminderDate(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <button className="btn w-full" disabled={!L.length || charging} onClick={go}>
        {charging
          ? "Processing…"
          : dueAmt > 0
            ? `Charge ${inr(paidAmt)} · ${inr(dueAmt)} due`
            : `Charge ${inr(total)}`}
      </button>
      {!!L.length && (
        <button className="btn g w-full mt-2" onClick={() => setCart({})}>
          Clear
        </button>
      )}
    </>
  );

  if (pendingCustomer) return <div className="card" role="status">{customerError || "Loading customer…"} {customerError && <a className="btn g" href="/dashboard">Back to Dashboard</a>}</div>;

  return (
    <div className="lg:grid lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px] lg:gap-5 lg:items-start">
      <div className="min-w-0">
        <div className="top">
          <h2>Sell</h2>
          {custType === "existing" && customerId && <span className="badge">{customers.find(c => c._id === customerId)?.name}</span>}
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

        <div className="chips no-scrollbar" tabIndex={0} role="region" aria-label="Categories">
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
              <button
                type="button"
                className="btn sm w-full mt-1"
                aria-label={`Add ${p.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (p.stock) set(p, (cart[p._id]?.qty || 0) + 1);
                }}
              >
                Add
              </button>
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
            tabIndex={0}
            aria-label="Checkout cart"
            aria-label="Checkout cart"
            tabIndex={0}
            aria-label="Checkout cart"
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
