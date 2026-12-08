JSS Enterprises POS: tyre and puncture-materials shop, wholesale and retail.

Stack and design: Next.js 14 app router (JavaScript), mongoose, JWT cookie (jose), Tailwind, shadcn/ui. Dark gradient glassmorphism matching the Stitch screens (Glassmorphism and Android Glassmorphism only). Red #E3000F, yellow #FFD60A, Material 3 Expressive. 5 CSS-variable themes (JSS Red default, Ocean Blue, Emerald, Violet, Amber, each with its own gradient), Reduce transparency switch (blur is slow on cheap Android), warnings amber never red. Mobile-first, mobile bottom nav below 1024px, sidebar above, 48px targets, bottom sheets, numeric keypads, safe-area insets, no hover-only actions, PWA manifest. Before any UI work, use UI UX Pro Max (`design-system.md`). Android later via Capacitor. No Flutter.

Data model: master → company (brand) → item (name) → variant (size). One Product per variant with retail, wholesale and cost price. Sale lines store price and cost at sale time plus wholesale or retail. Catalogue is `scripts/catalogue.js` (260 variants, prices 0, stock 0, SKU prefix map includes Tubeless Kit = TLK). Master order: Tyre, Tube, Patch, Solution, Plug, Neck, Beats, Tubeless Kit, Machine, Tools, Filing Stone, Parts. Don't change names or SKUs unless told.

Code style: Ponytail on. Minimal code, reuse what exists, no extra libraries or features beyond the plan. Never cut safety: validation, atomic stock updates, role checks. Use Graphify queries before reading many files. Ask before big decisions.

Rules: only owner and manager see cost and profit. Search matches every typed word across master, company, item and variant (short 1 to 2 digit tokens don't match SKU). Stock never below 0, atomic updates. Wholesale falls back to retail if 0. Dues track only customers who owe the shop. Company and item names are editable in Settings. No features beyond the plan.

Workflow rules: one batch at a time, then stop for approval. Every claim needs proof (a screenshot or printed output). Put the time in HHMM in every screenshot file name. QA only on the QA database (`QA_MONGODB_URI`, db `tyrepos_qa`). Never run QA or seeds against production. Never report DONE without evidence. Overflow checks alone are not evidence.

Spellings confirmed: Techno, Disco, Air Jack, Master Jack, Inwo, Uday, Sunerra, Reti flat, Tyre gaiter, A1, TVS Eurogrip, My Pol, Kobmax, Filing Stone. Unconfirmed, keep as written: Kwik, Okay, Omex, MRM, Airking, Brizzstone.

Status: Batch 1 (login, shell, dashboard, sell, cart, nav, dues, credit sales) accepted. Batch 2 (search, sections, section detail, item, stock, add/edit product) has open fixes (see Step 1). Batch 3 (Dues, Customer Detail, Reports, Users and Access, Settings, More) not started. Then PWA polish and the Capacitor Android wrap.

Open data items: banner brands (MRF, Apollo, JK Tyres, CEAT as tyre companies; Super, Brizzstone as patch companies) not yet in the catalogue; which company each two-wheeler tyre model belongs to; Tyre lever types; tyre list part 2; all prices; the placeholder rows Tyre Best, Omni and Dunlop to be removed when the owner says. Empire is removed. The 7.00-16 / 7.50-16 tube rows stay as they are.
