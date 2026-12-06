import bcrypt from "bcryptjs";
import db from "@/lib/db";
import { User } from "@/lib/models";
import { signIn, can, ROLES } from "@/lib/rbac";
export async function POST(req) {
  const { email, password } = await req.json();
  await db();
  const u = await User.findOne({ email, active: true });
  if (!u || !(await bcrypt.compare(password, u.hash))) return Response.json({ error: "bad credentials" }, { status: 401 });
  await signIn(u);
  return Response.json({ name: u.name, role: u.role, perms: Object.fromEntries(["products.write","inventory.write","sales.create"].map(p => [p, can(u, p)])) });
}
