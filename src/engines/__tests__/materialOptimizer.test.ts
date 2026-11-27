import { describe, expect, it } from 'vitest';
import {
  applyKelvinTintToHex,
  calculateTurnkeyCombinedSummary,
  clampSpecAreaM2,
  computeCircadianKelvinProfile,
  DEFAULT_SURFACE_SELECTION,
  evaluateMaterialSpecification,
  getSurfaceMeta,
  getSurfaceOption,
  getSurfaceOptionsByCategory,
  getTierBenchmarks,
  MATERIAL_TIERS,
  MAX_KELVIN,
  MAX_SPEC_AREA_M2,
  MIN_KELVIN,
  MIN_SPEC_AREA_M2,
  solveTargetBudgetAutoFit,
  SURFACE_CATEGORIES,
  SURFACE_MATERIAL_CATALOG,
  type SurfaceTierSelection,
} from '../materialOptimizerEngine';
import { calculateBomSummary, makeBomEntryKey } from '../pricing';

describe('Material & Lighting Tradeoff Engine — Catalog & Area Scaling', () => {
  it('exposes exactly 4 interior surfaces and 3 Scandinavian material tiers (12 total options)', () => {
    expect(SURFACE_CATEGORIES).toHaveLength(4);
    expect(MATERIAL_TIERS).toHaveLength(3);
    expect(SURFACE_MATERIAL_CATALOG).toHaveLength(12);
    for (const surface of SURFACE_CATEGORIES) {
      expect(getSurfaceOptionsByCategory(surface.id)).toHaveLength(3);
    }
  });

  it('has strictly ascending VND/m², durability, and aesthetic ratings from Essential -> Atelier -> Collector on every surface', () => {
    for (const surface of SURFACE_CATEGORIES) {
      const t1 = getSurfaceOption(surface.id, 'essential');
      const t2 = getSurfaceOption(surface.id, 'atelier');
      const t3 = getSurfaceOption(surface.id, 'collector');
      expect(t2.costPerM2Vnd).toBeGreaterThan(t1.costPerM2Vnd);
      expect(t3.costPerM2Vnd).toBeGreaterThan(t2.costPerM2Vnd);
      expect(t2.durabilityRating).toBeGreaterThanOrEqual(t1.durabilityRating);
      expect(t3.durabilityRating).toBeGreaterThanOrEqual(t2.durabilityRating);
      expect(t2.aestheticRating).toBeGreaterThan(t1.aestheticRating);
      expect(t3.aestheticRating).toBeGreaterThan(t2.aestheticRating);
    }
  });

  it('clamps room area safely between MIN_SPEC_AREA_M2 and MAX_SPEC_AREA_M2', () => {
    expect(clampSpecAreaM2(2)).toBe(MIN_SPEC_AREA_M2);
    expect(clampSpecAreaM2(420)).toBe(MAX_SPEC_AREA_M2);
    expect(clampSpecAreaM2(Number.NaN)).toBe(36);
    expect(clampSpecAreaM2(39.96)).toBe(39.96);
  });

  it('scales surface effective area and total cost proportionally with room m²', () => {
    const eval30 = evaluateMaterialSpecification(DEFAULT_SURFACE_SELECTION, 30);
    const eval60 = evaluateMaterialSpecification(DEFAULT_SURFACE_SELECTION, 60);
    expect(eval60.totalCostVnd).toBeCloseTo(eval30.totalCostVnd * 2, -5);
    expect(eval60.costPerM2Vnd).toBeCloseTo(eval30.costPerM2Vnd, -5);
    expect(eval60.lines[0]?.effectiveAreaM2).toBe(60); // Flooring factor = 1.0
    expect(eval30.lines[0]?.effectiveAreaM2).toBe(30);
  });

  it('applies exact areaFactor per surface category (1.00, 0.42, 0.18, 1.15)', () => {
    const res = evaluateMaterialSpecification(DEFAULT_SURFACE_SELECTION, 50);
    const byId = new Map(res.lines.map((l) => [l.surfaceId, l]));
    expect(byId.get('flooring')?.effectiveAreaM2).toBe(50);
    expect(byId.get('millwork')?.effectiveAreaM2).toBe(21);
    expect(byId.get('countertop')?.effectiveAreaM2).toBe(9);
    expect(byId.get('acousticWall')?.effectiveAreaM2).toBe(57.5);
  });

  it('keeps surface durability and aesthetic ratings bounded within [1, 10]', () => {
    const benchmarks = getTierBenchmarks(40);
    for (const b of [benchmarks.essential, benchmarks.atelier, benchmarks.collector]) {
      expect(b.durabilityRating).toBeGreaterThanOrEqual(1);
      expect(b.durabilityRating).toBeLessThanOrEqual(10);
      expect(b.aestheticRating).toBeGreaterThanOrEqual(1);
      expect(b.aestheticRating).toBeLessThanOrEqual(10);
      expect(b.compositeScore).toBeGreaterThanOrEqual(1);
      expect(b.compositeScore).toBeLessThanOrEqual(10);
    }
  });

  it('computes accurate USD conversions alongside VND totals', () => {
    const eval40 = evaluateMaterialSpecification(DEFAULT_SURFACE_SELECTION, 40);
    expect(eval40.totalCostUsd).toBeGreaterThan(0);
    expect(eval40.costPerM2Usd).toBeGreaterThan(0);
    expect(eval40.totalCostVnd).toBeGreaterThan(eval40.totalCostUsd * 20_000);
  });

  it('throws cleanly on invalid surface category lookup', () => {
    expect(() => getSurfaceMeta('nonexistent' as never)).toThrow(/Unknown surface category/);
  });
});

describe('Material & Lighting Tradeoff Engine — Embodied Carbon & Critical-Path Lead Time', () => {
  it('sums embodied carbon across all 4 surfaces accurately in kg CO₂e', () => {
    const selection: SurfaceTierSelection = {
      flooring: 'essential', // 11.5 * 40 = 460
      millwork: 'essential', // 16.0 * 16.8 = 268.8
      countertop: 'essential', // 34.0 * 7.2 = 244.8
      acousticWall: 'essential', // 4.2 * 46 = 193.2
    };
    const res = evaluateMaterialSpecification(selection, 40);
    const expectedTotal = Math.round((460 + 268.8 + 244.8 + 193.2) * 10) / 10;
    expect(res.totalCarbonKgCo2e).toBeCloseTo(expectedTotal, 1);
    expect(res.carbonPerM2KgCo2e).toBeCloseTo(expectedTotal / 40, 1);
  });

  it('reflects lower embodied carbon for natural Roman Travertine vs synthetic Sintered Stone', () => {
    const sintered = evaluateMaterialSpecification(
      { ...DEFAULT_SURFACE_SELECTION, countertop: 'essential' },
      40
    );
    const travertine = evaluateMaterialSpecification(
      { ...DEFAULT_SURFACE_SELECTION, countertop: 'atelier' },
      40
    );
    expect(travertine.totalCarbonKgCo2e).toBeLessThan(sintered.totalCarbonKgCo2e);
  });

  it('computes critical-path lead time as MAX across surfaces (parallel procurement, not sum)', () => {
    const mixed: SurfaceTierSelection = {
      flooring: 'essential', // 2 wks
      millwork: 'collector', // 8 wks -> critical path!
      countertop: 'atelier', // 5 wks
      acousticWall: 'essential', // 1 wk
    };
    const res = evaluateMaterialSpecification(mixed, 40);
    expect(res.leadTimeCriticalPathWeeks).toBe(8);
  });

  it('updates critical-path lead time downward when bottleneck tier is reduced', () => {
    const fast: SurfaceTierSelection = {
      flooring: 'essential', // 2 wks
      millwork: 'essential', // 3 wks -> critical path
      countertop: 'essential', // 2 wks
      acousticWall: 'essential', // 1 wk
    };
    expect(evaluateMaterialSpecification(fast, 40).leadTimeCriticalPathWeeks).toBe(3);

    const wallUpgrade: SurfaceTierSelection = {
      ...fast,
      acousticWall: 'collector', // 6 wks -> becomes new critical path
    };
    expect(evaluateMaterialSpecification(wallUpgrade, 40).leadTimeCriticalPathWeeks).toBe(6);
  });

  it('produces strictly ordered cost benchmarks (Essential < Atelier < Collector)', () => {
    const b = getTierBenchmarks(45);
    expect(b.essential.totalCostVnd).toBeLessThan(b.atelier.totalCostVnd);
    expect(b.atelier.totalCostVnd).toBeLessThan(b.collector.totalCostVnd);
    expect(b.essential.compositeScore).toBeLessThan(b.atelier.compositeScore);
    expect(b.atelier.compositeScore).toBeLessThan(b.collector.compositeScore);
  });
});

describe('Circadian Lighting Kelvin Tuner (2400K–4000K)', () => {
  it('maps 2400K to Candlelight Evening with warm positive red shift and negative blue shift', () => {
    const p = computeCircadianKelvinProfile(2400);
    expect(p.kelvin).toBe(2400);
    expect(p.presetId).toBe('candlelight');
    expect(p.labelEn).toBe('Candlelight Evening');
    expect(p.rShift).toBeGreaterThan(0);
    expect(p.bShift).toBeLessThan(0);
    expect(p.criRating).toBeGreaterThanOrEqual(96);
  });

  it('maps 3000K to Warm Atelier gallery standard with peak CRI 98', () => {
    const p = computeCircadianKelvinProfile(3000);
    expect(p.kelvin).toBe(3000);
    expect(p.presetId).toBe('warm-atelier');
    expect(p.criRating).toBe(98);
    expect(p.overlayRgba.startsWith('rgba(')).toBe(true);
  });

  it('maps 4000K to Daylight Studio with cool positive blue shift and higher melanopic ratio', () => {
    const warm = computeCircadianKelvinProfile(2400);
    const cool = computeCircadianKelvinProfile(4000);
    expect(cool.presetId).toBe('daylight-studio');
    expect(cool.bShift).toBeGreaterThan(0);
    expect(cool.melanopicRatio).toBeGreaterThan(warm.melanopicRatio);
  });

  it('clamps out-of-range Kelvin inputs cleanly to [2400, 4000]', () => {
    expect(computeCircadianKelvinProfile(1200).kelvin).toBe(MIN_KELVIN);
    expect(computeCircadianKelvinProfile(9000).kelvin).toBe(MAX_KELVIN);
    expect(computeCircadianKelvinProfile(Number.NaN).kelvin).toBe(3000);
  });

  it('applies distinct color temperature tinting to material swatch hexes across 2400K vs 4000K', () => {
    const base = '#c8b291';
    const warmTinted = applyKelvinTintToHex(base, 2400);
    const coolTinted = applyKelvinTintToHex(base, 4000);
    expect(warmTinted).toMatch(/^#[0-9a-f]{6}$/);
    expect(coolTinted).toMatch(/^#[0-9a-f]{6}$/);
    expect(warmTinted).not.toBe(coolTinted);
    // Warm has higher red channel, cool has higher blue channel
    const warmR = Number.parseInt(warmTinted.slice(1, 3), 16);
    const coolR = Number.parseInt(coolTinted.slice(1, 3), 16);
    const warmB = Number.parseInt(warmTinted.slice(5, 7), 16);
    const coolB = Number.parseInt(coolTinted.slice(5, 7), 16);
    expect(warmR).toBeGreaterThan(coolR);
    expect(coolB).toBeGreaterThan(warmB);
  });
});

describe('Target Budget Auto-Fit Solver (81-State Deterministic Optimizer)', () => {
  it('selects all Bespoke Collector finishes when target budget covers ceiling', () => {
    const b = getTierBenchmarks(40);
    const solved = solveTargetBudgetAutoFit(b.collector.totalCostVnd + 50_000_000, 40);
    expect(solved.feasible).toBe(true);
    expect(solved.recommendedSelection).toEqual({
      flooring: 'collector',
      millwork: 'collector',
      countertop: 'collector',
      acousticWall: 'collector',
    });
    expect(solved.budgetDeltaVnd).toBe(50_000_000);
  });

  it('selects all Essential Nordic when budget exactly equals Essential floor', () => {
    const b = getTierBenchmarks(40);
    const solved = solveTargetBudgetAutoFit(b.essential.totalCostVnd, 40);
    expect(solved.feasible).toBe(true);
    expect(solved.recommendedSelection).toEqual({
      flooring: 'essential',
      millwork: 'essential',
      countertop: 'essential',
      acousticWall: 'essential',
    });
    expect(solved.budgetDeltaVnd).toBe(0);
  });

  it('strictly obeys targetBudgetVnd constraint across mid-range budgets and maximizes composite score', () => {
    const b = getTierBenchmarks(40);
    const midBudget = Math.round((b.essential.totalCostVnd + b.atelier.totalCostVnd) / 2);
    const solved = solveTargetBudgetAutoFit(midBudget, 40);

    expect(solved.feasible).toBe(true);
    expect(solved.evaluation.totalCostVnd).toBeLessThanOrEqual(midBudget);
    expect(solved.budgetDeltaVnd).toBeGreaterThanOrEqual(0);
    // Must beat uniform Essential composite score by strategically upgrading high-leverage surfaces
    expect(solved.evaluation.compositeScore).toBeGreaterThan(b.essential.compositeScore);
  });

  it('returns feasible=false with negative shortfall delta and Essential fallback when budget is below floor', () => {
    const b = getTierBenchmarks(40);
    const impossibleBudget = b.essential.totalCostVnd - 25_000_000;
    const solved = solveTargetBudgetAutoFit(impossibleBudget, 40);

    expect(solved.feasible).toBe(false);
    expect(solved.budgetDeltaVnd).toBe(-25_000_000);
    expect(solved.recommendedSelection).toEqual({
      flooring: 'essential',
      millwork: 'essential',
      countertop: 'essential',
      acousticWall: 'essential',
    });
  });

  it('tracks exact changedSurfaces and savingsVsCurrentVnd when solving from an expensive selection', () => {
    const expensive: SurfaceTierSelection = {
      flooring: 'collector',
      millwork: 'collector',
      countertop: 'collector',
      acousticWall: 'collector',
    };
    const b = getTierBenchmarks(40);
    const solved = solveTargetBudgetAutoFit(b.atelier.totalCostVnd, 40, expensive);
    expect(solved.feasible).toBe(true);
    expect(solved.savingsVsCurrentVnd).toBeGreaterThan(0);
    expect(solved.changedSurfaces.length).toBeGreaterThan(0);
  });

  it('is 100% deterministic across repeated invocations', () => {
    const a = solveTargetBudgetAutoFit(320_000_000, 42);
    const b = solveTargetBudgetAutoFit(320_000_000, 42);
    expect(a).toEqual(b);
  });

  it('never picks a strictly dominated combination when a higher-score feasible combo exists', () => {
    const roomArea = 38;
    const budget = 340_000_000;
    const solved = solveTargetBudgetAutoFit(budget, roomArea);
    expect(solved.feasible).toBe(true);

    const tiers = ['essential', 'atelier', 'collector'] as const;
    for (const f of tiers) {
      for (const m of tiers) {
        for (const c of tiers) {
          for (const w of tiers) {
            const candidate = evaluateMaterialSpecification(
              { flooring: f, millwork: m, countertop: c, acousticWall: w },
              roomArea
            );
            if (candidate.totalCostVnd <= budget) {
              expect(solved.evaluation.compositeScore).toBeGreaterThanOrEqual(
                candidate.compositeScore - 1e-9
              );
            }
          }
        }
      }
    }
  });
});

describe('Turnkey Combined BOQ Summary (Furniture + Architectural Surfaces)', () => {
  it('combines furniture BOM subtotal + architectural surfaces package with 6% install, 8% VAT & 30% deposit', () => {
    const furnitureBom = calculateBomSummary([
      {
        key: makeBomEntryKey('l-shaped-linen-sofa', 'danish-white-oak', 'belgian-oat-linen'),
        catalogId: 'l-shaped-linen-sofa',
        woodId: 'danish-white-oak',
        fabricId: 'belgian-oat-linen',
        quantity: 1,
      },
    ]);
    const surfaceEval = evaluateMaterialSpecification(DEFAULT_SURFACE_SELECTION, 40);
    const turnkey = calculateTurnkeyCombinedSummary(furnitureBom, surfaceEval, 4);

    expect(turnkey.furnitureSubtotalVnd).toBe(furnitureBom.subtotalVnd);
    expect(turnkey.surfacesPackageVnd).toBe(surfaceEval.totalCostVnd);
    expect(turnkey.combinedSubtotalVnd).toBe(furnitureBom.subtotalVnd + surfaceEval.totalCostVnd);
    expect(turnkey.grandTotalVnd).toBe(
      turnkey.combinedSubtotalVnd + turnkey.installationFeeVnd + turnkey.vatVnd
    );
    expect(turnkey.depositVnd).toBeGreaterThan(furnitureBom.depositVnd);
    expect(turnkey.criticalPathWeeks).toBe(Math.max(4, surfaceEval.leadTimeCriticalPathWeeks));
  });

  it('reverts cleanly to furniture-only totals when surfaceEval is null', () => {
    const furnitureBom = calculateBomSummary([
      {
        key: makeBomEntryKey('solid-oak-dining-table', 'danish-white-oak', 'belgian-oat-linen'),
        catalogId: 'solid-oak-dining-table',
        woodId: 'danish-white-oak',
        fabricId: 'belgian-oat-linen',
        quantity: 1,
      },
    ]);
    const turnkey = calculateTurnkeyCombinedSummary(furnitureBom, null, 4);
    expect(turnkey.surfacesPackageVnd).toBe(0);
    expect(turnkey.grandTotalVnd).toBe(furnitureBom.grandTotalVnd);
    expect(turnkey.depositVnd).toBe(furnitureBom.depositVnd);
  });
});
