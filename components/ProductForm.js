"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, useMe, useToast } from "@/components/Shell";
import { MASTER_ORDER } from "@/lib/masters";
import { ArrowLeft, Image as ImageIcon, Upload } from "lucide-react";

const SKU_PREFIX = { "Tubeless Kit": "TLK" };

export default function ProductForm({ id }) {
  const router = useRouter();
  const me = useMe();
  const toast = useToast();
  const isOwner = me?.role === "owner";
  const showCost = me && ["owner", "manager"].includes(me.role);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [uploading, setUploading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [customMaster, setCustomMaster] = useState(false);
  const [f, setF] = useState({
    sku: "",
    master: MASTER_ORDER[0],
    brand: "",
    name: "",
    size: "",
    price: "",
    wholesale: "",
    cost: "",
    stock: "0",
    reorderLevel: "4",
    image: "",
  });

  useEffect(() => {
    api("/api/settings/rename")
      .then((d) => setCompanies(d.brands || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    api(`/api/products/${id}`)
      .then((p) => {
        if (p.master && !MASTER_ORDER.includes(p.master)) setCustomMaster(true);
        setF({
          sku: p.sku || "",
          master: p.master || MASTER_ORDER[0],
          brand: p.brand || "",
          name: p.name || "",
          size: p.size || "",
          price: String(p.price ?? ""),
          wholesale: String(p.wholesale ?? ""),
          cost: String(p.cost ?? ""),
          stock: String(p.stock ?? 0),
          reorderLevel: String(p.reorderLevel ?? 4),
          image: p.image || "",
        });
      })
      .catch((e) => toast(e.message, 1))
      .finally(() => setLoading(false));
  }, [id, toast]);

  useEffect(() => {
    if (id || !f.master || f.sku) return;
    let cancel = false;
    api(`/api/products?nextSku=1&master=${encodeURIComponent(f.master)}`)
      .then((d) => {
        if (!cancel && d?.sku) setF((prev) => (prev.sku ? prev : { ...prev, sku: d.sku }));
      })
      .catch(() => {});
    return () => { cancel = true; };
  }, [id, f.master, f.sku]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Upload failed");
      setF((prev) => ({ ...prev, image: j.url }));
      toast("Photo uploaded");
    } catch (err) {
      toast(err.message, 1);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (Number(f.price) < 0 || Number(f.wholesale) < 0 || Number(f.stock) < 0) {
      return toast("Numbers cannot be negative", 1);
    }
    setSaving(true);
    try {
      const body = {
        sku: f.sku.trim(),
        master: f.master.trim(),
        brand: f.brand.trim() || "General",
        name: f.name.trim(),
        size: f.size.trim(),
        price: Number(f.price || 0),
        wholesale: Number(f.wholesale || 0),
        stock: Number(f.stock || 0),
        reorderLevel: Number(f.reorderLevel || 4),
        image: f.image,
      };
      if (showCost) body.cost = Number(f.cost || 0);

      if (id) {
        await api(`/api/products/${id}`, body, "PATCH");
        toast("Product updated");
      } else {
        await api("/api/products", body, "POST");
        toast("Product added");
      }
      router.push("/products");
    } catch (err) {
      toast(err.message, 1);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="card p-6 text-sm text-[#FAFAFA]/70">Loading product…</div>;

  return (
    <div className="max-w-2xl mx-auto grid gap-4">
      <div className="flex items-center gap-3">
        <Link
          href="/products"
          className="w-12 h-12 rounded-2xl glass flex items-center justify-center"
          aria-label="Back to Products"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h2 className="font-display font-bold text-2xl m-0">
          {id ? "Edit Product" : "Add Product"}
        </h2>
      </div>

      <form onSubmit={submit} className="card grid gap-3.5">
        <div className="flex items-center gap-4">
          {f.image && !f.image.includes("placehold.co") ? (
            <img
              src={f.image}
              alt=""
              className="w-20 h-20 rounded-2xl object-cover bg-[#232329] border border-white/15"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-[#FAFAFA]/60">
              <ImageIcon className="w-8 h-8" />
            </div>
          )}
          <label className="btn g cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{uploading ? "Uploading…" : "Upload Photo"}</span>
            <input type="file" accept="image/*" className="hidden" onChange={onFile} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Section (Master)
            {customMaster ? (
              <input
                required
                placeholder="New section name"
                value={f.master}
                onChange={(e) => setF({ ...f, master: e.target.value })}
              />
            ) : (
              <select
                value={f.master}
                onChange={(e) => {
                  if (e.target.value === "__new__") {
                    setCustomMaster(true);
                    setF({ ...f, master: "" });
                  } else {
                    setF({ ...f, master: e.target.value });
                  }
                }}
              >
                {MASTER_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                {isOwner && <option value="__new__">+ New section</option>}
              </select>
            )}
          </label>

          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Company (Brand)
            <input
              list="companies-list"
              required
              placeholder="e.g. TVS Eurogrip, A1"
              value={f.brand}
              onChange={(e) => setF({ ...f, brand: e.target.value })}
            />
            <datalist id="companies-list">
              {companies.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>

          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Item Name
            <input
              required
              placeholder="e.g. 2 Way Dye"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Variant / Size
            <input
              required
              placeholder="e.g. 90/90-12"
              value={f.size}
              onChange={(e) => setF({ ...f, size: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            SKU
            <input
              required
              placeholder="Unique SKU"
              value={f.sku}
              onChange={(e) => setF({ ...f, sku: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Retail Price (₹)
            <input
              required
              type="number"
              inputMode="numeric"
              min="0"
              value={f.price}
              onChange={(e) => setF({ ...f, price: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Wholesale Price (₹)
            <input
              type="number"
              inputMode="numeric"
              min="0"
              placeholder="0 = use retail"
              value={f.wholesale}
              onChange={(e) => setF({ ...f, wholesale: e.target.value })}
            />
          </label>
          {showCost && (
            <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
              Buying rate (₹)
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={f.cost}
                onChange={(e) => setF({ ...f, cost: e.target.value })}
              />
            </label>
          )}
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Opening Stock
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={f.stock}
              onChange={(e) => setF({ ...f, stock: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-[#FAFAFA]/75">
            Low-Stock Alert
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={f.reorderLevel}
              onChange={(e) => setF({ ...f, reorderLevel: e.target.value })}
            />
          </label>
        </div>

        <button className="btn w-full" disabled={saving}>
          {saving ? "Saving…" : id ? "Save Changes" : "Create Product"}
        </button>
      </form>
    </div>
  );
}
