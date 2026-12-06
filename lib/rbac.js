import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import db from "./db";
import { User } from "./models";
const key = () => new TextEncoder().encode(process.env.JWT_SECRET);
export const ROLES = {
  owner: ["*"],
  manager: ["products.read","products.write","inventory.write","sales.create","sales.read","users.read","reports.read","dues.read","dues.write"],
  cashier: ["products.read","sales.create","dues.read","dues.write"],
  stock: ["products.read","inventory.write"]
};
export const can = (u, perm) => {
  if (u.denied?.includes(perm)) return false;
  const p = [...(ROLES[u.role] || []), ...(u.extra || [])];
  return p.includes("*") || p.includes(perm);
};
export const signIn = async (u) => {
  const t = await new SignJWT({ id: String(u._id) }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("12h").sign(key());
  cookies().set("t", t, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
};
export async function guard(perm) {
  const t = cookies().get("t")?.value;
  if (!t) return { err: Response.json({ error: "login" }, { status: 401 }) };
  try {
    const { payload } = await jwtVerify(t, key());
    await db();
    const u = await User.findById(payload.id).lean();
    if (!u || !u.active) throw 0;
    if (perm && !can(u, perm)) return { err: Response.json({ error: "forbidden" }, { status: 403 }) };
    return { u };
  } catch { return { err: Response.json({ error: "login" }, { status: 401 }) }; }
}
