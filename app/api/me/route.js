import { guard, can } from "@/lib/rbac";
export async function GET() {
  const { u, err } = await guard(); if (err) return err;
  return Response.json({ name: u.name, role: u.role, perms: Object.fromEntries(["products.read","products.write","inventory.write","sales.create","users.read","users.manage","dues.read","dues.write","reports.read"].map(p => [p, can(u, p)])) });
}
