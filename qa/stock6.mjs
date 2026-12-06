import fs from "fs";
import mongoose from "mongoose";

fs.readFileSync(".env", "utf8")
  .split("\n")
  .forEach((l) => {
    const [k, ...v] = l.split("=");
    if (k) process.env[k.trim()] = v.join("=").trim();
  });

await mongoose.connect(process.env.MONGODB_URI);
const P = mongoose.connection.collection("products");
for (const m of ["Tyre", "Tube", "Plug"]) {
  const docs = await P.find({ master: m }).sort({ brand: 1, size: 1 }).limit(2).toArray();
  for (const d of docs) {
    await P.updateOne(
      { _id: d._id },
      { $set: { price: 500, wholesale: 450, cost: 350, stock: 10 } }
    );
  }
}
console.log("Stocked 6 items across Tyre, Tube, Plug");
await mongoose.disconnect();
