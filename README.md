# NORDIC HOME ATELIER v2.0 — Full-Stack `.NET 10` 2D Architectural AABB Clearance Validator, Material Cost/Carbon Optimizer & Turnkey BOQ Monorepo

Flagship Production Full-Stack Architecture by **TVT Studio (Truong Van Tinh)**.
A Copenhagen Raw Plaster (`#F5F2EC`) & Smoked Oak Scandinavian-Japanese architectural platform pairing a lazy code-split **React 19 + TypeScript + Tailwind v4** frontend with a locally compiled & tested **`.NET 10` Minimal API** spatial AABB clearance validator, multi-surface turnkey BOQ engine, 81-state target-budget auto-fit solver, and race-safe idempotent studio consultation booking service.

- **Live Demo**: [https://tvt987.github.io/nordic-home-atelier/](https://tvt987.github.io/nordic-home-atelier/)
- **Repository**: [https://github.com/tvt987/nordic-home-atelier](https://github.com/tvt987/nordic-home-atelier)
- **API Contract**: [docs/openapi.yaml](./docs/openapi.yaml) (OpenAPI 3.1.0)
- **Architecture Decision Records**:
  - [ADR-001: 2D AABB Collision & 800mm Ergonomic Corridor Validation](./docs/ADR-001-2D-AABB-Collision-And-Ergonomic-Clearance-Validation.md)
  - [ADR-002: Turnkey BOQ, 81-State Budget Auto-Fit Solver & Idempotent Booking](./docs/ADR-002-Turnkey-BOQ-And-Budget-AutoFit-Engine.md)

---

## System Architecture

```mermaid
flowchart LR
    Client["Browser Client (React 19 + Vite 6 Lazy Chunks)"]
    Nginx["Nginx 1.27 Gateway (Strict CSP + Gzip + /assets 1y Cache)"]
    Api[".NET 10 Minimal API (NordicAtelier.Api)"]
    Domain["NordicAtelier.Domain (AABB Validator · BOQ Solver · Atomic Store)"]
    PG["PostgreSQL 16 (Consultation & Proposal Ledger)"]
    Redis["Redis 7 (Idempotency-Key & Catalog Cache)"]

    Client -->|"HTTPS / Static SPA"| Nginx
    Nginx -->|"GET /health · /api/v1/*"| Api
    Api --> Domain
    Api --> PG
    Api --> Redis
```

---

## Key Engineering Features

### 1. Frontend Craft & Lazy Code-Splitting (`src/`)
- **Code-Split Bundle Architecture**: `React.lazy` + `Suspense` across all 6 heavy below-the-fold workbenches paired with Vite `manualChunks` (`react`, `engines`, `qrcode`) cutting the initial entry bundle from `388.52 kB` to **`51.66 kB`** (`16.58 kB` gzip).
- **Lighting & Material Finish Cost/Carbon Tradeoff Lab (`MaterialTradeoffLab.tsx` + `materialOptimizerEngine.ts`)**:
  - Configures 4 interior architectural surfaces (*Flooring*, *Millwork & Cabinetry*, *Countertop & Stone*, *Acoustic Wall Finish*) across 3 Scandinavian tiers (*Essential Nordic*, *Atelier Natural*, *Bespoke Collector*).
  - **Circadian Lighting Kelvin Tuner (`2400K` Candlelight → `3000K` Warm Atelier → `4000K` Daylight Studio)** with real-time SVG room elevation & swatch color-temperature rendering, CRI rating, and melanopic ratio.
  - **Target Budget Auto-Fit Solver**: Deterministic exhaustive 81-state optimizer recommending the highest aesthetic-durability material combination strictly within target budget, reporting exact VND/USD delta and syncing live to Turnkey BOQ totals.
  - **Pure-SVG Cost vs. Embodied Carbon Breakdown & Pareto Envelope**: Zero external charting bloat.
- **Interactive 2D Millimeter-Grid CAD Floorplan Planner (`roomPlanner.ts`)**:
  - Configurable `3.0–9.0m × 3.0–8.0m` envelope, 50mm pointer snap-drag, `90°` center-preserving rotation, live collision hatching, walkway alerts, 3 architectural presets, `localStorage` persistence, and standalone `.svg` blueprint export.
- **Turnkey BOM, UTF-8 BOM CSV, Printable A4 Proposal PDF & Offline EMVCo Techcombank VietQR**:
  - Strict CSP (`script-src 'self'`, `object-src 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`, zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, zero UI emojis (100% inline architectural SVGs).

### 2. `.NET 10` Spatial AABB & BOQ Engineering API (`backend/`)
Built with `net10.0`, `Nullable=enable`, and `TreatWarningsAsErrors=true`.

| Method | Endpoint | Responsibility |
|---|---|---|
| `GET` | `/health` | Service health & `.NET 10` runtime probe |
| `GET` | `/api/v1/catalog/furniture` | 10 Scandinavian furniture pieces (`mm` dims, `800mm` clearance, unit cost/carbon) + 12 architectural surface tiers |
| `POST` | `/api/v1/floorplan/validate` | Integer-mm 2D AABB collision detection, `90°/270°` rotation swap, exact wall-overflow distances, `>= 800mm` ergonomic corridor clearance audit, and utilization % |
| `POST` | `/api/v1/boq/calculate` | Turnkey BOQ combining furniture multipliers + 4-surface `m²` scaling + 6% install + 8% VAT + 30% deposit + critical-path lead weeks + 81-state Budget Auto-Fit recommendation |
| `POST` | `/api/v1/consultations/reserve` | Race-safe idempotent studio consultation slot booking (`Idempotency-Key` required; identical replay returns `200 OK` + `X-Idempotent-Replay: true`; concurrent slot contention yields strictly `1× 201 Created` + `(N-1)× 409 Conflict`) |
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
npm test          # 55 Vitest unit tests
npm run build     # TypeScript check + Vite code-split production build
npm run preview   # Preview production dist/ on http://localhost:4340
```

### Run `.NET 10` Backend & Integration Tests Locally
```bash
dotnet test backend/NordicAtelier.sln --verbosity normal
dotnet run --project backend/src/NordicAtelier.Api/NordicAtelier.Api.csproj
```

---

## 4-Gate Production Verification Summary

| Verification Gate | Command / Target | Result |
|---|---|---|
| **Gate 1 — Frontend Unit Tests** | `npm test` (Vitest) | **55 / 55 passed** (28 spatial/BOM/VietQR + 27 material optimizer/Kelvin/solver) |
| **Gate 2 — Frontend Build & Code Split** | `npm run build` (`tsc -b && vite build`) | **0 errors** · Entry JS `51.66 kB` (`16.58 kB` gzip) · 12 split chunks |
| **Gate 3 — `.NET 10` Backend & Race Tests** | `dotnet test backend/NordicAtelier.sln` | **27 / 27 passed** (`0` warnings, `TreatWarningsAsErrors=true`, 10-way concurrent race verified) |
| **Gate 4 — Headless Playwright E2E** | `1440×900` & `390×844` vs `vite preview` | **0 console errors · 0 page errors · 0 failed requests · 0px horizontal overflow** |
