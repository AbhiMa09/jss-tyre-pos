import fs from "fs";
import mongoose from "mongoose";

fs.readFileSync(".env", "utf8")
  .split("\n")
  .forEach((l) => {
    const [k, ...v] = l.split("=");
    if (k) process.env[k.trim()] = v.join("=").trim();
  });

const u = new URL(process.env.MONGODB_URI);
console.log("DB Host:", u.host, "DB Name:", u.pathname.replace("/", ""));

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection;
const masters = await db.collection("products").distinct("master");
console.log("DB distinct masters:", masters.sort());

const cust = await db.collection("customers").findOne({ name: "QA Test Garage" });
if (cust) {
  const sRes = await db.collection("sales").deleteMany({ customer: cust._id });
  const dRes = await db.collection("duepayments").deleteMany({ customer: cust._id });
  const cRes = await db.collection("customers").deleteOne({ _id: cust._id });
  console.log("Cleaned QA customer:", cRes.deletedCount, "sales:", sRes.deletedCount, "duepayments:", dRes.deletedCount);
}
const cashRes = await db.collection("sales").deleteMany({ method: "cash", total: 900 });
console.log("Cleaned QA cash sales:", cashRes.deletedCount);
const pRes = await db.collection("products").updateMany(
  { price: 500, wholesale: 450, cost: 350 },
  { $set: { stock: 0, price: 0, wholesale: 0, cost: 0 } }
);
console.log("Reset stocked QA products:", pRes.modifiedCount);
await mongoose.disconnect();
