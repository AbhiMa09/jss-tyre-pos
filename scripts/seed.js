const mongoose = require("mongoose"), bcrypt = require("bcryptjs"), cat = require("./catalogue");
require("fs").readFileSync(".env", "utf8").split("\n").forEach(l => { const [k, ...v] = l.split("="); if (k) process.env[k] = v.join("="); });
(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const U = mongoose.connection.collection("users"), P = mongoose.connection.collection("products");
  const hash = await bcrypt.hash(process.env.SEED_PASSWORD || "admin123", 10);
  for (const [n, r] of [["Owner", "owner"], ["Manager", "manager"], ["Cashier", "cashier"], ["Stock", "stock"]])
    await U.updateOne({ email: r + "@shop.com" }, { $setOnInsert: { name: n, email: r + "@shop.com", hash, role: r, extra: [], denied: [], active: true } }, { upsert: true });
  const seen = new Set();
  for (const c of cat) {
    if (seen.has(c.sku)) throw new Error("Duplicate SKU in catalogue: " + c.sku);
    seen.add(c.sku);
  }
  let inserted = 0;
  for (const c of cat) {
    const name = c.name + (c.brand !== "General" && !c.name.startsWith(c.brand) ? " · " + c.brand : "");
    const res = await P.updateOne({ sku: c.sku }, { $setOnInsert: { ...c, name, price: 0, wholesale: 0, cost: 0, stock: 0, reorderLevel: 4, category: c.master, image: "https://placehold.co/400x400?text=" + encodeURIComponent(c.name), createdAt: new Date(), updatedAt: new Date() } }, { upsert: true });
    if (res.upsertedCount) inserted++;
  }
  const counts = await P.aggregate([{ $group: { _id: "$master", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray();
  console.log("inserted", inserted, "of", cat.length, "| db total:", await P.countDocuments());
  console.log("per master:", Object.fromEntries(counts.map(x => [x._id, x.count])));
  process.exit(0);
})();
