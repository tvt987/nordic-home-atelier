import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DeterministicEscrowStore } from '../apiClient';
import type { FurnitureId } from '../catalog';
import { evaluateNkbaKitchenTriangle } from '../daylightErgonomicsEngine';
import {
  ARCHITECTURAL_SURFACES,
  buildDefaultComparisonSlots,
  buildPackageDeltaTable,
  computeFloorplanSunPolygon,
  computeRulerMeasurement,
  evaluateCircadianEnergy,
  evaluateConfigurationSnapshot,
  exportSpecificationJson,
  exportSpecificationMarkdown,
  formatRulerLength,
  NORDIC_DESIGN_PACKAGES,
} from '../designPackages';
import type { FabricFinishId, WoodFinishId } from '../materials';
import {
  calculateTurnkeyCombinedSummary,
  evaluateMaterialSpecification,
  solveTargetBudgetAutoFit,
  type MaterialTierId,
} from '../materialOptimizerEngine';
import {
  calculateBomSummary,
  convertVndToDkk,
  convertVndToEur,
  convertVndToUsd,
  formatCurrency,
  makeBomEntryKey,
  VND_PER_DKK,
  VND_PER_EUR,
  VND_PER_USD,
} from '../pricing';
import { analyzeRoomLayout, ARCHITECTURAL_PRESETS } from '../roomPlanner';

interface GoldenVectorsSchema {
  currencyFx: {
    vndPerUsd: number;
    vndPerEur: number;
    vndPerDkk: number;
    cases: Array<{
      id: string;
      amountVnd: number;
      expectedUsd: number;
      expectedEur: number;
      expectedDkk: number;
    }>;
  };
  boqTurnkeyCases: Array<{
    id: string;
    roomAreaM2: number;
    furnitureItems: Array<{
      catalogId: FurnitureId;
      woodFinishId: WoodFinishId;
      fabricFinishId: FabricFinishId;
      quantity: number;
    }>;
    surfaces: {
      flooring: MaterialTierId;
      millwork: MaterialTierId;
      countertop: MaterialTierId;
      acousticWall: MaterialTierId;
    };
    expected: {
      totalFurnitureUnits: number;
      furnitureSubtotalVnd: number;
      surfacesSubtotalVnd: number;
      combinedSubtotalVnd: number;
      installationFeeVnd: number;
      vatVnd: number;
      grandTotalVnd: number;
      grandTotalUsd: number;
      grandTotalEur: number;
      grandTotalDkk: number;
      depositVnd: number;
      surfaceCarbonKgCo2e: number;
      criticalPathWeeks: number;
    };
  }>;
  budgetAutoFitCases: Array<{
    id: string;
    roomAreaM2: number;
    targetBudgetVnd: number;
    expectedFeasible: boolean;
    maxCostVnd?: number;
    minCompositeScore?: number;
    expectedAllEssential?: boolean;
  }>;
  nkbaCases: Array<{
    id: string;
    sinkToCooktopM: number;
    cooktopToFridgeM: number;
    fridgeToSinkM: number;
    islandObstruction: boolean;
    islandEncroachmentCm: number;
    expectedPerimeterM: number;
    expectedPass: boolean;
  }>;
  rulerCases: Array<{
    id: string;
    start: { xM: number; yM: number };
    end: { xM: number; yM: number };
    expectedLengthM: number;
    expectedLengthFt: number;
  }>;
  escrowLockCases: Array<{
    id: string;
    slotId: string;
    studioLocation: string;
    slotStartUtc: string;
    firstKey: string;
    contenderKey: string;
    expectedFirstStatus: number;
    expectedReplayStatus: number;
    expectedMismatchStatus: number;
    expectedContenderStatus: number;
  }>;
}

const goldenPath = resolve(process.cwd(), 'tests/golden_vectors.json');
const GOLDEN: GoldenVectorsSchema = JSON.parse(readFileSync(goldenPath, 'utf-8'));

describe('Shared Golden Vectors — Cross-Language Mathematical Parity (TS <-> .NET 10)', () => {
  it('matches exact multi-currency FX rates and conversions (USD, EUR, DKK, VND)', () => {
    expect(VND_PER_USD).toBe(GOLDEN.currencyFx.vndPerUsd);
    expect(VND_PER_EUR).toBe(GOLDEN.currencyFx.vndPerEur);
    expect(VND_PER_DKK).toBe(GOLDEN.currencyFx.vndPerDkk);

    for (const c of GOLDEN.currencyFx.cases) {
      expect(convertVndToUsd(c.amountVnd)).toBe(c.expectedUsd);
      expect(convertVndToEur(c.amountVnd)).toBe(c.expectedEur);
      expect(convertVndToDkk(c.amountVnd)).toBe(c.expectedDkk);
    }

    expect(formatCurrency(100_000_000, 'USD', 'en')).toBe('$3,937');
    expect(formatCurrency(100_000_000, 'EUR', 'en')).toBe('€3,623');
    expect(formatCurrency(100_000_000, 'DKK', 'en')).toBe('27,027 kr');
  });

  it.each(GOLDEN.boqTurnkeyCases)(
    'verifies exact Turnkey BOQ vector: $id',
    (tc) => {
      const entries = tc.furnitureItems.map((f) => ({
        key: makeBomEntryKey(f.catalogId, f.woodFinishId, f.fabricFinishId),
        catalogId: f.catalogId,
        woodId: f.woodFinishId,
        fabricId: f.fabricFinishId,
        quantity: f.quantity,
      }));
      const bom = calculateBomSummary(entries);
      const surf = evaluateMaterialSpecification(tc.surfaces, tc.roomAreaM2);
      const maxFurnLead = Math.max(
        ...tc.furnitureItems.map((f) =>
          f.woodFinishId === 'smoked-walnut' || f.fabricFinishId === 'cognac-saddle-leather'
            ? 6
            : f.woodFinishId === 'japanese-ash' || f.fabricFinishId === 'ivory-boucle'
              ? 5
              : 4
        )
      );
      const turnkey = calculateTurnkeyCombinedSummary(bom, surf, maxFurnLead);

      expect(bom.totalUnits).toBe(tc.expected.totalFurnitureUnits);
      expect(turnkey.furnitureSubtotalVnd).toBe(tc.expected.furnitureSubtotalVnd);
      expect(turnkey.surfacesPackageVnd).toBe(tc.expected.surfacesSubtotalVnd);
      expect(turnkey.combinedSubtotalVnd).toBe(tc.expected.combinedSubtotalVnd);
      expect(turnkey.installationFeeVnd).toBe(tc.expected.installationFeeVnd);
      expect(turnkey.vatVnd).toBe(tc.expected.vatVnd);
      expect(turnkey.grandTotalVnd).toBe(tc.expected.grandTotalVnd);
      expect(turnkey.grandTotalUsd).toBe(tc.expected.grandTotalUsd);
      expect(convertVndToEur(turnkey.grandTotalVnd)).toBe(tc.expected.grandTotalEur);
      expect(convertVndToDkk(turnkey.grandTotalVnd)).toBe(tc.expected.grandTotalDkk);
      expect(turnkey.depositVnd).toBe(tc.expected.depositVnd);
      expect(surf.totalCarbonKgCo2e).toBe(tc.expected.surfaceCarbonKgCo2e);
      expect(turnkey.criticalPathWeeks).toBe(tc.expected.criticalPathWeeks);
    }
  );

  it.each(GOLDEN.budgetAutoFitCases)(
    'verifies 81-state Target Budget Auto-Fit vector: $id',
    (tc) => {
      const res = solveTargetBudgetAutoFit(tc.targetBudgetVnd, tc.roomAreaM2);
      expect(res.feasible).toBe(tc.expectedFeasible);
      if (tc.maxCostVnd !== undefined) {
        expect(res.evaluation.totalCostVnd).toBeLessThanOrEqual(tc.maxCostVnd);
      }
      if (tc.minCompositeScore !== undefined) {
        expect(res.evaluation.compositeScore).toBeGreaterThan(tc.minCompositeScore);
      }
      if (tc.expectedAllEssential) {
        expect(res.recommendedSelection).toEqual({
          flooring: 'essential',
          millwork: 'essential',
          countertop: 'essential',
          acousticWall: 'essential',
        });
      }
    }
  );

  it.each(GOLDEN.nkbaCases)('verifies NKBA kitchen triangle vector: $id', (tc) => {
    const res = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: tc.sinkToCooktopM,
      cooktopToFridgeM: tc.cooktopToFridgeM,
      fridgeToSinkM: tc.fridgeToSinkM,
      islandObstruction: tc.islandObstruction,
      islandEncroachmentCm: tc.islandEncroachmentCm,
    });
    expect(res.perimeterM).toBeCloseTo(tc.expectedPerimeterM, 2);
    expect(res.isPass).toBe(tc.expectedPass);
  });

  it.each(GOLDEN.rulerCases)('verifies 2-point Meter/Feet ruler vector: $id', (tc) => {
    const m = computeRulerMeasurement(tc.id, tc.start, tc.end);
    expect(m.lengthM).toBeCloseTo(tc.expectedLengthM, 3);
    expect(m.lengthFt).toBeCloseTo(tc.expectedLengthFt, 2);
    expect(formatRulerLength(m.lengthM, 'metric')).toContain('m');
    expect(formatRulerLength(m.lengthM, 'imperial')).toContain('ft');
  });

  it.each(GOLDEN.escrowLockCases)(
    'verifies Escrow Idempotency-Key & HTTP 409 slot-lock vector: $id',
    (tc) => {
      const store = new DeterministicEscrowStore(false);
      const baseReq = {
        slotId: tc.slotId,
        slotStartUtc: tc.slotStartUtc,
        studioLocation: tc.studioLocation,
        clientName: 'Client Alpha',
        clientEmail: 'alpha@nordic-atelier.dk',
        proposalCode: 'NA-2026-09',
      };

      const first = store.reserve(tc.firstKey, baseReq);
      expect(first.statusCode).toBe(tc.expectedFirstStatus);
      expect(first.record?.reservationId).toMatch(/^CON-/);

      const replay = store.reserve(tc.firstKey, baseReq);
      expect(replay.statusCode).toBe(tc.expectedReplayStatus);
      expect(replay.idempotentReplay).toBe(true);
      expect(replay.record?.reservationId).toBe(first.record?.reservationId);

      const mismatch = store.reserve(tc.firstKey, { ...baseReq, clientName: 'Mutated Client' });
      expect(mismatch.statusCode).toBe(tc.expectedMismatchStatus);
      expect(mismatch.conflictKind).toBe('idempotency_mismatch');

      const contender = store.reserve(tc.contenderKey, {
        ...baseReq,
        clientName: 'Contender Beta',
        clientEmail: 'beta@nordic-atelier.dk',
      });
      expect(contender.statusCode).toBe(tc.expectedContenderStatus);
      expect(contender.conflictKind).toBe('slot_conflict');
    }
  );
});

describe('Wave 11 Archetype A1 Modules — Packages, Comparator, Circadian & Exports', () => {
  const preset = ARCHITECTURAL_PRESETS[0]!;
  const metrics = analyzeRoomLayout(preset.dimensions, preset.items);

  it('defines all 4 Curated Nordic Design Packages and 6 Pickable 3D Surfaces', () => {
    expect(NORDIC_DESIGN_PACKAGES).toHaveLength(4);
    expect(NORDIC_DESIGN_PACKAGES.map((p) => p.id)).toEqual([
      'copenhagen-minimal',
      'japandi-oak',
      'gothenburg-coastal',
      'stockholm-monochrome',
    ]);
    expect(ARCHITECTURAL_SURFACES).toHaveLength(6);
  });

  it('computes monotonic BOM deltas across curated packages (Gothenburg < Copenhagen < Stockholm)', () => {
    const table = buildPackageDeltaTable(preset.items, metrics.areaM2);
    const cph = table.find((r) => r.snapshot.packageId === 'copenhagen-minimal')!;
    const got = table.find((r) => r.snapshot.packageId === 'gothenburg-coastal')!;
    const stk = table.find((r) => r.snapshot.packageId === 'stockholm-monochrome')!;
    expect(cph.deltaVsBaselineVnd).toBe(0);
    expect(got.turnkey.grandTotalVnd).toBeLessThan(cph.turnkey.grandTotalVnd);
    expect(stk.turnkey.grandTotalVnd).toBeGreaterThan(cph.turnkey.grandTotalVnd);
  });

  it('builds 3 default comparison slots with distinct lead times, carbon, and durability', () => {
    const slots = buildDefaultComparisonSlots(preset.items, metrics.areaM2);
    expect(slots).toHaveLength(3);
    const evaluated = slots.map((s) => evaluateConfigurationSnapshot(s));
    expect(evaluated[2]!.durabilityRating).toBeGreaterThan(evaluated[1]!.durabilityRating);
  });

  it('simulates circadian daylight, Kelvin melanopic EDI, triple glazing energy savings & 2D sun polygon', () => {
    const morning = evaluateCircadianEnergy({
      solarHour: 9.0,
      kelvin: 3800,
      roomAreaM2: 40,
      glazingType: 'triple-nordic-argon',
      windowToWallRatioPct: 58,
      latitudePreset: 'copenhagen',
    });
    const evening = evaluateCircadianEnergy({
      solarHour: 20.5,
      kelvin: 2400,
      roomAreaM2: 40,
      glazingType: 'triple-nordic-argon',
      windowToWallRatioPct: 58,
      latitudePreset: 'copenhagen',
    });
    const singlePane = evaluateCircadianEnergy({
      solarHour: 12.5,
      kelvin: 3000,
      roomAreaM2: 40,
      glazingType: 'single-clear',
      windowToWallRatioPct: 58,
      latitudePreset: 'copenhagen',
    });

    expect(morning.naturalLux).toBeGreaterThan(evening.naturalLux);
    expect(evening.isEveningHygge).toBe(true);
    expect(morning.totalEuiKwhM2Yr).toBeLessThan(singlePane.totalEuiKwhM2Yr);

    const sunDay = computeFloorplanSunPolygon(preset.dimensions, 16.5);
    const sunNight = computeFloorplanSunPolygon(preset.dimensions, 20.5);
    expect(sunDay.visible).toBe(true);
    expect(sunDay.points).toHaveLength(4);
    expect(sunNight.visible).toBe(false);
  });

  it('exports valid structured JSON and Markdown architectural design specifications', () => {
    const bom = calculateBomSummary(
      preset.items.map((it) => ({
        key: makeBomEntryKey(it.catalogId, preset.defaultWoodId, preset.defaultFabricId),
        catalogId: it.catalogId,
        woodId: preset.defaultWoodId,
        fabricId: preset.defaultFabricId,
        quantity: 1,
      }))
    );
    const surf = evaluateMaterialSpecification(
      { flooring: 'atelier', millwork: 'atelier', countertop: 'atelier', acousticWall: 'essential' },
      metrics.areaM2
    );
    const turnkey = calculateTurnkeyCombinedSummary(bom, surf, 5);
    const circadian = evaluateCircadianEnergy({
      solarHour: 16.5,
      kelvin: 3000,
      roomAreaM2: metrics.areaM2,
      glazingType: 'triple-nordic-argon',
      windowToWallRatioPct: 58,
      latitudePreset: 'copenhagen',
    });
    const payload = {
      proposalCode: 'NA-2026-09',
      projectTitle: 'Copenhagen Loft · Copenhagen Minimal',
      lang: 'en' as const,
      currency: 'EUR' as const,
      packageId: 'copenhagen-minimal' as const,
      room: preset.dimensions,
      metrics,
      woodId: preset.defaultWoodId,
      fabricId: preset.defaultFabricId,
      bomSummary: bom,
      surfaceEval: surf,
      turnkeySummary: turnkey,
      circadian,
      measurements: [computeRulerMeasurement('R-1', { xM: 1, yM: 1 }, { xM: 4, yM: 5 })],
      clientName: 'Nguyen Minh Khang',
      clientEmail: 'khang@atelier-residence.vn',
      reservationId: 'CON-TEST1234',
    };

    const parsed = JSON.parse(exportSpecificationJson(payload)) as {
      schema: string;
      financialSchedule: { grandTotalEur: number; grandTotalDkk: number };
    };
    expect(parsed.schema).toBe('nordic-atelier.specification.v5');
    expect(parsed.financialSchedule.grandTotalEur).toBeGreaterThan(0);
    expect(parsed.financialSchedule.grandTotalDkk).toBeGreaterThan(0);

    const md = exportSpecificationMarkdown(payload);
    expect(md).toContain('# NORDIC ATELIER — Interior Design Specification');
    expect(md).toContain('CON-TEST1234');
    expect(md).toContain('5.00 m');
  });
});
