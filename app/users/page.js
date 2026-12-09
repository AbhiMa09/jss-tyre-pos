"use client";
import { useEffect, useState } from "react";
import { AccessDenied, api, useMe, useToast } from "@/components/Shell";

const ROLES = ["owner", "manager", "cashier", "stock"];
const ALL_PERMS = [
  ["sales.create", "Create sales"],
  ["sales.discount", "Edit price & discount"],
  ["sales.read", "View sales"],
  ["dues.read", "View dues"],
  ["dues.write", "Receive dues"],
  ["products.read", "View products"],
  ["products.write", "Edit products"],
  ["inventory.write", "Manage stock"],
  ["reports.read", "Dashboard & reports"],
  ["users.read", "View users"],
  ["users.manage", "Manage users"],
];
const ROLE_DEFAULTS = {
  owner: ALL_PERMS.map((p) => p[0]),
  manager: ["products.read", "products.write", "inventory.write", "sales.create", "sales.discount", "sales.read", "users.read", "reports.read", "dues.read", "dues.write"],
  cashier: ["products.read", "sales.create", "dues.read", "dues.write"],
  stock: ["products.read", "inventory.write"],
};

export default function Users() {
  const me = useMe();
  const toast = useToast();
  const [u, setU] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "cashier" });

  const load = () => api("/api/users").then(setU).catch((e) => toast(e.message, 1));
  useEffect(() => {
    load();
  }, []);

  if (me && (me.role === "cashier" || !me.perms?.["users.read"])) return <AccessDenied />;
  const M = me?.perms?.["users.manage"];

  const act = async (b, m) => {
    try {
      await api("/api/users", b, "PATCH");
      toast(m || "Updated");
      load();
    } catch (e) {
      toast(e.message, 1);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    try {
      await api("/api/users", f);
      toast("User added");
      setF({ name: "", email: "", password: "", role: "cashier" });
      load();
    } catch (x) {
      toast(x.message, 1);
    }
  };

  const togglePerm = (user, perm) => {
    const defaults = ROLE_DEFAULTS[user.role] || [];
    const extra = new Set(user.extra || []);
    const denied = new Set(user.denied || []);
    const isCurrentlyOn = !denied.has(perm) && (defaults.includes(perm) || extra.has(perm));

    if (isCurrentlyOn) {
      extra.delete(perm);
      if (defaults.includes(perm)) denied.add(perm);
    } else {
      denied.delete(perm);
      if (!defaults.includes(perm)) extra.add(perm);
    }
    act({ id: user._id, extra: [...extra], denied: [...denied] }, "Permissions updated");
  };

  return (
    <div className="max-w-5xl mx-auto grid gap-4">
      <div className="top">
        <h2>Users &amp; Access</h2>
      </div>

      {M && (
        <form className="card form" onSubmit={add}>
          <input placeholder="Name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input placeholder="Email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input placeholder="Password (min 6)" type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <select aria-label="New user role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <button className="btn">+ Add user</button>
        </form>
      )}

      <div className="grid gap-3">
        {u.map((x) => {
          const defaults = ROLE_DEFAULTS[x.role] || [];
          const extra = x.extra || [];
          const denied = x.denied || [];
          const isOpen = openId === x._id;

          return (
            <div key={x._id} className="card grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-base">{x.name}</div>
                  <div className="text-xs text-[#FAFAFA]/70">{x.email}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {M ? (
                    <select aria-label={`Role for ${x.name}`} value={x.role} onChange={(e) => act({ id: x._id, role: e.target.value })}>
                      {ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="badge">{x.role}</span>
                  )}
                  <span className={"badge" + (x.active ? "" : " low")}>
                    {x.active ? "Active" : "Disabled"}
                  </span>
                  {M && (
                    <>
                      <button
                        type="button"
                        className="btn g sm"
                        onClick={() => setOpenId(isOpen ? null : x._id)}
                      >
                        {isOpen ? "Hide perms" : "Permissions"}
                      </button>
                      <button
                        type="button"
                        className="btn g sm"
                        onClick={() => act({ id: x._id, active: !x.active })}
                      >
                        {x.active ? "Disable" : "Enable"}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {M && isOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-black/10">
                  {ALL_PERMS.map(([perm, label]) => {
                    const on = !denied.includes(perm) && (defaults.includes(perm) || extra.includes(perm));
                    return (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => togglePerm(x, perm)}
                        className="min-h-[48px] px-3.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between text-sm"
                      >
                        <span className="font-medium">{label}</span>
                        <span
                          className={`w-11 h-6 rounded-full p-0.5 transition ${
                            on ? "bg-[var(--theme-primary-container)]" : "bg-white/20"
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              on ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
