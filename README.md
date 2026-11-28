# NORDIC HOME ATELIER v3.0 — Scandinavian Architectural Interior, Building-Science Studio & `.NET 10` Full-Stack Monorepo

Flagship Production Full-Stack Architecture by **TVT Studio (Truong Van Tinh)**.
A Scandinavian Limestone (`#F7F5F0`) & Warm Oak (`#8C6A4A`) residential architecture and building-science studio pairing a lazy code-split **React 19 + TypeScript + Tailwind v4** frontend with a locally compiled & tested **`.NET 10` Minimal API** delivering 2D millimeter AABB clearance auditing, BRE/EN 17037 daylight & Wienold DGP solar-gain physics, NKBA kitchen work-triangle ergonomics & auto-optimization, Sabine RT60 room acoustics, multi-surface turnkey BOQ & 81-state budget auto-fit solving, and race-safe idempotent consultation booking.

- **Live Demo**: [https://tvt987.github.io/nordic-home-atelier/](https://tvt987.github.io/nordic-home-atelier/)
- **Repository**: [https://github.com/tvt987/nordic-home-atelier](https://github.com/tvt987/nordic-home-atelier)
- **API Contract**: [docs/openapi.yaml](./docs/openapi.yaml) (OpenAPI 3.1.0 — v3.0.0)
- **Architecture Decision Records**:
  - [ADR-001: 2D AABB Collision & 800mm Ergonomic Corridor Validation](./docs/ADR-001-2D-AABB-Collision-And-Ergonomic-Clearance-Validation.md)
  - [ADR-002: Turnkey BOQ, 81-State Budget Auto-Fit Solver & Idempotent Booking](./docs/ADR-002-Turnkey-BOQ-And-Budget-AutoFit-Engine.md)
  - [ADR-003: Daylight Solar-Gain, NKBA Ergonomics & Sabine RT60 Parity](./docs/ADR-003-Daylight-SolarGain-NKBA-Ergonomics-And-Sabine-Acoustics.md)

---

## System Architecture

```mermaid
flowchart LR
    Client["Browser Client (React 19 + Vite 6 Lazy Chunks)"]
    Nginx["Nginx 1.27 Gateway (Strict CSP + Gzip + /assets 1y Cache)"]
    Api[".NET 10 Minimal API (NordicAtelier.Api v3.0)"]
    Domain["NordicAtelier.Domain (AABB · Daylight/NKBA/Sabine · BOQ Solver · Atomic Store)"]
    PG["PostgreSQL 16 (Consultation & Proposal Ledger)"]
    Redis["Redis 7 (Idempotency-Key & Catalog Cache)"]

    Client -->|"HTTPS / Static SPA"| Nginx
    Nginx -->|"GET /health · /api/v1/*"| Api
    Api --> Domain
    Api --> PG
    Api --> Redis
```

---

## Key Engineering Features (v3.0 Masterwork)

### 1. Architectural Building-Science & Ergonomics Studio (`DaylightErgonomicsLab.tsx` + `daylightErgonomicsEngine.ts`)
Exact 1:1 physics parity between frontend TypeScript and `.NET 10` `POST /api/v1/spatial/daylight-ergonomics`:
- **Interactive Architectural Daylight & Solar-Gain Compass (Animated SVG)**:
  - Controls: Room Width/Depth (`2.5–15.0m`), Ceiling Height (`2.4–5.5m`), Window-to-Wall Ratio (`WWR 15%–70%`), 8-point Facade Orientation (`N/NE/E/SE/S/SW/W/NW`), Glazing Type (`Single Clear / Double Low-E / Triple Nordic Argon`), Solar Season (`Summer Solstice / Equinox / Winter Solstice`), Latitude Climate (`Saigon 10.8°N` vs `Copenhagen 55.7°N`).
  - Deterministic physics computes **Daylight Factor (`DF %`)**, **Annual Illuminance (`lux`)**, **Daylight Glare Probability (`DGP`: Imperceptible / Perceptible / Disturbing)**, **Solar Heat Gain Cooling Load (`W/m²` & `BTU/m²`)**, 4 room-depth lux contour zones, and bilingual architectural recommendations.
- **NKBA Kitchen Work-Triangle Ergonomics Validator**:
  - 4 instant presets (*Galley Compact*, *Nordic L-Shape*, *Chef Island Optimal*, *Broken Corridor Violation*), live geometric SVG work-triangle diagram, 3 leg sliders (`Sink↔Cooktop`, `Cooktop↔Fridge`, `Fridge↔Sink`), and Island Obstruction (`> 30cm`) toggle.
  - Enforces real **NKBA Standards** (`1.22m–2.74m` / `4–9 ft` per leg, `4.0m–7.9m` / `13–26 ft` perimeter, `<= 30cm` island encroachment) with exact per-leg delta diagnostics and 1-click **"Auto-Optimize to NKBA Spec"** convergence button.
- **Sabine Acoustic Comfort (`RT60 = 0.161 × V / A`)**:
  - Interactive Scandinavian material mix (*Nordic Oak Acoustic Slats*, *Bouclé Drapery*, *Hand-Loomed Wool Rug*, *Exposed Microcement*) with real-time logarithmic reverberation decay curve targeting the `0.35s–0.55s` **Scandinavian Calm** living-room band.

### 2. Frontend Craft, Lazy Code-Splitting & Turnkey Studio (`src/`)
- **Code-Split Bundle Architecture**: `React.lazy` + `Suspense` across all 7 heavy below-the-fold studios paired with Vite `manualChunks` (`react`, `engines`, `daylight-engine`, `qrcode`) keeping the initial entry JS chunk lean at **`59.10 kB`** (`18.90 kB` gzip).
- **Lighting & Material Finish Cost/Carbon Tradeoff Lab (`MaterialTradeoffLab.tsx`)**: 4 surfaces × 3 Scandinavian tiers, `2400K–4000K` circadian Kelvin tuner, deterministic 81-state Target Budget Auto-Fit solver, and pure-SVG Cost vs. Embodied Carbon Pareto envelope.
- **Interactive 2D Millimeter-Grid CAD Floorplan Planner (`roomPlanner.ts`)**: `3.0–9.0m × 3.0–8.0m` envelope, 50mm pointer snap-drag, `90°` center-preserving rotation, live collision hatching, walkway clearance alerts, and `.svg` blueprint export.
- **Turnkey BOM, UTF-8 BOM CSV, Printable A4 Proposal PDF & Offline EMVCo Techcombank VietQR**: Strict CSP (`script-src 'self'`, `object-src 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero UI emojis (100% crisp inline SVGs).

### 3. `.NET 10` Spatial, Building-Science & BOQ API (`backend/`)
Built with `net10.0`, `Nullable=enable`, and `TreatWarningsAsErrors=true`.

| Method | Endpoint | Responsibility |
|---|---|---|
| `GET` | `/health` | Service health & `.NET 10` runtime probe (`v3.0.0`) |
| `GET` | `/api/v1/catalog/furniture` | 10 Scandinavian furniture pieces (`mm` dims, `800mm` clearance, unit cost/carbon) + 12 architectural surface tiers |
| `POST` | `/api/v1/floorplan/validate` | Integer-mm 2D AABB collision detection, `90°/270°` rotation swap, wall-overflow distances, and `>= 800mm` corridor clearance audit |
| `POST` | `/api/v1/spatial/daylight-ergonomics` | Full building-science bundle: BRE/EN 17037 DF%, Wienold DGP glare, solar cooling load (`W/m²` & `BTU/m²`), NKBA work-triangle validation + optional auto-optimization, and Sabine `RT60` acoustics |
| `POST` | `/api/v1/boq/calculate` | Turnkey BOQ combining furniture multipliers + 4-surface `m²` scaling + 6% install + 8% VAT + 30% deposit + critical-path lead weeks + 81-state Budget Auto-Fit |
| `POST` | `/api/v1/consultations/reserve` | Race-safe idempotent studio consultation slot booking (`Idempotency-Key` required; identical replay `200 OK` + `X-Idempotent-Replay: true`; concurrent contention `1× 201` + `(N-1)× 409`) |
| `GET` | `/api/v1/consultations/{reservationId}` | Retrieve confirmed consultation reservation |

---

## Local Development & Docker Compose

### Run Full Stack via Docker Compose
```bash
docker compose up --build
# Frontend + Nginx Reverse Proxy: http://localhost:4340
# .NET 10 Spatial & BOQ API:      http://localhost:5340/health
```

### Run Frontend Locally
```bash
npm ci
npm test          # 83 Vitest unit tests
npm run build     # TypeScript check + Vite code-split production build
npm run preview   # Preview production dist/ on http://localhost:4340
```

### Run `.NET 10` Backend & Integration Tests Locally
```bash
dotnet test backend/NordicAtelier.sln --verbosity normal
dotnet run --project backend/src/NordicAtelier.Api/NordicAtelier.Api.csproj
```

---

## 4-Gate Production Verification Summary (v3.0)

| Verification Gate | Command / Target | Result |
|---|---|---|
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **83 / 83 passed** (28 daylight/NKBA/Sabine + 28 spatial/BOM/VietQR + 27 material optimizer) |
| **Gate 2 — Frontend Build & Code Split** | `npm run build` (`tsc -b && vite build`) | **0 errors** · Entry JS `59.10 kB` (`18.90 kB` gzip) · 14 split JS chunks |
| **Gate 3 — `.NET 10` Backend & Integration Tests** | `dotnet test backend/NordicAtelier.sln` | **41 / 41 passed** (`0` warnings, `TreatWarningsAsErrors=true`, 14 daylight/NKBA/Sabine + 27 spatial/BOQ/race) |
| **Gate 4 — Headless Playwright E2E + Visual QA** | `1440×900` & `390×844` vs `vite preview` | **0 console errors · 0 page errors · 0 failed requests · 0px horizontal overflow · Live Daylight/NKBA/Sabine verified** |
