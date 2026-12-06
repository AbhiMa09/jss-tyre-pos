import { cookies } from "next/headers";
export async function POST() { cookies().delete("t"); return Response.json({ ok: 1 }); }
