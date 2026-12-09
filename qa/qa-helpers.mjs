import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

export function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (fs.existsSync(file)) {
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      for (const l of lines) {
        const trimmed = l.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const idx = trimmed.indexOf("=");
        if (idx > 0) {
          const k = trimmed.slice(0, idx).trim();
          const v = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
          if (!process.env[k]) process.env[k] = v;
        }
      }
    }
  }
}

export function getQaDbUri() {
  loadEnv();
  const uri = process.env.QA_MONGODB_URI;
  if (!uri) {
    console.error("FATAL: QA_MONGODB_URI is not set.");
    process.exit(1);
  }
  const match = uri.match(/\/([^/?]+)(\?|$)/);
  const dbName = match ? match[1] : "";
  console.log(`QA Database: ${dbName}`);
  if (!dbName.endsWith("_qa")) {
    console.error(`FATAL: Refusing to run! Database name "${dbName}" does not end with "_qa".`);
    process.exit(1);
  }
  return { uri, dbName };
}

export async function reseedQaDb(uri) {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }
  const db = mongoose.connection.db;
  const dbName = db.databaseName;
  if (!dbName.endsWith("_qa")) {
    throw new Error(`Refusing to reseed non-QA database: ${dbName}`);
  }

  // Drop all collections
  const cols = await db.listCollections().toArray();
  for (const c of cols) {
    await db.dropCollection(c.name);
  }

  // Seed users
  const U = db.collection("users");
  const hash = await bcrypt.hash("admin123", 10);
  for (const [n, r] of [
    ["Owner", "owner"],
    ["Manager", "manager"],
    ["Cashier", "cashier"],
    ["Stock", "stock"],
  ]) {
    await U.insertOne({
      name: n,
      email: `${r}@shop.com`,
      hash,
      role: r,
      extra: [],
      denied: [],
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  // Seed catalogue
  const cat = require("../scripts/catalogue.js");
  const P = db.collection("products");
  const docs = cat.map((c) => {
    const name = c.name + (c.brand !== "General" && !c.name.startsWith(c.brand) ? " · " + c.brand : "");
    return {
      ...c,
      name,
      price: 0,
      wholesale: 0,
      cost: 0,
      stock: 0,
      reorderLevel: 4,
      category: c.master,
      image: "https://placehold.co/400x400?text=" + encodeURIComponent(c.name),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  });
  await P.insertMany(docs);

  // Set realistic prices and stock on 8 test products (3 tyres, 2 tubes, 3 small items)
  const tyres = await P.find({ master: "Tyre" }).limit(3).toArray();
  const tubes = await P.find({ master: "Tube" }).limit(2).toArray();
  const smalls = await P.find({ master: { $in: ["Patch", "Solution", "Plug"] } }).limit(3).toArray();

  const testProducts = [];
  const specs = [
    // 3 tyres
    { doc: tyres[0], price: 2500, wholesale: 2200, cost: 1800, stock: 20 },
    { doc: tyres[1], price: 3000, wholesale: 2700, cost: 2100, stock: 20 },
    { doc: tyres[2], price: 5000, wholesale: 4500, cost: 3800, stock: 20 },
    // 2 tubes
    { doc: tubes[0], price: 400, wholesale: 350, cost: 250, stock: 30 },
    { doc: tubes[1], price: 500, wholesale: 450, cost: 320, stock: 30 },
    // 3 small items
    { doc: smalls[0], price: 100, wholesale: 80, cost: 50, stock: 50 },
    { doc: smalls[1], price: 150, wholesale: 120, cost: 80, stock: 50 },
    { doc: smalls[2], price: 200, wholesale: 0, cost: 110, stock: 50 }, // wholesale 0 falls back to retail
  ];

  for (const s of specs) {
    if (!s.doc) continue;
    await P.updateOne(
      { _id: s.doc._id },
      { $set: { price: s.price, wholesale: s.wholesale, cost: s.cost, stock: s.stock } }
    );
    testProducts.push({ ...s.doc, price: s.price, wholesale: s.wholesale, cost: s.cost, stock: s.stock });
  }

  return { testProducts };
}

async function fetchWithRetry(url, options, attempts = 4) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function loginAs(baseUrl, role) {
  const email = `${role}@shop.com`;
  const res = await fetchWithRetry(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "admin123" }),
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${role}: ${res.status} ${await res.text()}`);
  }
  const setCookie = res.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0];
  return cookie;
}

export async function api(baseUrl, cookie, method, pathUrl, body) {
  const opts = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
  };
  if (body !== undefined) {
    opts.body = JSON.stringify(body);
  }
  const res = await fetchWithRetry(`${baseUrl}${pathUrl}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, ok: res.ok, json, text };
}
