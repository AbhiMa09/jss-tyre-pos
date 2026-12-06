import db from "@/lib/db"; import { Product } from "@/lib/models"; import { guard } from "@/lib/rbac";
export async function GET() { const { err } = await guard("products.read"); if (err) return err; await db(); return Response.json((await Product.distinct("master")).sort()); }
