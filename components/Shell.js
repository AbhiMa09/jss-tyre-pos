"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  LayoutDashboard,
  Search,
  Wallet,
  MoreHorizontal,
  Layers,
  Package,
  Boxes,
  ClipboardList,
  BarChart3,
  Users,
  Settings,
  Palette,
  LogOut,
  Check,
  X,
  Eye,
  EyeOff,
} from "lucide-react";

const C = createContext({});
export const useMe = () => useContext(C).me;
export const useToast = () => useContext(C).toast;
export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export function AccessDenied() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="card w-full max-w-md text-center grid gap-3">
        <h2 className="m-0">Access denied</h2>
        <p className="m-0 text-sm text-[#FAFAFA]/75">You do not have permission to view this page</p>
        <Link href="/" className="btn mx-auto">Back to Sell</Link>
      </div>
    </div>
  );
}
export const api = async (url, body, method = "POST", signal) => {
  const r = await fetch(
    url,
    body === undefined
      ? { signal }
      : { method, signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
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

const SIDEBAR_NAV = [
  { href: "/dashboard", label: "Dashboard", perm: "reports.read", Icon: LayoutDashboard },
  { href: "/", label: "Sell", perm: "sales.create", Icon: ShoppingBag },
  { href: "/search", label: "Search", perm: "products.read", Icon: Search },
  { href: "/products", label: "Products", perm: "products.read", Icon: Package },
  { href: "/sections", label: "Sections", perm: "products.read", Icon: Layers },
  { href: "/inventory", label: "Stock", perm: "inventory.write", Icon: Boxes },
  { href: "/restocks", label: "Restocks", perm: "reports.read", Icon: ClipboardList },
  { href: "/customers", label: "Customers", anyPerm: ["dues.read", "sales.create"], Icon: Users },
  { href: "/dues", label: "Dues", perm: "dues.read", Icon: Wallet },
  { href: "/reports", label: "Reports", perm: "reports.read", Icon: BarChart3 },
  { href: "/users", label: "Users", perm: "users.read", Icon: Users },
  { href: "/settings", label: "Settings", perm: "products.read", Icon: Settings },
];

const BOTTOM_NAV = [
  { href: "/dashboard", label: "Dashboard", perm: "reports.read", Icon: LayoutDashboard },
  { href: "/", label: "Sell", perm: "sales.create", Icon: ShoppingBag },
  { href: "/search", label: "Search", perm: "products.read", Icon: Search },
  { href: "/dues", label: "Dues", perm: "dues.read", Icon: Wallet },
  { href: "/more", label: "More", perm: "products.read", Icon: MoreHorizontal },
];

function LogoChip({ size = "sm" }) {
  return (
    <div className={`bg-white/95 rounded-lg flex items-center ${size === "lg" ? "px-3 py-2" : "px-2 py-1"}`}>
      <img
        src="/logo.png"
        alt="JSS Enterprises"
        className={`${size === "lg" ? "h-12" : "h-8"} w-auto object-contain`}
      />
    </div>
  );
}

export default function Shell({ children }) {
  const [me, setMe] = useState(undefined);
  const [loadErr, setLoadErr] = useState(false);
  const [t, setT] = useState(null);
  const [f, setF] = useState({ email: "", password: "" });
  const [showPw, setShowPw] = useState(false);
  const [theme, setTheme] = useState("jss-red");
  const [reduceTx, setReduceTx] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const path = usePathname();

  const toast = useCallback((m, bad) => {
    setT({ m, bad });
    setTimeout(() => setT(null), 2800);
  }, []);

  const load = useCallback(() => {
    setLoadErr(false);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    fetch("/api/me", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setMe(d))
      .catch((err) => {
        if (err === 401) setMe(null);
        else setLoadErr(true);
      })
      .finally(() => clearTimeout(timer));
  }, []);

  useEffect(() => {
    load();
    const savedTheme = localStorage.getItem("jss-theme") || "jss-red";
    const savedTx = localStorage.getItem("jss-reduce-transparency") === "true";
    setTheme(savedTheme);
    setReduceTx(savedTx);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (window.Capacitor?.isNativePlatform?.()) {
      import("@capacitor/status-bar")
        .then(({ StatusBar, Style }) => {
          StatusBar.setOverlaysWebView({ overlay: true });
          StatusBar.setStyle({ style: Style.Dark });
        })
        .catch(() => {});
      import("@capacitor/app")
        .then(({ App }) => {
          App.addListener("backButton", ({ canGoBack }) => {
            if (canGoBack) window.history.back();
            else App.exitApp();
          });
        })
        .catch(() => {});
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/60 p-0 md:p-4"
      onClick={() => setThemeOpen(false)}
    >
      <div
        className="glass w-full md:max-w-sm rounded-t-[28px] md:rounded-[28px] p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] text-[#FAFAFA]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-lg m-0">Appearance</h3>
          <button
            type="button"
            onClick={() => setThemeOpen(false)}
            className="w-12 h-12 rounded-full flex items-center justify-center bg-white/10"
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
                    ? "bg-white/15 border-white/40 font-semibold"
                    : "bg-white/5 border-white/10"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className="w-6 h-6 rounded-full border border-white/20 flex items-center justify-center"
                    style={{ background: th.swatch }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: th.accent }} />
                  </span>
                  <span>{th.label}</span>
                </span>
                {active && <Check className="w-5 h-5 text-[var(--theme-accent)]" />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setReduceTx((v) => !v)}
          aria-pressed={reduceTx}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between"
        >
          <span className="text-left">
            <div className="font-semibold text-sm">Reduce transparency</div>
            <div className="text-xs text-white/65">Faster on budget Android devices</div>
          </span>
          <span
            className={`w-12 h-7 rounded-full p-1 transition ${
              reduceTx ? "bg-[var(--theme-primary-container)]" : "bg-white/20"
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

  if (me === undefined) {
    return (
      <div className="min-h-dvh w-full flex flex-col items-center justify-center px-4">
        <div className="glass rounded-[28px] p-6 max-w-sm w-full flex flex-col items-center gap-4 text-center">
          <LogoChip size="lg" />
          {loadErr ? (
            <>
              <p className="text-sm text-amber-200 m-0">
                Could not connect to JSS POS. Check your connection.
              </p>
              <button type="button" className="btn w-full" onClick={load}>
                Retry
              </button>
            </>
          ) : (
            <p className="text-sm text-[#FAFAFA]/80 m-0">Loading JSS Enterprises POS…</p>
          )}
        </div>
      </div>
    );
  }
  const T = t && <div className={"toast" + (t.bad ? " bad" : "")}>{t.m}</div>;

  if (!me) {
    return (
      <div className="min-h-dvh w-full flex flex-col justify-center items-center px-4 py-8">
        <button
          type="button"
          onClick={() => setThemeOpen(true)}
          className="fixed top-[calc(14px+env(safe-area-inset-top,0px))] right-4 min-h-[48px] px-4 rounded-full glass flex items-center gap-2 text-sm font-semibold text-[#FAFAFA]"
        >
          <Palette className="w-4 h-4" />
          <span>Theme</span>
        </button>

        <main className="glass w-full max-w-[412px] rounded-[28px] p-6 flex flex-col gap-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <LogoChip size="lg" />
            <div className="flex flex-col gap-1">
              <h1 className="font-display font-bold text-[28px] leading-[34px] tracking-tight m-0 text-[#FAFAFA]">
                Shop Sign In
              </h1>
              <p className="text-sm text-[#FAFAFA]/80 m-0">
                Tyre &amp; puncture-materials counter
              </p>
            </div>
          </div>

          <form className="flex flex-col gap-4" onSubmit={login}>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-[#FAFAFA]">Email</span>
              <input
                type="email"
                required
                placeholder="owner@shop.com"
                onChange={(e) => setF({ ...f, email: e.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-[#FAFAFA]">Password</span>
              <div className="relative flex items-center">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  className="w-full pr-14"
                  onChange={(e) => setF({ ...f, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-1 w-12 h-12 flex items-center justify-center rounded-full text-[#FAFAFA]/80"
                >
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              className="w-full min-h-[52px] px-6 py-3 rounded-full bg-[var(--theme-primary-container)] text-white border border-white/25 font-semibold text-base shadow-md active:scale-[0.98] transition-transform"
            >
              Sign in
            </button>
          </form>
        </main>
        {T}
        {ThemeSheet}
      </div>
    );
  }

  const hasNavPermission = (n) => n.anyPerm ? n.anyPerm.some((perm) => me.perms?.[perm]) : me.perms?.[n.perm];
  const sideNav = SIDEBAR_NAV.filter(hasNavPermission);
  const botNav = BOTTOM_NAV.filter((n) => me.perms?.[n.perm]);

  return (
    <C.Provider value={{ me, toast }}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[72px_1fr] xl:grid-cols-[248px_1fr]">
        {/* Desktop Sidebar (72px rail at 1024-1279px, 248px at >=1280px) */}
        <aside className="hidden lg:flex flex-col gap-2 p-2 xl:p-4 sticky top-0 h-dvh glass-strong border-r border-white/15">
          <div className="flex items-center justify-center xl:justify-between mb-3">
            <LogoChip />
            <span className="hidden xl:inline-block px-2.5 py-1 rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] text-xs font-bold capitalize">
              {me.role}
            </span>
          </div>
          <nav tabIndex={0} className="flex flex-col gap-1 flex-1 overflow-y-auto items-center xl:items-stretch">
            {sideNav.map(({ href, label, Icon }) => {
              const active = path === href;
              return (
                <Link
                  key={href}
                  href={href}
                  title={label}
                  aria-label={label}
                  className={`min-h-[48px] w-12 xl:w-full xl:px-3.5 rounded-full flex items-center justify-center xl:justify-start gap-3 font-semibold text-sm transition ${
                    active
                      ? "bg-[var(--theme-primary-container)] text-white shadow-sm border border-white/20"
                      : "text-[#FAFAFA]/85 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span className="sr-only xl:not-sr-only">{label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setThemeOpen(true)}
            title="Theme"
            className="min-h-[48px] w-12 xl:w-full mx-auto xl:px-3.5 rounded-full bg-white/10 border border-white/15 flex items-center justify-center xl:justify-start gap-3 text-sm font-semibold text-[#FAFAFA]"
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline">Theme</span>
          </button>

          <div className="rounded-2xl bg-white/10 border border-white/15 p-2 xl:p-3 flex items-center justify-center xl:justify-between gap-2">
            <div className="hidden xl:block min-w-0">
              <div className="font-semibold text-sm truncate text-[#FAFAFA]">{me.name}</div>
              <div className="text-xs text-[#FAFAFA]/65 capitalize">{me.role}</div>
            </div>
            <button
              type="button"
              onClick={out}
              className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 text-[#FAFAFA]"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </aside>

        {/* Mobile Frosted Top Header (<1024px) */}
        <header className="lg:hidden sticky top-0 z-30 glass-strong border-b border-white/15 px-4 py-2.5 pt-[calc(10px+env(safe-area-inset-top,0px))] flex items-center justify-between gap-3">
          <LogoChip />
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] text-xs font-bold capitalize">
              {me.role}
            </span>
            <button
              type="button"
              onClick={() => setThemeOpen(true)}
              className="w-11 h-11 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-[#FAFAFA]"
              aria-label="Theme"
            >
              <Palette className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={out}
              className="w-11 h-11 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-[#FAFAFA]"
              aria-label="Sign out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="w-full max-w-screen-2xl mx-auto px-4 md:px-6 lg:px-8 py-4 lg:py-6 pb-[calc(240px+env(safe-area-inset-bottom,0px))] lg:pb-6 min-w-0">
          {children}
          <div aria-hidden="true" className="lg:hidden h-16 pointer-events-none" />
        </main>

        {/* Mobile Bottom Navigation (<1024px) */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-strong border-t border-white/15 px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] flex items-center justify-around gap-1">
          {botNav.map(({ href, label, Icon }) => {
            const active = path === href;
            return (
              <Link
                key={href}
                href={href}
                className="flex-1 min-h-[48px] py-1 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold"
              >
                <span
                  className={`w-16 h-8 rounded-full flex items-center justify-center transition ${
                    active
                      ? "bg-[var(--theme-primary-container)] text-white shadow-sm"
                      : "text-[#FAFAFA]/75"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className={active ? "text-[#FAFAFA]" : "text-[#FAFAFA]/75"}>{label}</span>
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
