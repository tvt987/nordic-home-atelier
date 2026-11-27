# NORDIC ATELIER — Bespoke Interior Architecture & Interactive 2D Room Planner

Flagship Commercial Website #9 by **TVT Studio (Truong Van Tinh)**.
A Muji × Fritz Hansen Scandinavian-Japanese architectural furniture storefront featuring a live millimeter-grid 2D SVG floorplan room designer, tactile Wood × Fabric swatch studio, Before/After renovation slider, itemized BOM cart, UTF-8 BOM CSV export, printable A4 proposal PDF, and offline EMVCo Techcombank VietQR settlement.

## Live Demo
- **Live URL**: [https://tvt987.github.io/nordic-home-atelier/](https://tvt987.github.io/nordic-home-atelier/)

## Core Engineering Highlights
- **Interactive 2D SVG Floorplan Room Planner (`src/engines/roomPlanner.ts`)**:
  - Configurable room dimensions (`3.0–9.0m` × `3.0–8.0m`) with live `m²` floor area & walkway circulation ratio.
  - 10 bespoke CAD-rendered furniture pieces with click-to-place, 50mm grid pointer drag, keyboard & button nudge, `90°` center-preserving rotation, wall clamping, live AABB collision detection, and `< 60cm` walkway clearance alerts.
  - 3 one-click architectural presets (*Thao Dien Penthouse Living*, *Kyoto Minimalist Bedroom*, *Nordic Executive Study*), `localStorage` saved designs, and standalone `.svg` blueprint download.
- **Material Swatch Studio & Before/After Renovation Drag Slider**:
  - Live `Smoked Walnut` / `Danish White Oak` / `Japanese Ash` × `Belgian Oat Linen` / `Ivory Bouclé` / `Cognac Saddle Leather` multiplier pricing across the entire app.
  - 1:1 perspective-matched Before/After apartment transformation drag slider.
- **BOM Cart, UTF-8 BOM CSV, Printable A4 Proposal PDF & Offline VietQR**:
  - Authentic NAPAS 247 / EMVCo CRC-16/CCITT-FALSE Techcombank VietQR rendered purely via JSX `<svg><path /></svg>` (zero `innerHTML`, zero external QR network failures).

## Development & Verification
```bash
npm install
npm test
npm run build
npm run preview
```
