---
version: alpha
name: Savvy Web — Build 253 Product Launch System
description: High-contrast product launch design system for Savvy pairing Pure Gallery White editorial chapters (#FFFFFF / #F4F4F5 / #111111) with full-bleed Obsidian Launch Cinema stages (#0A0A0A / #141414 / #F5F5F7) and a restrained Vermilion arrival stamp accent (#C93B1E / #FF6B4A) kept under 2% of pixels.
colors:
  primary: "#111111"
  secondary: "#6E6E73"
  tertiary: "#C93B1E"
  neutral: "#FFFFFF"
  surface: "#F4F4F5"
  darkCanvas: "#0A0A0A"
  darkSurface: "#141414"
  darkInk: "#F5F5F7"
  darkMuted: "#A1A1AA"
  darkAccent: "#FF6B4A"
typography:
  display:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 4rem
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: -0.035em
  h2:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 2.5rem
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.035em
  metric:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 3rem
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.03em
  body:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  caption:
    fontFamily: "ui-monospace, SF Mono, Menlo, monospace"
    fontSize: 0.8125rem
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: 0em
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  device: 28px
  pill: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 48px
  section: 96px
motion:
  fast:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  medium:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 44px
    padding: 22px
  button-ghost:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 44px
    padding: 22px
  button-launch-dark:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.darkCanvas}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 48px
    padding: 24px
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.device}"
    padding: 24px
  card-muted-copy:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.caption}"
    rounded: "{rounded.md}"
    padding: 12px
  cinema-band:
    backgroundColor: "{colors.darkCanvas}"
    textColor: "{colors.darkInk}"
    typography: "{typography.h2}"
    padding: 96px
  cinema-pedestal:
    backgroundColor: "{colors.darkSurface}"
    textColor: "{colors.darkMuted}"
    rounded: "{rounded.device}"
    padding: 24px
  cinema-act-dot:
    backgroundColor: "{colors.darkAccent}"
    textColor: "{colors.darkCanvas}"
    rounded: "{rounded.pill}"
    size: 8px
  accent-stamp:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.neutral}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: 12px
---

# Savvy Web — Build 253 Product Launch System

## Overview

Savvy turns forgotten Instagram, RedNote, Threads, and TikTok saves into a private real-photo iOS food map. The web launch experience pairs **Pure Gallery White** editorial chapters (`#FFFFFF` / `#F4F4F5` / `#111111`) with high-drama **Obsidian Launch Cinema** stages (`#0A0A0A` / `#141414` / `#F5F5F7`) so real Build 253 iOS screens and genuine street/storefront photography carry every ounce of warmth and color.

## Colors

- **Light Gallery (`primary` `#111111`, `secondary` `#6E6E73`, `neutral` `#FFFFFF`, `surface` `#F4F4F5`):** Crisp obsidian ink on pure gallery white and soft zinc surfaces with `1px solid #E4E4E7` hairlines.
- **Obsidian Launch Cinema (`darkCanvas` `#0A0A0A`, `darkSurface` `#141414`, `darkInk` `#F5F5F7`, `darkMuted` `#A1A1AA`):** Full-bleed dark product showcase and launch finale bands using `rgba(255, 255, 255, 0.11)` hairlines with zero neon glows or aurora blobs.
- **Vermilion Arrival Stamp (`tertiary` `#C93B1E`, `darkAccent` `#FF6B4A`):** Strictly budgeted to `<2%` of pixels across the page — active Launch Act indicators, scalloped "Arrived" ("我到了") stamp seals, and `:focus-visible` rings.

## Typography

- **Display & Chapter Headlines (`display`, `h2`):** Tight-tracked geometric grotesque (`-0.035em`, weight `600`, zero gradient clipping outside the preserved original Hero).
- **Monumental Metrics (`metric`):** Tabular display numerals (`font-variant-numeric: tabular-nums`) anchored by hairline dividers.
- **Body & Metadata (`body`, `caption`):** Single readable `1rem` body scale; monospace is reserved exclusively for city metadata, place/station counts, spec labels, and shortlinks.

## Layout & Spacing

- Follows a strict `4px` spacing rhythm with `73.75rem` (`1180px`) max container width and generous vertical chapter cadence (`64px–120px`).
- Alternates light gallery chapters (`#FFFFFF` / `#F4F4F5`) with full-bleed Obsidian `#0A0A0A` cinema and launch finale bands to sustain launch momentum.
- Zero horizontal overflow across `320px`, `390px`, `768px`, `1280px`, and `1440px` viewports.

## Elevation & Depth

- Depth comes from tonal surface contrast (`#FFFFFF` vs `#F4F4F5` vs `#0A0A0A` vs `#141414`) and `1px` hairlines rather than heavy drop shadows.
- Upright device pedestals and editorial photo posters use subtle neutral ambient shadows (`rgba(17, 17, 17, 0.14)` on light, `rgba(0, 0, 0, 0.7)` on dark).

## Shapes

- Nested corner radii stay consistent: `12px` for real-world editorial photography, `16px` for quiet cards and QR frames, `28px` for device pedestals and closing surfaces, and `9999px` for pill controls and primary CTAs.

## Motion & Micro-interaction

- Explicit GPU-safe transitions (`opacity`, `transform`, `background-color`, `border-color`, `color`) within `150ms–240ms` using `cubic-bezier(0.23, 1, 0.32, 1)`.
- Zero `transition: all`, zero `ease-in`, zero `scale(0)` entrances; every animated rule has a `@media (prefers-reduced-motion: reduce)` override.

## Voice & Content Strategy

- **Tone of voice:** Direct, grounded, and concrete across all 5 locales (`zh-Hant`, `zh-Hans`, `en`, `ja`, `ko`).
- **Product invariants:** Always state exact `50` free places, AI extraction included free, `7-day` Pro trial, and `0` background GPS tracking.
- **Terminology:** Focus strictly on saving social links, verifying exact branches, real-photo maps, 1–3 day walking routes, and arrival stamps; never promote unused features such as taxi/driver cards.

## Components

- **Monochrome CTAs (`button-primary`, `button-ghost`, `button-launch-dark`):** Minimum `44px` hit targets, solid high-contrast fills (`#111111` on light, `#FFFFFF` on Obsidian `#0A0A0A`).
- **Obsidian Cinema Stage (`cinema-band`, `cinema-pedestal`, `cinema-act-dot`):** Asymmetric 2-column dark showcase pairing 3 interactive Launch Acts with a full-scale upright Build 253 iPhone screen.
- **Arrival Stamp (`accent-stamp`):** Grayscale-dashed saved photograph snapping into full color with a scalloped vermilion `#C93B1E` arrival seal.

## Do's and Don'ts

- Do use 100% authentic real-world storefront/food photography and genuine Build 253 iOS screenshots with zero dark scrims over photos.
- Do keep `SiteChrome` monochrome with a single solid obsidian App Store CTA and preserve all `data-swap="appstore-url"` / `data-swap="testflight-url"` attribution hooks.
- Don't add AI-generated glossy food renders, fake bar charts, floating decorative orbs, uppercase pill eyebrows, or neon background blobs.
- Don't exceed `<2%` vermilion pixel budget in Sections 2–5 or weaken deterministic token/contract tests.
