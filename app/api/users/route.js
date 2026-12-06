import bcrypt from "bcryptjs"; import db from "@/lib/db"; import { User } from "@/lib/models"; import { guard } from "@/lib/rbac";
export async function GET() { const { err } = await guard("users.read"); if (err) return err; await db(); return Response.json(await User.find().select("-hash").sort({ createdAt: 1 }).lean()); }
export async function POST(req) {
  const { err } = await guard("users.manage"); if (err) return err; await db(); const b = await req.json();
  if (!b.password || b.password.length < 6) return Response.json({ error: "Password min 6 chars" }, { status: 400 });
  try { await User.create({ name: b.name, email: b.email, role: b.role, hash: await bcrypt.hash(b.password, 10) }); return Response.json({ ok: 1 }, { status: 201 }); }
  catch (e) { return Response.json({ error: e.code === 11000 ? "Email already used" : e.message }, { status: 400 }); }
}
export async function PATCH(req) {
  const { u, err } = await guard("users.manage"); if (err) return err; await db(); const b = await req.json(), s = {};
  if (b.role) s.role = b.role; if (typeof b.active === "boolean") s.active = b.active; if (b.password) s.hash = await bcrypt.hash(b.password, 10);
  if (Array.isArray(b.extra)) s.extra = b.extra;
  if (Array.isArray(b.denied)) s.denied = b.denied;
  if (String(u._id) === b.id && (s.active === false || (s.role && s.role !== "owner"))) return Response.json({ error: "You can't lock yourself out" }, { status: 400 });
  await User.updateOne({ _id: b.id }, s); return Response.json({ ok: 1 });
}
