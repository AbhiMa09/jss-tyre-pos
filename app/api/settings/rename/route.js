import db from "@/lib/db";
import { Product } from "@/lib/models";
import { guard } from "@/lib/rbac";

export async function GET() {
  const { err } = await guard("products.read");
  if (err) return err;
  await db();
  const [brands, names] = await Promise.all([
    Product.distinct("brand"),
    Product.distinct("name"),
  ]);
  return Response.json({
    brands: brands.filter(Boolean).sort(),
    names: names.filter(Boolean).sort(),
  });
}

export async function POST(req) {
  const { err } = await guard("products.write");
  if (err) return err;
  const { field, from, to } = await req.json();
  if (!["brand", "name"].includes(field) || !from?.trim() || !to?.trim()) {
    return Response.json({ error: "Invalid rename request" }, { status: 400 });
  }
  await db();
  const res = await Product.updateMany({ [field]: from.trim() }, { $set: { [field]: to.trim() } });
  return Response.json({ updated: res.modifiedCount });
}
