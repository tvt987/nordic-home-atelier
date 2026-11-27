# ADR-001: Millimeter-Precision 2D AABB Collision & Ergonomic Corridor Clearance Validation

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect — Nordic Home Atelier)
- **Scope**: `src/engines/roomPlanner.ts`, `backend/src/NordicAtelier.Domain/Spatial/FloorplanValidator.cs`

---

## 1. Context & Architectural Problem

Bespoke architectural interior commissioning routinely suffers costly on-site rework when client floorplans contain:
1. Unchecked **furniture overlaps** caused by 90°/270° piece rotations near structural walls.
2. **Boundary overflows** where oversized joinery (e.g., `2400mm` Bookshelf Wall or `2800mm` L-Shaped Sofa) intrudes past room perimeters.
3. **Sub-ergonomic walkway corridors** that look plausible in mood boards but fail daily human circulation and Nordic universal accessibility codes.

Additionally, floating-point meter arithmetic (`0.1 + 0.2 !== 0.3`) introduces boundary flicker during edge-touching checks (`x1 + w1 == x2`) and causes client-server validation drift when browsers serialize layout payloads to the backend API.

---

## 2. Decision

We adopt a **dual-tier deterministic integer-millimeter 2D Axis-Aligned Bounding Box (AABB) validation architecture**:

### 2.1 Integer Millimeter Canonical Representation on the `.NET 10` Backend
- Every furniture piece in `AtelierCatalog` stores exact integer millimeter footprints (`WidthMm`, `DepthMm`, `HeightMm`, `ClearanceMm`).
- Rotation is strictly constrained to orthogonal architectural increments (`0° | 90° | 180° | 270°`); non-orthogonal angles fail fast with `400 Bad Request` RFC 9457 `ValidationProblemDetails`.
- At `90°` and `270°`, bounding dimensions deterministically swap:
  $$W_{\text{eff}} = D_{\text{catalog}}, \quad D_{\text{eff}} = W_{\text{catalog}}$$
- All overlap and wall-overflow math executes in exact `Int32` millimeters, eliminating IEEE-754 rounding ambiguity on zero-gap edge touches.

### 2.2 Layer-Aware Solid vs. Floor-Textile Separation
- Floor-layer textiles (`IsRug = true`, e.g., `boucle-rug`) contribute to `RugFootprintM2` and are validated against room wall boundaries, **but are excluded from solid-object AABB collision and corridor clearance pairs** so sofas, lounge chairs, and coffee tables rest legitimately on woven wool rugs without false-positive alerts.

### 2.3 Two-Tier Ergonomic Walkway Thresholds
- **Interactive Client Drafting Canvas (`600mm` / `60 cm`)**: `roomPlanner.ts` retains `MIN_WALKWAY_CLEARANCE_M = 0.6` for rapid interactive residential drafting feedback on the 50mm snap grid.
- **Authoritative `.NET 10` Architectural Audit API (`800mm` / `80 cm`)**: `POST /api/v1/floorplan/validate` enforces the stricter Scandinavian universal corridor standard (`DefaultMinCorridorClearanceMm = 800`), computing exact Euclidean edge-to-edge gap:
  $$\Delta x = \max(0, x_A - r_B, x_B - r_A), \quad \Delta y = \max(0, y_A - b_B, y_B - b_A), \quad g = \text{round}\!\left(\sqrt{\Delta x^2 + \Delta y^2}\right)$$
  Whenever $g < 800\text{ mm}$, the API returns a structured `ClearanceViolation` with `ActualGapMm`, `RequiredClearanceMm`, and exact `DeficitMm`.

### 2.4 Circulation Ratio & Status Classification
- Solid floor-area utilization is computed as $\text{Utilization\%} = \min\!\left(100, \frac{A_{\text{solid}}}{A_{\text{room}}} \times 100\right)$.
- `CirculationPass` requires zero collisions, zero wall overflows, zero corridor violations, AND $\text{Utilization\%} \le 55\%$.

---

## 3. Alternatives Considered

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **Polygon SAT (Separating Axis Theorem) with arbitrary angles** | Supports diagonal furniture placement | Higher complexity; bespoke architectural millwork & plinth sofas follow orthogonal wall grids (`0/90/180/270°`) | Rejected for v2.0 |
| **Client-only validation in TypeScript** | Zero backend hop | Unverifiable for formal turnkey BOQ sign-off, ERP handoff, or multi-client API integrations | Rejected |
| **Dual Client (50mm interactive) + `.NET 10` Millimeter AABB API (800mm code audit)** | Sub-millisecond drag UX + deterministic authoritative compliance report | Requires maintaining catalog parity between TS & C# | **Accepted** |

---

## 4. Consequences & Verification

- **Algorithmic Complexity**: $O(N^2)$ pairwise checks for $N \le 40$ pieces in a residential room evaluates in `< 0.05 ms` on `.NET 10` with zero heap churn outside result DTOs.
- **Verified By**:
  - Frontend: 28 Vitest assertions in `src/engines/__tests__/nordicEngines.test.ts`.
  - Backend: 11 xUnit + `WebApplicationFactory<Program>` tests in `backend/tests/NordicAtelier.Api.Tests/SpatialValidationTests.cs` covering AABB overlaps, 90°/270° bounding-box rotation swaps, `< 800mm` corridor deficit reporting, exact wall-overflow distances across all 4 walls, rug-layer exemption, and utilization congestion thresholds.
