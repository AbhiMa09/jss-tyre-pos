"use client";
import Link from "next/link";
import { useMe } from "@/components/Shell";
import {
  Layers,
  Wallet,
  BarChart3,
  Users,
  Settings,
  Package,
  Boxes,
  ClipboardList,
  ChevronRight,
} from "lucide-react";

const LINKS = [
  { href: "/sections", label: "Sections", desc: "Browse by master category", perm: "products.read", Icon: Layers },
  { href: "/dues", label: "Dues", desc: "Customers who owe the shop", perm: "dues.read", Icon: Wallet },
  { href: "/customers", label: "Customers", desc: "Repeat garage, fleet & retail customers", anyPerm: ["dues.read", "sales.create"], Icon: Users },
  { href: "/products", label: "Products", desc: "Manage catalogue & prices", perm: "products.read", Icon: Package },
  { href: "/inventory", label: "Stock", desc: "Stock in & adjustments", perm: "inventory.write", Icon: Boxes },
  { href: "/restocks", label: "Restocks", desc: "Incoming stock & cost history", perm: "reports.read", Icon: ClipboardList },
  { href: "/reports", label: "Reports", desc: "Sales & profit summaries", perm: "reports.read", Icon: BarChart3 },
  { href: "/users", label: "Users & Access", desc: "Roles & per-permission switches", perm: "users.read", Icon: Users },
  { href: "/settings", label: "Settings", desc: "Rename companies/items & updates", perm: "products.read", Icon: Settings },
];

export default function MorePage() {
  const me = useMe();
  const visible = LINKS.filter((l) => l.anyPerm ? l.anyPerm.some((perm) => me?.perms?.[perm]) : me?.perms?.[l.perm]);

  return (
    <div className="max-w-3xl mx-auto grid gap-4 pb-24 lg:pb-0">
      <div className="top">
        <h2>More</h2>
      </div>

      <div className="grid gap-2.5">
        {visible.map(({ href, label, desc, Icon }) => (
          <Link
            key={href}
            href={href}
            className="card flex items-center justify-between gap-3 min-h-[68px] hover:border-black/20 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[var(--theme-primary-container)] text-white flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-base truncate">{label}</div>
                <div className="text-xs text-[#FAFAFA]/70 truncate">{desc}</div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[#FAFAFA]/70 shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
