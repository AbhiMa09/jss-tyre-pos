import mongoose from "mongoose";
let c = global._m || (global._m = { p: null });
export default function db() {
  if (!c.p) c.p = mongoose.connect(process.env.MONGODB_URI);
  return c.p;
}
