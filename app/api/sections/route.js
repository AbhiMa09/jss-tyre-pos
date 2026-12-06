import db from "@/lib/db";
import { Product } from "@/lib/models";
import { guard } from "@/lib/rbac";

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
        },
      },
      { $sort: { "_id.brand": 1, "_id.name": 1 } },
    ]);
    return Response.json(
      items.map((x) => ({
        brand: x._id.brand,
        name: x._id.name,
        variants: x.variants,
        stock: x.stock,
        image: x.image,
        minPrice: x.minPrice,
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
    { $sort: { _id: 1 } },
  ]);
  return Response.json(
    sections.map((s) => ({
      master: s._id || "Other",
      variants: s.variants,
      stock: s.stock,
    }))
  );
}
