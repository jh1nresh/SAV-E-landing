---
version: alpha
name: Savvy Web — Monochrome Ink
description: Monochrome editorial and place-memory web design system for Savvy (G4-D mark, Ink Notebook palette, marked.dev-inspired hairline layout).
colors:
  primary: "#1E1D1B"
  secondary: "#5F5B55"
  tertiary: "#B8481F"
  neutral: "#FAF9F4"
  surface: "#FFFFFF"
  darkCanvas: "#0A0A09"
  darkSurface: "#141413"
  darkInk: "#FAF9F4"
  darkMuted: "#9E9B95"
  darkAccent: "#D9693E"
typography:
  h1:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 4rem
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.045em
  h2:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 2.5rem
    fontWeight: 700
    lineHeight: 1.14
    letterSpacing: -0.035em
  body:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  caption:
    fontFamily: "Avenir Next, PingFang TC, Noto Sans TC, system-ui, sans-serif"
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 8px
  md: 14px
  lg: 16px
  device: 28px
  pill: 9999px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 48px
  section: 88px
motion:
  fast:
    duration: 150ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
  medium:
    duration: 240ms
    timingFunction: cubic-bezier(0.23, 1, 0.32, 1)
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral}"
    borderRadius: "{rounded.pill}"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    borderRadius: "{rounded.pill}"
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    borderRadius: "{rounded.lg}"
  accent-stamp:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.neutral}"
    borderRadius: "{rounded.pill}"
---

# Savvy Web Design System (Monochrome Ink)

## Visual Direction

Savvy Web aligns directly with the iOS **Ink Notebook** aesthetic and the **G4-D** interlocking geometric `S` brand mark. The chrome is strictly monochrome (warm paper `#FAF9F4` + deep ink `#1E1D1B` in light mode; `#0A0A09` + `#141413` + `#FAF9F4` in dark mode) so **real iOS Ink Notebook screens and real city/food photography** carry all visual warmth and color.

## Hierarchy & Two-Tone Rhythm

- Headlines (`h1`, `h2`) use a two-tone split: primary ink (`{colors.primary}` / `{colors.darkInk}`) on the first clause, muted ink (`{colors.secondary}` / `{colors.darkMuted}`) on the second clause.
- Sections open directly with their heading — no decorative `ALL CAPS` eyebrow kickers, no fake status pills, and no nested card-in-card cages.
- Body copy and bullet lists stay on a single readable scale (`1rem` / `16px`), with `tabular-nums` for step numbers and counts.

## Color & Contrast Rules

- **Light mode**: Canvas `{colors.neutral}`, elevated cards `{colors.surface}`, `1px` hairlines at `rgba(30, 29, 27, 0.14)`.
- **Dark mode**: Canvas `{colors.darkCanvas}`, elevated cards `{colors.darkSurface}`, `1px` hairlines at `rgba(255, 255, 255, 0.11)`, inverted primary CTA `{colors.darkInk}` with `{colors.darkCanvas}` text.
- **Vermilion Stamp Accent (`{colors.tertiary}` / `{colors.darkAccent}`)**: Reserved exclusively for focus rings and arrival-stamp ("我到了") moments.

## Controls & Motion

- All primary and secondary actions use `{rounded.pill}` with `>= 44px` hit targets.
- Interactive transitions animate explicit properties (`transform`, `opacity`, `background-color`, `border-color`) within `150ms–240ms` and honor `prefers-reduced-motion: reduce`.
