# ADR-003: Dual-Runtime Building-Science Physics Parity (EN 17037 Daylight, Wienold DGP, NKBA Work-Triangle & Sabine RT60)

- **Status**: Accepted (Shipped in v3.0)
- **Date**: 2026-11-28
- **Author**: TVT Studio — Truong Van Tinh

---

## Context

High-ticket residential interior architecture engagements ($30k–$150k+ turnkey commissions) across tropical (Saigon `10.8°N`) and Nordic (Copenhagen `55.7°N`) climates fail most frequently not on mood-boards, but on **building-science defects**:

1. **Solar Overheating & Glare**: Floor-to-ceiling West glazing in Saigon with single clear glass creates `> 200 W/m²` (`> 680 BTU/m²`) cooling spikes and disturbing glare, while Copenhagen winter low-angle South sun (`~10.9°` altitude) penetrates deep across living spaces.
2. **Kitchen Ergonomics Violations**: Kitchen islands placed without respecting NKBA (`National Kitchen & Bath Association`) work-triangle rules (`1.22m–2.74m` legs, `4.0m–7.9m` perimeter, `<= 30cm` island encroachment) degrade daily usability.
3. **Hard-Surface Reverberation**: Minimalist microcement and glazed residential spaces routinely exceed `RT60 > 1.2s`, creating fatiguing flutter echo instead of the `0.35s–0.55s` **Scandinavian Calm** acoustic envelope.

Clients need instant, sub-millisecond interactive simulations in the browser AND a deterministic, auditable server-side `.NET 10` endpoint (`POST /api/v1/spatial/daylight-ergonomics`) for proposal validation and enterprise API integration.

---

## Architectural Decision

We implement a **zero-dependency deterministic physics engine** mirrored **1:1** between:

- **Frontend (TypeScript)**: `src/engines/daylightErgonomicsEngine.ts` (code-split into lazy chunk `daylight-engine`, loaded on demand by `DaylightErgonomicsLab.tsx`).
- **Backend (`.NET 10`)**: `backend/src/NordicAtelier.Domain/Spatial/DaylightErgonomicsService.cs` exposed via `POST /api/v1/spatial/daylight-ergonomics`.

### Key Engineering Choices

1. **Daylight Factor (BRE / CIBSE Lynes Equation)**:
   - $\text{DF}_{avg} (\%) = \frac{T_{vis} \cdot M_f \cdot A_g \cdot \theta}{A_{total} \cdot (1 - R^2)} \cdot \text{depthModifier}$ with $R = 0.56$, $\theta = 72^\circ$, and depth-ratio attenuation beyond `depth / ceilingHeight > 1.8`.
2. **11-Step Clear-Sky Spherical Solar Integration**:
   - Integrates solar altitude $\alpha$, azimuth $\gamma_s$, Meinel clear-sky normal irradiance $I_{dn}$, and vertical facade incidence $\cos\theta$ across hourly offsets `h = -5..+5` for `Saigon (10.8°N)` and `Copenhagen (55.7°N)` across Summer Solstice (`+23.44°`), Equinox (`0°`), and Winter Solstice (`-23.44°`).
   - Outputs floor-normalized `solarHeatGainWm2`, `solarCoolingLoadBtuM2` (`× 3.41214`), 4 monotonically decaying depth lux contours, and Wienold simplified `DGP` (`Imperceptible < 0.35`, `Perceptible 0.35–0.40`, `Disturbing >= 0.40`).
3. **NKBA Work-Triangle Projection Auto-Optimizer**:
   - Enforces `1.22m–2.74m` per leg, `4.00m–7.90m` perimeter, `<= 30cm` encroachment, and Euclidean triangle inequality.
   - `optimizeNkbaKitchenTriangle` / `OptimizeNkbaKitchen` deterministically projects any arbitrary input (including extreme degenerate or obstructed layouts) into a valid `ERGONOMIC PASS` in O(1) bounded iterations without external LP solvers.
4. **Sabine Acoustic Comfort (`RT60 = 0.161 * V / A`)**:
   - Partitions real room wall/floor/glazing areas across 4 interactive Scandinavian materials: Nordic Oak Acoustic Slats (`α = 0.68`), Bouclé Drapery (`α = 0.55`), Hand-Loomed Wool Rug (`α = 0.42`), and Exposed Microcement (`α = 0.03`), plus architectural shell baseline, targeting the `0.35s–0.55s` **Scandinavian Calm** living band.

---

## Consequences

- **Positive**: Sub-millisecond browser feedback with zero server round-trip latency during slider scrubbing, backed by authoritative `.NET 10` HTTP validation (`400 BadRequest` ProblemDetails on invalid payloads) and OpenAPI 3.1 contract parity.
- **Positive**: Initial entry JavaScript stays `< 60 kB` because both `DaylightErgonomicsLab` and `daylightErgonomicsEngine` load via lazy `React.lazy` chunks.
- **Trade-off**: Equations and rounding constants (`MidpointRounding.AwayFromZero` vs `Math.round`) must remain synchronized across TS and C#, which is enforced by parallel Vitest (`28` tests) and `.NET 10` xUnit (`14` tests) suites.
