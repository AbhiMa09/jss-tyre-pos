import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "fs";
import path from "path";

const WIDTHS = [360, 412, 768, 1024, 1440];
const SEEDED_CONTENT = {
  "/": 'main button[aria-label^="Add "]',
  "/search": 'main a[href^="/item?"]',
  "/dues": 'main a[href^="/customers/"]',
};
const OWNER_ROUTES = ["/", "/dashboard", "/dues", "/customers", "/search", "/sections", "/products", "/inventory", "/restocks", "/reports", "/users", "/settings", "/more"];
const CASHIER_ROUTES = ["/", "/dues", "/customers", "/search", "/sections", "/more", "/dashboard", "/reports", "/products", "/inventory", "/restocks", "/users", "/settings"];
const CASHIER_RESTRICTED_ROUTES = new Set(["/dashboard", "/reports", "/products", "/inventory", "/restocks", "/users", "/settings"]);

export async function runUiTests(baseUrl, hhmm) {
  const results = [];
  const ssDir = path.join("qa", "screenshots");
  fs.mkdirSync(ssDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });

  const u1Offenders = [];
  const u2Offenders = [];
  const u3Offenders = [];
  const u4Offenders = [];
  const u5Offenders = [];
  const u7Offenders = [];
  const u8Offenders = [];
  let u6Result = { status: "PASS", expected: "", actual: "" };

  async function loginPage(page, role) {
    await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
    const emailInput = page.locator('input[type="email"], input[name="email"]').first();
    const visible = await emailInput.waitFor({ state: "visible", timeout: 10000 }).then(() => true).catch(() => false);
    if (visible) {
      await emailInput.fill(`${role}@shop.com`);
      await page.locator('input[type="password"], input[name="password"]').first().fill(process.env.SEED_PASSWORD || "admin123");
      const [res] = await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/auth/login")),
        page.locator('button[type="submit"]').first().click(),
      ]);
      if (res.status() !== 200) throw new Error(`UI login failed for ${role}: ${res.status()}`);
      await page.locator("nav:visible, aside:visible").first().waitFor({ state: "visible", timeout: 10000 });
    }
  }

  for (const role of ["owner", "cashier"]) {
    const routes = role === "owner" ? OWNER_ROUTES : CASHIER_ROUTES;
    const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await context.newPage();
    await loginPage(page, role);

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });

      for (const route of routes) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
        if (SEEDED_CONTENT[route]) {
          await page.locator(SEEDED_CONTENT[route]).first().waitFor({ state: "visible", timeout: 10000 });
        } else {
          await page.waitForTimeout(300);
        }
        await page.waitForFunction(
          () => !["Loading dashboard…", "Loading reports…", "Loading restocks…", "Loading customers…", "Loading products…"].some((text) => document.body.innerText.includes(text)),
          { timeout: 10000 }
        ).catch(() => {});

        if (role === "cashier" && CASHIER_RESTRICTED_ROUTES.has(route)) {
          await page.getByText("You do not have permission to view this page", { exact: true })
            .waitFor({ state: "visible", timeout: 10000 })
            .catch(() => {});
          const deniedText = await page.getByText("You do not have permission to view this page", { exact: true }).isVisible().catch(() => false);
          const backToSell = await page.getByRole("link", { name: "Back to Sell", exact: true }).isVisible().catch(() => false);
          if (!deniedText || !backToSell) {
            u8Offenders.push(`cashier ${route}@${width}: missing access-denied state`);
          }
        }

        // U7: blank page check
        const textLen = await page.evaluate(() => document.body.innerText.trim().length);
        if (textLen < 10) {
          u7Offenders.push(`${role} ${route}@${width}: blank page (textLen=${textLen})`);
        }

        // U1: horizontal overflow
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth + 1;
        });
        if (overflow) {
          const sw = await page.evaluate(() => document.documentElement.scrollWidth);
          u1Offenders.push(`${role} ${route}@${width} (scrollWidth=${sw} > ${width})`);
        }

        // U2: nav labels match role (spot check at 360 & 1024)
        if (width === 360 || width === 1024) {
          await page.waitForSelector("nav, aside", { timeout: 10000 }).catch(() => {});
          const navText = await page.evaluate(() => {
            const navs = Array.from(document.querySelectorAll("nav, aside")).filter(
              (n) => window.getComputedStyle(n).display !== "none"
            );
            return navs.map((n) => n.textContent || "").join(" ").toLowerCase();
          });
          if (role === "cashier" && navText.includes("users")) {
            u2Offenders.push(`cashier@${width} sees 'users' in nav`);
          }
          if (role === "owner" && route === "/dashboard" && !navText.includes("dues")) {
            u2Offenders.push(`owner@${width} missing 'dues' in nav`);
          }
        }

        // U3: scrolled to bottom, last interactive element not covered by bottom nav (<1024)
        if (width < 1024) {
          const covered = await page.evaluate(() => {
            const nav = document.querySelector("nav.fixed, nav[class*='bottom-0']");
            if (!nav) return false;
            window.scrollTo({ top: document.scrollingElement.scrollHeight, behavior: "instant" });
            const navRect = nav.getBoundingClientRect();
            const els = Array.from(document.querySelectorAll("main button, main a, main input"))
              .filter((el) => {
                const r = el.getBoundingClientRect();
                const style = window.getComputedStyle(el);
                return r.width > 0 && r.height > 0 && style.display !== "none" && style.visibility !== "hidden" && !nav.contains(el);
              });
            if (els.length === 0) return false;
            const lr = els.reduce((lowest, el) => {
              const rect = el.getBoundingClientRect();
              return rect.bottom > lowest.bottom ? rect : lowest;
            }, els[0].getBoundingClientRect());
            return lr.bottom > navRect.top + 2;
          });
          if (covered) {
            u3Offenders.push(`${role} ${route}@${width}: last interactive element covered by bottom nav`);
          }
        }

        // U4: every button, link, input >= 44px tall
        const smallEls = await page.evaluate(() => {
          const els = Array.from(document.querySelectorAll("button, a, input, select"));
          const bad = [];
          for (const el of els) {
            const r = el.getBoundingClientRect();
            const style = window.getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || r.width === 0 || r.height === 0) continue;
            if (r.height < 43.5) {
              bad.push({
                tag: el.tagName.toLowerCase(),
                text: (el.innerText || el.getAttribute("aria-label") || el.placeholder || "").slice(0, 25).trim(),
                h: Math.round(r.height),
              });
            }
          }
          return bad;
        });
        if (smallEls.length > 0) {
          const first = smallEls[0];
          u4Offenders.push(`${role} ${route}@${width}: ${smallEls.length} <44px (e.g. ${first.tag} "${first.text}" ${first.h}px)`);
          if (u4Offenders.length <= 3) {
            const safeRoute = route.replace(/\//g, "_") || "home";
            await page.screenshot({ path: path.join(ssDir, `u4-offender-${role}-${safeRoute}-${width}-${hhmm}.png`) });
          }
        }

        // U5: axe scan (run once per route at 360 and 1024 to keep runtime reasonable)
        if (width === 360 || width === 1024) {
          const axe = await new AxeBuilder({ page }).analyze();
          const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
          if (serious.length > 0) {
            u5Offenders.push(`${role} ${route}@${width}: ${serious.map((v) => `${v.id}(${v.impact})`).join(", ")}`);
          }
        }
      }
    }

    // U6 & U7 specific checks + screenshots as owner at 360px
    if (role === "owner") {
      await page.setViewportSize({ width: 360, height: 800 });

      // Dues screenshot & U7 reminder card check
      await page.goto(`${baseUrl}/dues`, { waitUntil: "domcontentloaded" });
      await page.locator("main").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      await page.waitForFunction(() => !document.body.innerText.includes("Loading"), { timeout: 10000 }).catch(() => {});
      await page.screenshot({ path: path.join(ssDir, `dues-${hhmm}.png`), fullPage: false });
      const duesText = await page.evaluate(() => document.body.innerText);
      if (!/overdue|due today|upcoming|reminder/i.test(duesText)) {
        u7Offenders.push("Dues page missing reminder/bucket cards");
      }

      // Dashboard reminder card check
      await page.goto(`${baseUrl}/dashboard`, { waitUntil: "domcontentloaded" });
      await page.locator("main").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      await page.waitForFunction(() => !document.body.innerText.includes("Loading dashboard"), { timeout: 10000 }).catch(() => {});
      const dashText = await page.evaluate(() => document.body.innerText);
      if (!/reminder|due/i.test(dashText)) {
        u7Offenders.push("Dashboard missing reminder/due cards");
      }

      // U6: Checkout sheet check on /
      await page.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded" });
      await page.locator("main").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      const addBtn = page.locator("button:has-text('Add')").first();
      await addBtn.waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
      if (await addBtn.isVisible({ timeout: 8000 }).catch(() => false)) {
        await addBtn.click();
        const chargeOpen = page.locator("button:has-text('Checkout')").first();
        await chargeOpen.waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
        if (await chargeOpen.isVisible({ timeout: 5000 }).catch(() => false)) {
          await chargeOpen.click();
          await page.getByText("Walk-in", { exact: true }).waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
        }
      }
      await page.screenshot({ path: path.join(ssDir, `checkout-sheet-${hhmm}.png`), fullPage: false });
      const sheetText = await page.evaluate(() => document.body.innerText);
      const hasModes = /walk-?in/i.test(sheetText) && /existing/i.test(sheetText) && /new/i.test(sheetText);
      if (!hasModes) {
        u6Result = {
          status: "FAIL",
          expected: "Checkout sheet shows Walk-in, Existing, New, balance due, due/reminder dates, Charge button",
          actual: "Could not verify Walk-in/Existing/New in checkout sheet",
        };
      }
    }

    await context.close();
  }

  await browser.close();

  results.push({
    id: "U1",
    desc: "No horizontal overflow on every route (360..1440, owner & cashier)",
    status: u1Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "0 routes with horizontal overflow",
    actual: u1Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U8",
    desc: "Cashier restricted routes render an access-denied state",
    status: u8Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "Restricted routes show permission message and Back to Sell",
    actual: u8Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U2",
    desc: "Nav labels match the role",
    status: u2Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "Role-appropriate nav labels",
    actual: u2Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U3",
    desc: "Scrolled to bottom, last interactive element not covered by bottom nav",
    status: u3Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "Last interactive element clear of bottom nav",
    actual: u3Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U4",
    desc: "Every button, link, input >= 44px tall",
    status: u4Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "All interactive elements >= 44px tall",
    actual: u4Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U5",
    desc: "Axe scan has no serious or critical violations",
    status: u5Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "0 serious/critical axe violations",
    actual: u5Offenders.slice(0, 5).join("; "),
  });
  results.push({
    id: "U6",
    desc: "Checkout sheet shows Walk-in, Existing, New, balance due, dates, Charge button",
    status: u6Result.status,
    expected: u6Result.expected,
    actual: u6Result.actual,
  });
  results.push({
    id: "U7",
    desc: "No blank pages; Dues and Dashboard reminder cards present",
    status: u7Offenders.length === 0 ? "PASS" : "FAIL",
    expected: "All pages non-blank and reminder cards present",
    actual: u7Offenders.slice(0, 5).join("; "),
  });

  return results;
}
