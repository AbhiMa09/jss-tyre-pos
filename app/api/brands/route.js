import db from "@/lib/db";
import { Product } from "@/lib/models";
import { masterIndex } from "@/lib/masters";

export const dynamic = "force-dynamic";

export async function GET() {
  await db();
  const masters = await Product.distinct("master");
  return Response.json(
    masters.filter(Boolean).sort((a, b) => masterIndex(a) - masterIndex(b) || a.localeCompare(b))
  );
}
