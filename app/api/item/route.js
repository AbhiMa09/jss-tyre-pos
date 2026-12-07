import db from "@/lib/db";
import { Product } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET(req) {
  const { u, err } = await guard("products.read");
  if (err) return err;
  await db();

  const sp = new URL(req.url).searchParams;
  const master = sp.get("master") || "";
  const brand = sp.get("brand") || "";
  const name = sp.get("name") || "";

  const variants = await Product.find({ master, brand, name }).lean();
  variants.sort((a, b) => (a.size || "").localeCompare(b.size || "", undefined, { numeric: true }));
  if (!["owner", "manager"].includes(u.role)) {
    variants.forEach((v) => delete v.cost);
  }
  return Response.json({ master, brand, name, variants });
}
