import db from "@/lib/db";
import { Product } from "@/lib/models";
import { guard } from "@/lib/rbac";
import { masterIndex } from "@/lib/masters";

export async function GET(req) {
  const { err } = await guard("products.read");
  if (err) return err;
  await db();

  const master = new URL(req.url).searchParams.get("master");
  if (master) {
    const items = await Product.aggregate([
      { $match: { master } },
      {
        $group: {
          _id: { brand: "$brand", name: "$name" },
          variants: { $sum: 1 },
          stock: { $sum: "$stock" },
          image: { $first: "$image" },
          minPrice: { $min: "$price" },
          maxPrice: { $max: "$price" },
        },
      },
    ]);
    items.sort(
      (a, b) =>
        (a._id.brand || "").localeCompare(b._id.brand || "") ||
        (a._id.name || "").localeCompare(b._id.name || "", undefined, { numeric: true })
    );
    return Response.json(
      items.map((x) => ({
        brand: x._id.brand,
        name: x._id.name,
        variants: x.variants,
        stock: x.stock,
        image: x.image,
        minPrice: x.minPrice,
        maxPrice: x.maxPrice,
      }))
    );
  }

  const sections = await Product.aggregate([
    {
      $group: {
        _id: "$master",
        variants: { $sum: 1 },
        stock: { $sum: "$stock" },
      },
    },
  ]);
  sections.sort(
    (a, b) => masterIndex(a._id) - masterIndex(b._id) || (a._id || "").localeCompare(b._id || "")
  );
  return Response.json(
    sections.map((s) => ({
      master: s._id || "Other",
      variants: s.variants,
      stock: s.stock,
    }))
  );
}
