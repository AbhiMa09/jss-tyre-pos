"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  Package,
  Boxes,
  Users,
  Wallet,
  LayoutDashboard,
  Search,
  Layers,
  BarChart3,
  Settings,
  MoreHorizontal,
  Palette,
  LogOut,
  Check,
  X,
} from "lucide-react";

const C = createContext({});
export const useMe = () => useContext(C).me;
export const useToast = () => useContext(C).toast;
export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const api = async (url, body, method = "POST") => {
  const r = await fetch(
    url,
    body === undefined
      ? {}
      : { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong");
  return j;
};

const THEMES = [
  { id: "jss-red", label: "JSS Red", swatch: "#E3000F", accent: "#FFD60A" },
  { id: "ocean-blue", label: "Ocean Blue", swatch: "#0284C7", accent: "#38BDF8" },
  { id: "emerald", label: "Emerald", swatch: "#059669", accent: "#34D399" },
  { id: "violet", label: "Violet", swatch: "#7C3AED", accent: "#C4B5FD" },
  { id: "amber", label: "Amber", swatch: "#D97706", accent: "#FDE047" },
];

const NAV = [
  { href: "/", label: "Sell", perm: "sales.create", Icon: ShoppingBag },
  { href: "/dashboard", label: "Dashboard", perm: "reports.read", Icon: LayoutDashboard },
  { href: "/search", label: "Search", perm: "products.read", Icon: Search },
  { href: "/sections", label: "Sections", perm: "products.read", Icon: Layers },
  { href: "/dues", label: "Dues", perm: "dues.read", Icon: Wallet },
  { href: "/products", label: "Products", perm: "products.read", Icon: Package },
  { href: "/inventory", label: "Stock", perm: "inventory.write", Icon: Boxes },
  { href: "/reports", label: "Reports", perm: "reports.read", Icon: BarChart3 },
  { href: "/users", label: "Users", perm: "users.read", Icon: Users },
  { href: "/settings", label: "Settings", perm: "products.read", Icon: Settings },
  { href: "/more", label: "More", perm: "products.read", Icon: MoreHorizontal },
];

function LogoChip({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white/85 px-3 py-1.5 border border-white/70 shadow-sm">
      <img
        src="/logo.png"
        alt="JSS Enterprises"
        className="w-8 h-8 rounded-xl object-contain bg-white"
      />
      {!compact && (
        <div className="leading-tight">
          <div className="font-display font-extrabold text-sm tracking-tight text-[#141416]">
            JSS Enterprises
          </div>
          <div className="text-[11px] font-medium text-[#52525B]">Tyre &amp; Puncture POS</div>
        </div>
      )}
    </div>
  );
}

export default function Shell({ children }) {
  const [me, setMe] = useState(undefined);
  const [t, setT] = useState(null);
  const [f, setF] = useState({ email: "", password: "" });
  const [theme, setTheme] = useState("jss-red");
  const [reduceTx, setReduceTx] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const path = usePathname();

  const toast = useCallback((m, bad) => {
    setT({ m, bad });
    setTimeout(() => setT(null), 2800);
  }, []);

  const load = () => api("/api/me").then(setMe).catch(() => setMe(null));

  useEffect(() => {
    load();
    const savedTheme = localStorage.getItem("jss-theme") || "jss-red";
    const savedTx = localStorage.getItem("jss-reduce-transparency") === "true";
    setTheme(savedTheme);
    setReduceTx(savedTx);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("jss-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-reduce-transparency",
      reduceTx ? "true" : "false"
    );
    localStorage.setItem("jss-reduce-transparency", String(reduceTx));
  }, [reduceTx]);

  const login = async (e) => {
    e.preventDefault();
    try {
      await api("/api/auth/login", f);
      load();
    } catch (x) {
      toast(x.message, 1);
    }
  };

  const out = async () => {
    await api("/api/auth/logout", {});
    setMe(null);
  };

  const ThemeSheet = themeOpen && (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/35 p-0 md:p-4"
      onClick={() => setThemeOpen(false)}
    >
      <div
        className="glass-strong w-full md:max-w-sm rounded-t-3xl md:rounded-3xl p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-lg m-0">Appearance</h3>
          <button
            type="button"
            onClick={() => setThemeOpen(false)}
            className="w-12 h-12 rounded-2xl flex items-center justify-center bg-black/5"
            aria-label="Close appearance"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 mb-4">
          {THEMES.map((th) => {
            const active = theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => setTheme(th.id)}
                className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-between border transition ${
                  active
                    ? "bg-white border-black/20 shadow-sm font-semibold"
                    : "bg-white/50 border-transparent"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className="w-6 h-6 rounded-full border border-black/10 flex items-center justify-center"
                    style={{ background: th.swatch }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ background: th.accent }}
                    />
                  </span>
                  <span>{th.label}</span>
                </span>
                {active && <Check className="w-5 h-5" style={{ color: th.swatch }} />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setReduceTx((v) => !v)}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-white/70 border border-black/10 flex items-center justify-between"
        >
          <span className="text-left">
            <div className="font-semibold text-sm">Reduce transparency</div>
            <div className="text-xs text-[#52525B]">Faster on budget Android devices</div>
          </span>
          <span
            className={`w-12 h-7 rounded-full p-1 transition ${
              reduceTx ? "bg-[var(--theme-primary-container)]" : "bg-black/20"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                reduceTx ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </span>
        </button>
      </div>
    </div>
  );

  if (me === undefined) return null;
  const T = t && <div className={"toast" + (t.bad ? " bad" : "")}>{t.m}</div>;

  if (!me) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 pt-[env(safe-area-inset-top,16px)] pb-[env(safe-area-inset-bottom,16px)]">
        <button
          type="button"
          onClick={() => setThemeOpen(true)}
          className="fixed top-[calc(14px+env(safe-area-inset-top,0px))] right-4 min-h-[48px] px-3.5 rounded-2xl glass flex items-center gap-2 text-sm font-semibold"
        >
          <Palette className="w-4 h-4" />
          <span>Theme</span>
        </button>

        <form
          className="glass-strong w-full max-w-sm rounded-3xl p-6 grid gap-3.5"
          onSubmit={login}
        >
          <div className="flex justify-center mb-1">
            <LogoChip />
          </div>
          <h2 className="font-display font-extrabold text-2xl text-center m-0">Sign in</h2>
          <input
            placeholder="Email"
            type="email"
            required
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
          <input
            placeholder="Password"
            type="password"
            required
            onChange={(e) => setF({ ...f, password: e.target.value })}
          />
          <button className="btn w-full">Sign in</button>
        </form>
        {T}
        {ThemeSheet}
      </div>
    );
  }

  const visibleNav = NAV.filter((n) => me.perms?.[n.perm]);

  return (
    <C.Provider value={{ me, toast }}>
      <div className="min-h-[100dvh] md:grid md:grid-cols-[248px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col gap-2 p-4 sticky top-0 h-[100dvh] glass-strong border-r border-white/60">
          <div className="mb-3">
            <LogoChip />
          </div>
          <nav className="flex flex-col gap-1.5 flex-1">
            {visibleNav.map(({ href, label, Icon }) => {
              const active = path === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`min-h-[48px] px-3.5 rounded-2xl flex items-center gap-3 font-semibold text-sm transition ${
                    active
                      ? "bg-[var(--theme-primary-container)] text-white shadow-sm"
                      : "text-[#141416] hover:bg-white/60"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setThemeOpen(true)}
            className="min-h-[48px] px-3.5 rounded-2xl bg-white/70 border border-black/10 flex items-center gap-3 text-sm font-semibold"
          >
            <Palette className="w-4 h-4" />
            <span>Theme</span>
          </button>

          <div className="rounded-2xl bg-white/70 border border-black/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate">{me.name}</div>
              <div className="text-xs text-[#52525B] capitalize">{me.role}</div>
            </div>
            <button
              type="button"
              onClick={out}
              className="w-10 h-10 rounded-xl flex items-center justify-center bg-black/5"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 glass-strong px-3 py-2 pt-[calc(8px+env(safe-area-inset-top,0px))] flex items-center justify-between gap-2">
          <LogoChip />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setThemeOpen(true)}
              className="w-12 h-12 rounded-2xl bg-white/75 border border-black/10 flex items-center justify-center"
              aria-label="Theme"
            >
              <Palette className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={out}
              className="w-12 h-12 rounded-2xl bg-white/75 border border-black/10 flex items-center justify-center"
              aria-label="Sign out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-3 md:p-6 pb-[calc(88px+env(safe-area-inset-bottom,0px))] md:pb-6 min-w-0">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-strong border-t border-white/60 px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] flex items-center justify-around gap-1">
          {visibleNav.map(({ href, label, Icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex-1 min-h-[48px] py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active
                    ? "bg-[var(--theme-primary-container)] text-white shadow-sm"
                    : "text-[#52525B]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      {T}
      {ThemeSheet}
    </C.Provider>
  );
}
