---
name: "JSS Enterprises M3 Expressive"
description: "Bold, high-contrast Material 3 Expressive design system for JSS Enterprises wholesale and retail tyre and puncture-materials operations."
---

## Overview

JSS Enterprises is a fast-paced tyre and puncture-materials shop serving both wholesale trade buyers and walk-in retail customers. The interface is built for counter speed, gloved or greasy-finger legibility, and instant financial clarity: large tabular ₹ figures, 48px minimum tap targets, real product photography on every item, and crisp red-and-amber visual hierarchy.

The visual direction is **Material 3 Expressive** on a clean neutral light-grey canvas (`#F5F5F7`) with pure white (`#FFFFFF`) elevated cards, bold grotesque typography, and generous expressive corner radii. Brand red (`#E3000F`) drives primary actions and active navigation states, while high-visibility yellow (`#FFD60A`) highlights wholesale/accent moments. Warnings and low-stock alerts always use amber—never red—so operational alerts are never confused with brand accents.

## Colors

The palette anchors on JSS Enterprises' signature `#E3000F` red and `#FFD60A` yellow over neutral light-grey and pure-white surfaces with near-black (`#141416`) ink for maximum readability in bright shop lighting.

- **Primary & Brand Red:** `#E3000F` (`brand-red` / `primary-container`) powers primary CTAs, active navigation pills, and key brand moments; `#B40009` (`primary`) provides AA-compliant red text and small interactive controls on light surfaces.
- **Accent Yellow:** `#FFD60A` (`brand-yellow`) highlights wholesale badges, accent strips, and owner-only highlights paired with near-black text.
- **Amber Warnings:** Low-stock badges, overdue dues, and friendly form errors use amber (`warning`, `warning-container`)—never red.

```yaml
colors:
  brand-red: "#E3000F"
  on-brand-red: "#FFFFFF"
  brand-yellow: "#FFD60A"
  on-brand-yellow: "#141416"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#B40009"
    on-primary: "#FFFFFF"
    primary-container: "#E3000F"
    on-primary-container: "#FFFFFF"
    secondary: "#705D00"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFD60A"
    on-secondary-container: "#141416"
    surface: "#F5F5F7"
    surface-dim: "#E4E4E7"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F0F3"
    surface-container: "#EAEAEF"
    surface-container-high: "#E2E2E8"
    surface-container-highest: "#D4D4DC"
    on-surface: "#141416"
    on-surface-variant: "#52525B"
    outline: "#71717A"
    outline-variant: "#E4E4E7"
    inverse-surface: "#18181B"
    inverse-on-surface: "#FAFAFA"
  dark:
    primary: "#FF8A7B"
    on-primary: "#410001"
    primary-container: "#E3000F"
    on-primary-container: "#FFFFFF"
    secondary: "#FFE171"
    on-secondary: "#221B00"
    secondary-container: "#FFD60A"
    on-secondary-container: "#141416"
    surface: "#141416"
    surface-dim: "#0E0E10"
    surface-bright: "#27272A"
    surface-container-lowest: "#09090B"
    surface-container-low: "#1C1C20"
    surface-container: "#232329"
    surface-container-high: "#2E2E36"
    surface-container-highest: "#3A3A44"
    on-surface: "#FAFAFA"
    on-surface-variant: "#A1A1AA"
    outline: "#71717A"
    outline-variant: "#3F3F46"
    inverse-surface: "#F5F5F7"
    inverse-on-surface: "#141416"
```

## Typography

**Schibsted Grotesk** delivers bold, expressive headings and oversized ₹ metric figures with tight tracking. **Instrument Sans** handles all UI labels, table rows, and body copy with crisp legibility at small sizes. **Red Hat Mono** supports SKU codes and tabular identifiers. All currency and stock counts use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 40px
    fontWeight: 800
    lineHeight: 46px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Schibsted Grotesk"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile screens use a **390px single-column fluid grid** with `16px` horizontal page margins, `12px` card gaps, and a persistent 5-tab bottom navigation bar (`Home`, `Sell`, `Search`, `Stock`, `More`). Desktop screens expand to a **1280px shell** with a persistent `240px` left sidebar and multi-column metric/inventory grids. Every interactive control (buttons, nav tabs, chips, steppers) enforces a **48px minimum tap target** (`min-h-[48px]`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
  tap-target: 48px
```

## Elevation & Depth

In **Normal (Material 3)** mode, depth is conveyed through tonal surface stepping (`surface` `#F5F5F7` canvas -> `surface-container-lowest` `#FFFFFF` cards) paired with soft, diffused ambient shadows (`shadow-sm` / `shadow-md`) and subtle `outline-variant` borders only where needed for table or row separation. In **Flat** mode, shadows are omitted in favor of solid tonal blocks and crisp `1px` `outline-variant` borders. In **Glassmorphism** mode, translucent frosted surfaces sit over a subtle red-to-charcoal backdrop with high-contrast white/near-black text.

## Shapes

Material 3 Expressive shapes pair generous rounded containers (`16px`–`24px`) with full-pill (`9999px`) navigation indicators, filter chips, and primary action buttons. Nested thumbnails inside cards step down one radius level (`12px` inside `16px` cards).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are snappy and decisive to match counter-speed retail workflows. Tap feedback and pill switches settle in `120ms`, while sheet and panel transitions decelerate cleanly in `220ms`. Nothing loops decoratively.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is direct, shop-floor plain, and Indian-rupee (`₹`) native using Indian number grouping (`₹1,42,850`). Labels use clear action verbs (`New sale`, `Restock`, `Add to cart`, `Sign in`). Stock and dues warnings are constructive and amber-coded (`Low stock: 4 left`, `Due ₹18,400 — Sharma Tyres`). Avoid corporate jargon or filler text.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`


<details><summary>UI UX Pro Max search reference for the wholesale POS</summary>

## Design System: JSS Enterprises POS

### Pattern
- **Name:** Hero + Features + CTA
- **Conversion Focus:** Deep CTA placement. For CTA label text, verify at least 4.5:1 against the button fill; use 7:1 only when the product explicitly targets AAA normal-text contrast. Keep focus and component boundaries independently visible. Disable hero parallax under reduced motion and render its static final state.
- **CTA Placement:** Hero (sticky) + Bottom
- **Color Strategy:** Hero: Brand primary or vibrant. Features: Card bg #FAFAFA. CTA: Contrasting accent color
- **Sections:** Hero with headline/image > Value prop > Key features (3-5) > CTA section > Footer

### Style
- **Name:** Minimalism & Swiss Style
- **Mode Support:** Light supported | Dark supported
- **Keywords:** Clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential
- **Best For:** Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools
- **Performance:** cost:low|drivers:none | **Accessibility:** risk:low|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion

### Colors
| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#2563EB` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#3B82F6` | `--color-secondary` |
| On Secondary | `#000000` | `--color-on-secondary` |
| Accent/CTA | `#EA580C` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#F8FAFC` | `--color-background` |
| Foreground | `#1E293B` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#1E293B` | `--color-card-foreground` |
| Muted | `#E9EFF8` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#E2E8F0` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#2563EB` | `--color-ring` |

*Notes: Trust blue + orange CTA contrast [Accent adjusted from #F97316]*

### Typography
- **Heading:** Inter
- **Body:** Inter
- **Mood:** spatial, legible, glass, system, clean, neutral
- **Best For:** Spatial computing, AR/VR, glassmorphism interfaces
- **Google Fonts:** https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap
- **CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&display=swap');
```

### Key Effects
Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading

### Pre-Delivery Checklist
- [ ] No emojis as icons (use SVG: Heroicons/Lucide)
- [ ] cursor-pointer on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard nav
- [ ] prefers-reduced-motion respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px


</details>
