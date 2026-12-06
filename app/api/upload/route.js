import crypto from "crypto";
import { guard } from "@/lib/rbac";

export async function POST(req) {
  const { err } = await guard("products.write");
  if (err) return err;

  const file = (await req.formData()).get("file");
  const okType = ["image/jpeg", "image/png", "image/webp"].includes(file?.type);
  if (!okType || file.size > 3e6) {
    return Response.json({ error: "Use JPG/PNG/WEBP under 3MB" }, { status: 400 });
  }

  const rawUrl = process.env.CLOUDINARY_URL;
  if (!rawUrl) {
    return Response.json({ error: "CLOUDINARY_URL is not configured" }, { status: 500 });
  }

  const parsed = new URL(rawUrl);
  const cloudName = parsed.hostname;
  const apiKey = decodeURIComponent(parsed.username);
  const apiSecret = decodeURIComponent(parsed.password);
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET;

  const form = new FormData();
  form.append("file", file);
  form.append("folder", "jss-tyre-pos");

  if (preset) {
    form.append("upload_preset", preset);
  } else {
    const timestamp = Math.floor(Date.now() / 1000);
    const sigStr = `folder=jss-tyre-pos&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(sigStr).digest("hex");
    form.append("api_key", apiKey);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);
  }

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  if (!res.ok) {
    return Response.json({ error: data.error?.message || "Cloudinary upload failed" }, { status: 502 });
  }

  return Response.json({ url: data.secure_url });
}
