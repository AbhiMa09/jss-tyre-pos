import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { getQaDbUri, reseedQaDb } from "./qa-helpers.mjs";
import { runApiTests } from "./api-tests.mjs";
import { runUiTests } from "./ui-tests.mjs";

const PORT = Number(process.env.QA_PORT || 3099);
const BASE_URL = `http://localhost:${PORT}`;

function getTimestampParts() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const date = ist.toISOString().slice(0, 10);
  const hhmm = ist.toISOString().slice(11, 16).replace(":", "");
  return { date, hhmm };
}

async function waitForServer(url, timeoutMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/version`);
      if (res.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not start within ${timeoutMs}ms`);
}

function formatTable(results) {
  const lines = [];
  lines.push("| ID | What it checks | Status | Expected vs Actual |");
  lines.push("|---|---|---|---|");
  for (const r of results) {
    const details = r.status === "FAIL" ? `Expected: ${r.expected} | Actual: ${r.actual}` : "";
    lines.push(`| ${r.id} | ${r.desc} | ${r.status} | ${details.replace(/\|/g, "\\|")} |`);
  }
  return lines.join("\n");
}

async function main() {
  const { uri, dbName } = getQaDbUri();
  const { date, hhmm } = getTimestampParts();

  console.log("Reseeding QA database...");
  const { testProducts } = await reseedQaDb(uri);
  console.log(`Seeded ${testProducts.length} test products with prices/stock.`);

  console.log(`Starting QA Next.js server on port ${PORT}...`);
  const isWin = process.platform === "win32";
  const serverCommand = isWin ? (process.env.ComSpec || "cmd.exe") : "npm";
  const serverArgs = isWin
    ? ["/d", "/s", "/c", `npm.cmd exec -- next start -p ${PORT}`]
    : ["exec", "--", "next", "start", "-p", String(PORT)];
  const server = spawn(serverCommand, serverArgs, {
    env: { ...process.env, MONGODB_URI: uri },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  let serverOutput = "";
  server.stdout.on("data", (chunk) => { serverOutput += String(chunk); });
  server.stderr.on("data", (chunk) => { serverOutput += String(chunk); });

  let results = [];
  try {
    try {
      await waitForServer(BASE_URL);
    } catch (error) {
      throw new Error(`${error.message}${serverOutput ? `\n${serverOutput.trim()}` : ""}`);
    }
    console.log("Server ready. Running 3A & 3B API tests...");
    const apiResults = await runApiTests(BASE_URL, testProducts);
    console.log("Running UI tests...");
    const uiResults = await runUiTests(BASE_URL, hhmm);
    results = [...apiResults, ...uiResults];
  } finally {
    server.kill("SIGTERM");
    if (isWin) {
      spawn("taskkill", ["/pid", String(server.pid), "/f", "/t"], { stdio: "ignore" });
    }
    await mongoose.disconnect().catch(() => {});
  }

  const table = formatTable(results);
  console.log("\n" + table + "\n");

  const fails = results.filter((r) => r.status === "FAIL");
  if (fails.length > 0) {
    console.log("FAILURES:");
    for (const f of fails) {
      console.log(`- ${f.id}: Expected: ${f.expected} | Actual: ${f.actual}`);
    }
  }

  const reportPath = path.join("qa", `REPORT-${date}-${hhmm}.md`);
  const reportContent = `# QA Report (${date} ${hhmm} IST)\n\nDatabase: \`${dbName}\`\n\n${table}\n`;
  fs.writeFileSync(reportPath, reportContent, "utf8");
  console.log(`\nReport written to ${reportPath}`);

  process.exit(fails.length > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("QA Runner Fatal Error:", err);
  process.exit(1);
});
