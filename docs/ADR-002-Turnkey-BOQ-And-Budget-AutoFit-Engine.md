# ADR-002: Turnkey Architectural BOQ Engine, Target-Budget Auto-Fit Solver & Idempotent Studio Booking

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect — Nordic Home Atelier)
- **Scope**: `src/engines/materialOptimizerEngine.ts`, `backend/src/NordicAtelier.Domain/Boq/TurnkeyBoqCalculator.cs`, `backend/src/NordicAtelier.Domain/Consultations/ConsultationBookingStore.cs`

---

## 1. Context & Business Problem

Luxury interior architecture proposals rarely fail because of furniture pricing alone—they stall when clients attempt to balance **4 structural interior surfaces** (*Flooring*, *Millwork & Cabinetry*, *Countertop & Stone*, *Acoustic Wall Finish*) against three competing constraints:
1. **Strict Turnkey Budget Cap** (in VND or USD, inclusive of 6% white-glove installation and 8% VAT).
2. **Upfront Embodied Carbon (`kg CO₂e`) & Material Sustainability** (e.g., natural honed Roman Travertine carries lower embodied carbon per m² than high-kiln sintered stone despite a higher artisanal unit price).
3. **Parallel Procurement Critical-Path Lead Time** (total handover lead time is bounded by $\max_i(\text{leadWeeks}_i)$, not $\sum_i$).

Separately, private gallery architect consultations suffer double-booking race conditions and duplicate submissions when clients retry slow mobile requests.

---

## 2. Decision

### 2.1 Deterministic 81-State Exhaustive Target Budget Auto-Fit Solver
- With 4 interior surfaces and 3 Scandinavian tiers (`essential`, `atelier`, `collector`), the entire specification state space contains exactly $3^4 = 81$ discrete configurations.
- Rather than applying a greedy heuristic (which can get trapped in suboptimal local minima when upgrading high-area surfaces like Flooring before high-impact low-area surfaces like Stone Countertops), both TypeScript (`solveTargetBudgetAutoFit`) and `.NET 10` (`TurnkeyBoqCalculator.SolveTargetBudgetAutoFit`) evaluate all **81 states deterministically**:
  1. Filter feasible candidates satisfying $\text{TotalCostVnd}(s) \le B_{\text{target}}$.
  2. Maximize the weighted composite architectural score:
     $$S(s) = 0.55 \cdot \text{Aesthetic}(s) + 0.45 \cdot \text{Durability}(s)$$
  3. Break score ties by **lowest embodied carbon (`kg CO₂e`)**, then **lowest cost (`VND`)**.
  4. If $B_{\text{target}}$ falls below the all-`essential` cost floor, return `Feasible = false` with the all-`essential` baseline and exact negative `BudgetDeltaVnd` shortfall so the client receives transparent, actionable feedback rather than an opaque error.

### 2.2 Architectural Rounding & Tax Schedule Parity
- Individual surface lines scale by room floor area using calibrated interior surface factors (`1.00×` Flooring, `0.42×` Millwork elevation, `0.18×` Countertop slabs, `1.15×` Acoustic Wall perimeter) rounded to the nearest `10,000 VND`.
- Turnkey totals apply `6%` White-Glove Installation, `8%` Architectural VAT on `(Subtotal + Installation)`, and `30%` Bespoke Joinery Deposit, rounded to `100,000 VND` (`MidpointRounding.AwayFromZero`) for clean VietQR EMVCo settlement.
- Critical-path lead time is strictly computed as $\max(\text{furnitureLeadWeeks}, \max_i(\text{surfaceLeadWeeks}_i))$ reflecting parallel workshop fabrication.

### 2.3 Race-Safe Idempotent Studio Consultation Reservations (`POST /api/v1/consultations/reserve`)
- Every booking request mandates an `Idempotency-Key` HTTP header (`400 Bad Request` if missing).
- A canonical SHA-256 hash of the normalized reservation payload is stored alongside the reservation record under a `.NET 10` `System.Threading.Lock` critical section:
  - **Same key + same payload hash** → deterministic **`200 OK`** replay with `X-Idempotent-Replay: true` (exact original `ReservationId` & `ReservedAtUtc`).
  - **Same key + mutated payload hash** → **`409 Conflict`** preventing silent parameter tampering.
  - **Concurrent distinct keys competing for the same `(StudioLocation, SlotId)`** → atomic check-and-insert guarantees strictly **`1× 201 Created`** and **`(N-1)× 409 Conflict`**.
- In multi-replica deployments (`docker-compose.yml`), the `IConsultationBookingStore` abstraction maps cleanly to a PostgreSQL `UNIQUE (studio_location, slot_id)` constraint paired with a Redis idempotency cache.

---

## 3. Alternatives Considered

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| **Greedy value-per-VND surface upgrade heuristic** | Fast on large spaces | Can miss globally optimal combination for tight budgets on 4 surfaces | Rejected |
| **Integer Linear Programming (ILP) external solver** | Generalizes to 100+ variables | Heavy native dependency, overkill for $3^4 = 81$ states | Rejected |
| **Exhaustive 81-state deterministic enumeration in TS + C#** | Provably globally optimal, `< 0.1 ms` runtime, zero external solver dependencies, 100% deterministic | Requires refactoring only if surfaces exceed ~12 | **Accepted** |

---

## 4. Consequences & Verification

- **Frontend Code-Splitting**: Wrapping `MaterialTradeoffLab`, `RoomPlannerSection`, `BomCheckoutSection`, `MaterialRenovationSection`, `CollectionSection`, and `PrintableProposal` in `React.lazy` + Vite `manualChunks` (`react`, `engines`, `qrcode`) reduced initial entry JavaScript from `388.52 kB` down to `51.66 kB` (`16.58 kB` gzip).
- **Verified By**:
  - Frontend: 27 Vitest tests in `src/engines/__tests__/materialOptimizer.test.ts` (including optimality proof checking the solver against all 81 combinations).
  - Backend: 16 xUnit + `WebApplicationFactory<Program>` tests across `BoqCalculationTests.cs` and `ConsultationIdempotencyTests.cs` (including a 10-way `Task.WhenAll` concurrent race verified to produce strictly `1× 201 Created` + `9× 409 Conflict`).
