JSS Enterprises POS: tyre and puncture-materials shop, wholesale and retail.

Stack: Next.js 14 app router (JavaScript), MongoDB with mongoose, JWT cookie auth (jose), Tailwind, shadcn/ui. Later a Capacitor Android wrapper that loads the hosted site. No Flutter.

Data: master → company (brand) → item (name) → variant (size). One Product per variant with retail price, wholesale price and cost. Sale lines store price and cost at sale time and wholesale or retail. The catalogue is scripts/catalogue.js (260 variants, prices 0). Don't change names or SKUs unless told.

Design: follow the Stitch screenshots. Gradient glassmorphism, red #E3000F, yellow #FFD60A accent, Material 3 Expressive. Before any UI work, use UI UX Pro Max: run its design-system search for "glassmorphism gradient wholesale POS Android" and save the result as design-system.md. Themes by CSS variables: JSS Red (default), Ocean Blue, Emerald, Violet, Amber, each with its own gradient. Reduce transparency switch (blur is slow on cheap Android). Warnings amber, never red. Mobile-first, bottom nav, 48px targets, bottom sheets, numeric keypads, safe-area insets, no hover-only actions, PWA manifest.

Code style: Ponytail on. Minimal code, reuse what exists, no extra libraries or features I didn't list. Never cut safety: validation, atomic stock updates, role checks.

Rules: only owner and manager see cost and profit. Search matches every typed word across master, company, item and variant. Stock never goes below 0. Wholesale falls back to retail if the wholesale price is 0. Company and item names are editable in Settings. Use Graphify queries before reading many files. Ask before big decisions.

Confirmed spellings: Techno, Disco, Air Jack, Master Jack, Inwo, Uday, Sunerra, Reti flat, Tyre gaiter, A1, TVS Eurogrip, My Pol, Kobmax, Filing Stone. Unconfirmed, keep as written: Kwik, Okay, Omex, MRM, Airking, Brizzstone.

Not yet in the catalogue: banner brands (MRF, Apollo, JK Tyres, CEAT as tyre companies; Super and Brizzstone as patch companies), the company for each two-wheeler tyre model, Tyre lever types, tyre list part 2, all prices. Empire is removed. The 7.00-16 / 7.50-16 tube rows stay as they are.
