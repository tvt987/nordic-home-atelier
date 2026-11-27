import { convertVndToUsd, INSTALLATION_RATE, VAT_RATE, DEPOSIT_RATE, type BomSummary } from './pricing';

export type SurfaceCategoryId = 'flooring' | 'millwork' | 'countertop' | 'acousticWall';
export type MaterialTierId = 'essential' | 'atelier' | 'collector';

export interface SurfaceCategoryMeta {
  id: SurfaceCategoryId;
  code: string;
  nameEn: string;
  nameVi: string;
  areaFactor: number;
  weightScore: number;
  scopeNoteEn: string;
  scopeNoteVi: string;
}

export interface SurfaceMaterialOption {
  id: string;
  surfaceId: SurfaceCategoryId;
  tier: MaterialTierId;
  sku: string;
  nameEn: string;
  nameVi: string;
  specNoteEn: string;
  specNoteVi: string;
  costPerM2Vnd: number;
  embodiedCarbonKgPerM2: number;
  leadTimeWeeks: number;
  durabilityRating: number; // 1.0 - 10.0
  aestheticRating: number; // 1.0 - 10.0
  swatchHex: string;
  accentHex: string;
}

export type SurfaceTierSelection = Record<SurfaceCategoryId, MaterialTierId>;

export interface SurfaceEvaluationLine {
  surfaceId: SurfaceCategoryId;
  surfaceNameEn: string;
  surfaceNameVi: string;
  tier: MaterialTierId;
  option: SurfaceMaterialOption;
  effectiveAreaM2: number;
  costVnd: number;
  costUsd: number;
  embodiedCarbonKgCo2e: number;
  leadTimeWeeks: number;
  durabilityRating: number;
  aestheticRating: number;
}

export interface MaterialSpecEvaluation {
  roomAreaM2: number;
  selection: SurfaceTierSelection;
  lines: SurfaceEvaluationLine[];
  totalCostVnd: number;
  totalCostUsd: number;
  costPerM2Vnd: number;
  costPerM2Usd: number;
  totalCarbonKgCo2e: number;
  carbonPerM2KgCo2e: number;
  leadTimeCriticalPathWeeks: number;
  durabilityRating: number;
  aestheticRating: number;
  compositeScore: number;
}

export interface CircadianKelvinProfile {
  kelvin: number;
  presetId: 'candlelight' | 'warm-atelier' | 'daylight-studio' | 'custom';
  labelEn: string;
  labelVi: string;
  moodNoteEn: string;
  moodNoteVi: string;
  criRating: number;
  melanopicRatio: number;
  tintHex: string;
  overlayRgba: string;
  rShift: number;
  gShift: number;
  bShift: number;
}

export interface BudgetAutoFitResult {
  feasible: boolean;
  targetBudgetVnd: number;
  recommendedSelection: SurfaceTierSelection;
  evaluation: MaterialSpecEvaluation;
  budgetDeltaVnd: number; // targetBudgetVnd - evaluation.totalCostVnd (>= 0 if within budget)
  budgetDeltaUsd: number;
  savingsVsCurrentVnd: number;
  changedSurfaces: SurfaceCategoryId[];
}

export interface TurnkeyCombinedBoqSummary {
  furnitureSubtotalVnd: number;
  surfacesPackageVnd: number;
  combinedSubtotalVnd: number;
  installationFeeVnd: number;
  vatVnd: number;
  grandTotalVnd: number;
  grandTotalUsd: number;
  depositVnd: number;
  depositUsd: number;
  totalEmbodiedCarbonKgCo2e: number;
  criticalPathWeeks: number;
}

export const MIN_SPEC_AREA_M2 = 9;
export const MAX_SPEC_AREA_M2 = 160;
export const MIN_KELVIN = 2400;
export const MAX_KELVIN = 4000;
export const DEFAULT_KELVIN = 3000;

export const MATERIAL_TIERS: readonly {
  id: MaterialTierId;
  nameEn: string;
  nameVi: string;
  badgeEn: string;
  badgeVi: string;
}[] = [
  {
    id: 'essential',
    nameEn: 'Essential Nordic',
    nameVi: 'Bắc Âu Tinh Gọn',
    badgeEn: 'T1 · Essential',
    badgeVi: 'T1 · Tinh Gọn',
  },
  {
    id: 'atelier',
    nameEn: 'Atelier Natural',
    nameVi: 'Atelier Tự Nhiên',
    badgeEn: 'T2 · Atelier',
    badgeVi: 'T2 · Tự Nhiên',
  },
  {
    id: 'collector',
    nameEn: 'Bespoke Collector',
    nameVi: 'Chế Tác Sưu Tầm',
    badgeEn: 'T3 · Collector',
    badgeVi: 'T3 · Sưu Tầm',
  },
] as const;

export const SURFACE_CATEGORIES: readonly SurfaceCategoryMeta[] = [
  {
    id: 'flooring',
    code: 'SRF-01',
    nameEn: 'Flooring',
    nameVi: 'Sàn Kiến Trúc',
    areaFactor: 1.0,
    weightScore: 0.34,
    scopeNoteEn: '1.00× room floor footprint + acoustic underlay',
    scopeNoteVi: '1.00× diện tích sàn + lớp lót tiêu âm',
  },
  {
    id: 'millwork',
    code: 'SRF-02',
    nameEn: 'Millwork & Cabinetry',
    nameVi: 'Hệ Tủ & Mộc May Đo',
    areaFactor: 0.42,
    weightScore: 0.28,
    scopeNoteEn: '0.42× equivalent bespoke joinery elevation',
    scopeNoteVi: '0.42× diện tích mặt đứng tủ bếp & hệ tủ âm',
  },
  {
    id: 'countertop',
    code: 'SRF-03',
    nameEn: 'Countertop & Stone',
    nameVi: 'Mặt Đá & Đảo Bếp',
    areaFactor: 0.18,
    weightScore: 0.18,
    scopeNoteEn: '0.18× monolith kitchen & vanity slab area',
    scopeNoteVi: '0.18× diện tích mặt đá đảo bếp & lavabo',
  },
  {
    id: 'acousticWall',
    code: 'SRF-04',
    nameEn: 'Acoustic Wall Finish',
    nameVi: 'Tường Tiêu Âm & Vữa Khoáng',
    areaFactor: 1.15,
    weightScore: 0.2,
    scopeNoteEn: '1.15× perimeter limewash / acoustic slat cladding',
    scopeNoteVi: '1.15× diện tích tường vữa khoáng / nan tiêu âm',
  },
] as const;

export const SURFACE_MATERIAL_CATALOG: readonly SurfaceMaterialOption[] = [
  // 01. Flooring
  {
    id: 'floor-engineered-ash',
    surfaceId: 'flooring',
    tier: 'essential',
    sku: 'FLR-T1-ASH',
    nameEn: 'Engineered Nordic Ash',
    nameVi: 'Sàn Gỗ Tần Bì Kỹ Thuật',
    specNoteEn: '14mm matte white-oiled FSC European ash plank',
    specNoteVi: 'Ván sàn 14mm dầu lau mờ gỗ Tần Bì FSC Châu Âu',
    costPerM2Vnd: 1_650_000,
    embodiedCarbonKgPerM2: 11.5,
    leadTimeWeeks: 2,
    durabilityRating: 7.4,
    aestheticRating: 7.3,
    swatchHex: '#dfd3be',
    accentHex: '#c3b295',
  },
  {
    id: 'floor-smoked-danish-oak',
    surfaceId: 'flooring',
    tier: 'atelier',
    sku: 'FLR-T2-OAK',
    nameEn: 'Smoked Danish Oak',
    nameVi: 'Sàn Gỗ Sồi Đan Mạch Hun Khói',
    specNoteEn: '19mm wide-plank kiln-dried lye & natural hardwax oil',
    specNoteVi: 'Ván bản rộng 19mm xử lý kiềm & dầu sáp tự nhiên',
    costPerM2Vnd: 2_950_000,
    embodiedCarbonKgPerM2: 14.2,
    leadTimeWeeks: 4,
    durabilityRating: 8.8,
    aestheticRating: 8.9,
    swatchHex: '#9d7c59',
    accentHex: '#7c5d3d',
  },
  {
    id: 'floor-chevron-walnut',
    surfaceId: 'flooring',
    tier: 'collector',
    sku: 'FLR-T3-CHV',
    nameEn: 'Chevron Herringbone Walnut',
    nameVi: 'Sàn Xương Cá Chevron Óc Chó',
    specNoteEn: '21mm solid FAS black walnut 45° French chevron',
    specNoteVi: 'Gỗ Óc Chó nguyên khối 21mm ghép xương cá 45°',
    costPerM2Vnd: 4_850_000,
    embodiedCarbonKgPerM2: 18.6,
    leadTimeWeeks: 6,
    durabilityRating: 9.5,
    aestheticRating: 9.8,
    swatchHex: '#5c3f2c',
    accentHex: '#3e291b',
  },

  // 02. Millwork / Cabinetry
  {
    id: 'mill-birch-linoleum',
    surfaceId: 'millwork',
    tier: 'essential',
    sku: 'MLW-T1-BRC',
    nameEn: 'Matte Birch & Forbo Linoleum',
    nameVi: 'Gỗ Bạch Dương & Phủ Linoleum Mờ',
    specNoteEn: 'Zero-formaldehyde Nordic birch ply with warm pebble face',
    specNoteVi: 'Cốt Bạch Dương không formaldehyde phủ bề mặt Linoleum',
    costPerM2Vnd: 3_400_000,
    embodiedCarbonKgPerM2: 16.0,
    leadTimeWeeks: 3,
    durabilityRating: 7.6,
    aestheticRating: 7.5,
    swatchHex: '#d7cab6',
    accentHex: '#b8a890',
  },
  {
    id: 'mill-hokkaido-ash',
    surfaceId: 'millwork',
    tier: 'atelier',
    sku: 'MLW-T2-ASH',
    nameEn: 'Quarter-Sawn Hokkaido Ash',
    nameVi: 'Tủ Mộc Tần Bì Hokkaido Xẻ Tâm',
    specNoteEn: 'Bookmatched vertical grain with recessed shadow pulls',
    specNoteVi: 'Vân thẳng ghép đối xứng kèm tay nắm âm kiến trúc',
    costPerM2Vnd: 5_800_000,
    embodiedCarbonKgPerM2: 19.4,
    leadTimeWeeks: 5,
    durabilityRating: 8.9,
    aestheticRating: 9.1,
    swatchHex: '#c8b291',
    accentHex: '#a58c68',
  },
  {
    id: 'mill-fluted-fumed-oak',
    surfaceId: 'millwork',
    tier: 'collector',
    sku: 'MLW-T3-OAK',
    nameEn: 'Fluted Solid Fumed Oak & Brass',
    nameVi: 'Tủ Nan Gỗ Sồi Hun & Đồng Thau',
    specNoteEn: 'CNC solid fluted staves with unlacquered brass inlay',
    specNoteVi: 'Nan gỗ nguyên khối CNC kết hợp nẹp đồng thau mộc',
    costPerM2Vnd: 9_200_000,
    embodiedCarbonKgPerM2: 25.8,
    leadTimeWeeks: 8,
    durabilityRating: 9.7,
    aestheticRating: 9.9,
    swatchHex: '#4f3a2b',
    accentHex: '#b48d56',
  },

  // 03. Countertop / Stone
  {
    id: 'stone-sintered',
    surfaceId: 'countertop',
    tier: 'essential',
    sku: 'STN-T1-SNT',
    nameEn: 'Nordic Sintered Stone',
    nameVi: 'Đá Nung Kết Bắc Âu Mờ',
    specNoteEn: '12mm stain-proof matte limestone-tone sintered slab',
    specNoteVi: 'Đá nung kết 12mm chống ố tuyệt đối sắc đá vôi mờ',
    costPerM2Vnd: 4_200_000,
    embodiedCarbonKgPerM2: 34.0,
    leadTimeWeeks: 2,
    durabilityRating: 8.5,
    aestheticRating: 7.7,
    swatchHex: '#e7e1d6',
    accentHex: '#cbc2b3',
  },
  {
    id: 'stone-roman-travertine',
    surfaceId: 'countertop',
    tier: 'atelier',
    sku: 'STN-T2-TRV',
    nameEn: 'Honed Roman Travertine',
    nameVi: 'Đá Travertine La Mã Mài Mờ',
    specNoteEn: '20mm vein-cut natural quarry travertine, matte resin-filled',
    specNoteVi: 'Đá tự nhiên cắt vân ngang 20mm xử lý chống thấm mờ',
    costPerM2Vnd: 7_400_000,
    embodiedCarbonKgPerM2: 26.5,
    leadTimeWeeks: 5,
    durabilityRating: 8.6,
    aestheticRating: 9.3,
    swatchHex: '#d7cab6',
    accentHex: '#b7a48a',
  },
  {
    id: 'stone-honed-calacatta',
    surfaceId: 'countertop',
    tier: 'collector',
    sku: 'STN-T3-CAL',
    nameEn: 'Honed Calacatta Viola',
    nameVi: 'Đá Marble Calacatta Viola Mờ',
    specNoteEn: '30mm bookmatched Italian marble monolith with mitered apron',
    specNoteVi: 'Marble Ý nguyên tấm 30mm ghép vân đối xứng vát cạnh 45°',
    costPerM2Vnd: 13_500_000,
    embodiedCarbonKgPerM2: 41.0,
    leadTimeWeeks: 7,
    durabilityRating: 9.1,
    aestheticRating: 9.9,
    swatchHex: '#ede6de',
    accentHex: '#7d5b5b',
  },

  // 04. Acoustic Wall Finish
  {
    id: 'wall-mineral-limewash',
    surfaceId: 'acousticWall',
    tier: 'essential',
    sku: 'WAL-T1-LIM',
    nameEn: 'Mineral Limewash Plaster',
    nameVi: 'Vữa Khoáng Vôi 0 VOC',
    specNoteEn: '3-coat breathable Copenhagen raw plaster, 0 g/L VOC',
    specNoteVi: '3 lớp sơn vữa vôi khoáng thở tự nhiên, 0 g/L VOC',
    costPerM2Vnd: 780_000,
    embodiedCarbonKgPerM2: 4.2,
    leadTimeWeeks: 1,
    durabilityRating: 7.5,
    aestheticRating: 8.1,
    swatchHex: '#efe9df',
    accentHex: '#d8cfc0',
  },
  {
    id: 'wall-hemp-microcement',
    surfaceId: 'acousticWall',
    tier: 'atelier',
    sku: 'WAL-T2-MIC',
    nameEn: 'Hemp-Lime Acoustic Plaster',
    nameVi: 'Vữa Gai Dầu Tiêu Âm Travertine',
    specNoteEn: 'Hand-troweled mineral micro-texture with NRC 0.45 absorption',
    specNoteVi: 'Vữa khoáng trộn sợi gai dầu thủ công đạt hệ số hút âm 0.45',
    costPerM2Vnd: 1_650_000,
    embodiedCarbonKgPerM2: 6.8,
    leadTimeWeeks: 3,
    durabilityRating: 8.7,
    aestheticRating: 9.0,
    swatchHex: '#ded5c5',
    accentHex: '#beb29e',
  },
  {
    id: 'wall-acoustic-timber-slats',
    surfaceId: 'acousticWall',
    tier: 'collector',
    sku: 'WAL-T3-SLT',
    nameEn: 'Acoustic Oak Slats & Wool Felt',
    nameVi: 'Hệ Nan Gỗ Sồi & Nỉ Len Tiêu Âm',
    specNoteEn: 'NRC 0.85 recycled acoustic wool backing + oiled oak battens',
    specNoteVi: 'Hệ nan gỗ Sồi tự nhiên kết hợp nỉ len tiêu âm đạt NRC 0.85',
    costPerM2Vnd: 3_250_000,
    embodiedCarbonKgPerM2: 10.4,
    leadTimeWeeks: 6,
    durabilityRating: 9.4,
    aestheticRating: 9.7,
    swatchHex: '#8f6e50',
    accentHex: '#59422e',
  },
] as const;

export const DEFAULT_SURFACE_SELECTION: SurfaceTierSelection = {
  flooring: 'atelier',
  millwork: 'atelier',
  countertop: 'atelier',
  acousticWall: 'essential',
};

export function clampSpecAreaM2(areaM2: number): number {
  if (!Number.isFinite(areaM2)) return 36;
  return Math.round(Math.min(MAX_SPEC_AREA_M2, Math.max(MIN_SPEC_AREA_M2, areaM2)) * 100) / 100;
}

export function roundVndTo10k(amountVnd: number): number {
  return Math.round(amountVnd / 10_000) * 10_000;
}

export function getSurfaceMeta(surfaceId: SurfaceCategoryId): SurfaceCategoryMeta {
  const found = SURFACE_CATEGORIES.find((s) => s.id === surfaceId);
  if (!found) {
    throw new Error(`Unknown surface category: ${String(surfaceId)}`);
  }
  return found;
}

export function getSurfaceOption(
  surfaceId: SurfaceCategoryId,
  tier: MaterialTierId
): SurfaceMaterialOption {
  const found = SURFACE_MATERIAL_CATALOG.find(
    (opt) => opt.surfaceId === surfaceId && opt.tier === tier
  );
  if (!found) {
    throw new Error(`Unknown surface option: ${surfaceId}/${tier}`);
  }
  return found;
}

export function getSurfaceOptionsByCategory(
  surfaceId: SurfaceCategoryId
): readonly SurfaceMaterialOption[] {
  return SURFACE_MATERIAL_CATALOG.filter((opt) => opt.surfaceId === surfaceId);
}

/**
 * Evaluates a 4-surface Scandinavian material selection scaled to room floor area (m²).
 * Critical-path lead time is the maximum lead time across all 4 surfaces (parallel procurement).
 */
export function evaluateMaterialSpecification(
  selection: SurfaceTierSelection,
  roomAreaM2: number
): MaterialSpecEvaluation {
  const safeArea = clampSpecAreaM2(roomAreaM2);
  const lines: SurfaceEvaluationLine[] = [];

  let totalCostVnd = 0;
  let totalCarbonKgCo2e = 0;
  let leadTimeCriticalPathWeeks = 0;
  let weightedDurability = 0;
  let weightedAesthetic = 0;

  for (const meta of SURFACE_CATEGORIES) {
    const tier = selection[meta.id];
    const option = getSurfaceOption(meta.id, tier);
    const effectiveAreaM2 = Math.round(safeArea * meta.areaFactor * 100) / 100;
    const costVnd = roundVndTo10k(effectiveAreaM2 * option.costPerM2Vnd);
    const carbon = Math.round(effectiveAreaM2 * option.embodiedCarbonKgPerM2 * 10) / 10;

    totalCostVnd += costVnd;
    totalCarbonKgCo2e += carbon;
    leadTimeCriticalPathWeeks = Math.max(leadTimeCriticalPathWeeks, option.leadTimeWeeks);
    weightedDurability += option.durabilityRating * meta.weightScore;
    weightedAesthetic += option.aestheticRating * meta.weightScore;

    lines.push({
      surfaceId: meta.id,
      surfaceNameEn: meta.nameEn,
      surfaceNameVi: meta.nameVi,
      tier,
      option,
      effectiveAreaM2,
      costVnd,
      costUsd: convertVndToUsd(costVnd),
      embodiedCarbonKgCo2e: carbon,
      leadTimeWeeks: option.leadTimeWeeks,
      durabilityRating: option.durabilityRating,
      aestheticRating: option.aestheticRating,
    });
  }

  const roundedCarbon = Math.round(totalCarbonKgCo2e * 10) / 10;
  const costPerM2Vnd = roundVndTo10k(totalCostVnd / safeArea);
  const carbonPerM2KgCo2e = Math.round((roundedCarbon / safeArea) * 10) / 10;
  const durabilityRating = Math.round(weightedDurability * 10) / 10;
  const aestheticRating = Math.round(weightedAesthetic * 10) / 10;
  const compositeScore = Math.round((aestheticRating * 0.55 + durabilityRating * 0.45) * 100) / 100;

  return {
    roomAreaM2: safeArea,
    selection: { ...selection },
    lines,
    totalCostVnd,
    totalCostUsd: convertVndToUsd(totalCostVnd),
    costPerM2Vnd,
    costPerM2Usd: convertVndToUsd(costPerM2Vnd),
    totalCarbonKgCo2e: roundedCarbon,
    carbonPerM2KgCo2e,
    leadTimeCriticalPathWeeks,
    durabilityRating,
    aestheticRating,
    compositeScore,
  };
}

/**
 * Returns the cost/carbon bounds across uniform Essential, Atelier, and Collector tiers
 * for the given room area (used for slider bounds and SVG Pareto chart).
 */
export function getTierBenchmarks(roomAreaM2: number): {
  essential: MaterialSpecEvaluation;
  atelier: MaterialSpecEvaluation;
  collector: MaterialSpecEvaluation;
} {
  return {
    essential: evaluateMaterialSpecification(
      {
        flooring: 'essential',
        millwork: 'essential',
        countertop: 'essential',
        acousticWall: 'essential',
      },
      roomAreaM2
    ),
    atelier: evaluateMaterialSpecification(
      {
        flooring: 'atelier',
        millwork: 'atelier',
        countertop: 'atelier',
        acousticWall: 'atelier',
      },
      roomAreaM2
    ),
    collector: evaluateMaterialSpecification(
      {
        flooring: 'collector',
        millwork: 'collector',
        countertop: 'collector',
        acousticWall: 'collector',
      },
      roomAreaM2
    ),
  };
}

/**
 * Deterministic exhaustive 81-state Target Budget Auto-Fit Solver.
 * Recommends the highest aesthetic-durability composite material specification
 * whose totalCostVnd <= targetBudgetVnd. Ties break by lower embodied carbon, then lower cost.
 * If targetBudgetVnd is below the all-Essential minimum, returns feasible=false with all-Essential.
 */
export function solveTargetBudgetAutoFit(
  targetBudgetVnd: number,
  roomAreaM2: number,
  currentSelection?: SurfaceTierSelection
): BudgetAutoFitResult {
  const safeBudget = Math.max(0, Math.round(targetBudgetVnd));
  const tiers: readonly MaterialTierId[] = ['essential', 'atelier', 'collector'];

  let bestEval: MaterialSpecEvaluation | null = null;

  for (const flooring of tiers) {
    for (const millwork of tiers) {
      for (const countertop of tiers) {
        for (const acousticWall of tiers) {
          const candidate: SurfaceTierSelection = {
            flooring,
            millwork,
            countertop,
            acousticWall,
          };
          const evalResult = evaluateMaterialSpecification(candidate, roomAreaM2);
          if (evalResult.totalCostVnd > safeBudget) {
            continue;
          }
          if (!bestEval) {
            bestEval = evalResult;
            continue;
          }
          const scoreBetter = evalResult.compositeScore > bestEval.compositeScore + 1e-9;
          const scoreTied = Math.abs(evalResult.compositeScore - bestEval.compositeScore) <= 1e-9;
          const carbonBetter =
            scoreTied && evalResult.totalCarbonKgCo2e < bestEval.totalCarbonKgCo2e - 1e-9;
          const carbonTied =
            scoreTied && Math.abs(evalResult.totalCarbonKgCo2e - bestEval.totalCarbonKgCo2e) <= 1e-9;
          const costBetter = carbonTied && evalResult.totalCostVnd < bestEval.totalCostVnd;

          if (scoreBetter || carbonBetter || costBetter) {
            bestEval = evalResult;
          }
        }
      }
    }
  }

  const feasible = bestEval !== null;
  const chosen =
    bestEval ??
    evaluateMaterialSpecification(
      {
        flooring: 'essential',
        millwork: 'essential',
        countertop: 'essential',
        acousticWall: 'essential',
      },
      roomAreaM2
    );

  const budgetDeltaVnd = safeBudget - chosen.totalCostVnd;
  const currentCostVnd = currentSelection
    ? evaluateMaterialSpecification(currentSelection, roomAreaM2).totalCostVnd
    : chosen.totalCostVnd;

  const changedSurfaces: SurfaceCategoryId[] = currentSelection
    ? SURFACE_CATEGORIES.map((c) => c.id).filter(
        (id) => currentSelection[id] !== chosen.selection[id]
      )
    : [];

  return {
    feasible,
    targetBudgetVnd: safeBudget,
    recommendedSelection: chosen.selection,
    evaluation: chosen,
    budgetDeltaVnd,
    budgetDeltaUsd: convertVndToUsd(budgetDeltaVnd),
    savingsVsCurrentVnd: currentCostVnd - chosen.totalCostVnd,
    changedSurfaces,
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function toHexColor(r: number, g: number, b: number): string {
  const toPart = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toPart(r)}${toPart(g)}${toPart(b)}`;
}

/**
 * Computes deterministic Circadian Lighting Kelvin profile across 2400K–4000K.
 * 2400K = Candlelight Evening (warm amber bias)
 * 3000K = Warm Atelier (neutral gallery gold)
 * 4000K = Daylight Studio (crisp Copenhagen north-light)
 */
export function computeCircadianKelvinProfile(kelvinInput: number): CircadianKelvinProfile {
  const clamped = Math.round(
    Math.min(MAX_KELVIN, Math.max(MIN_KELVIN, Number.isFinite(kelvinInput) ? kelvinInput : DEFAULT_KELVIN))
  );
  // Normalized factor t in [0, 1] from 2400K (warm) to 4000K (daylight)
  const t = (clamped - MIN_KELVIN) / (MAX_KELVIN - MIN_KELVIN);

  // Interpolate tint RGB across 2400K (#ffb86c) -> 3000K (#ffe3be) -> 4000K (#eef5ff)
  let r: number;
  let g: number;
  let b: number;
  if (t <= 0.375) {
    // 2400K..3000K
    const u = t / 0.375;
    r = 255;
    g = Math.round(184 + (227 - 184) * u);
    b = Math.round(108 + (190 - 108) * u);
  } else {
    // 3000K..4000K
    const u = (t - 0.375) / 0.625;
    r = Math.round(255 + (238 - 255) * u);
    g = Math.round(227 + (245 - 227) * u);
    b = Math.round(190 + (255 - 190) * u);
  }

  // Channel shift deltas applied to material swatches for real-time color rendering preview
  const rShift = Math.round(18 * (1 - t) - 6 * t);
  const gShift = Math.round(-6 * (1 - t) + 3 * t);
  const bShift = Math.round(-28 * (1 - t) + 18 * t);

  const presetId: CircadianKelvinProfile['presetId'] =
    clamped <= 2550
      ? 'candlelight'
      : clamped >= 2850 && clamped <= 3150
        ? 'warm-atelier'
        : clamped >= 3850
          ? 'daylight-studio'
          : 'custom';

  const labelEn =
    presetId === 'candlelight'
      ? 'Candlelight Evening'
      : presetId === 'warm-atelier'
        ? 'Warm Atelier'
        : presetId === 'daylight-studio'
          ? 'Daylight Studio'
          : `${clamped}K Architectural Tune`;

  const labelVi =
    presetId === 'candlelight'
      ? 'Ánh Nến Thư Giãn'
      : presetId === 'warm-atelier'
        ? 'Atelier Ấm Áp'
        : presetId === 'daylight-studio'
          ? 'Ánh Sáng Bắc Âu'
          : `Nhiệt Màu ${clamped}K`;

  const moodNoteEn =
    presetId === 'candlelight'
      ? 'Deep amber glow enriches smoked walnut & travertine veins for restful evening circadian rhythm.'
      : presetId === 'warm-atelier'
        ? 'Gallery-balanced 3000K preserves true raw plaster warmth and natural flax fiber neutrality.'
        : presetId === 'daylight-studio'
          ? 'Crisp Copenhagen north-light reveals stone veining, grain fidelity, and daytime cognitive clarity.'
          : 'Interpolated architectural spectrum calibrated for true-to-life timber & mineral limewash tones.';

  const moodNoteVi =
    presetId === 'candlelight'
      ? 'Ánh hổ phách trầm làm nổi bật vân gỗ Óc Chó hun khói và đá Travertine cho nhịp sinh học buổi tối.'
      : presetId === 'warm-atelier'
        ? 'Chuẩn gallery 3000K giữ trọn sắc ấm vữa khoáng Copenhagen và sự trung tính của sợi lanh.'
        : presetId === 'daylight-studio'
          ? 'Ánh sáng ban ngày Bắc Âu làm rõ đường vân đá tự nhiên và tăng độ tập trung ban ngày.'
          : 'Quang phổ kiến trúc nội suy chuẩn xác cho sắc gỗ nguyên khối và tường vữa khoáng.';

  const criRating = clamped >= 2800 && clamped <= 3300 ? 98 : clamped < 2800 ? 97 : 96;
  const melanopicRatio = Math.round((0.38 + t * 0.44) * 100) / 100;
  const overlayOpacity = Math.round((0.28 - Math.abs(t - 0.5) * 0.1 + 0.06) * 100) / 100;

  return {
    kelvin: clamped,
    presetId,
    labelEn,
    labelVi,
    moodNoteEn,
    moodNoteVi,
    criRating,
    melanopicRatio,
    tintHex: toHexColor(r, g, b),
    overlayRgba: `rgba(${r}, ${g}, ${b}, ${overlayOpacity})`,
    rShift,
    gShift,
    bShift,
  };
}

/**
 * Applies the active Circadian Kelvin lighting temperature to any base material swatch hex.
 */
export function applyKelvinTintToHex(baseHex: string, kelvin: number): string {
  const { r, g, b } = parseHexColor(baseHex);
  const profile = computeCircadianKelvinProfile(kelvin);
  return toHexColor(r + profile.rShift, g + profile.gShift, b + profile.bShift);
}

/**
 * Combines Furniture BOM Summary + Architectural Surface Package into a turnkey investment summary.
 * Keeps `calculateBomSummary()` 100% pure and backward compatible.
 */
export function calculateTurnkeyCombinedSummary(
  furnitureBom: BomSummary,
  surfaceEval: MaterialSpecEvaluation | null,
  furnitureLeadWeeks = 6
): TurnkeyCombinedBoqSummary {
  const round100k = (n: number) => Math.round(n / 100_000) * 100_000;
  const furnitureSubtotalVnd = furnitureBom.subtotalVnd;
  const surfacesPackageVnd = surfaceEval ? surfaceEval.totalCostVnd : 0;
  const combinedSubtotalVnd = furnitureSubtotalVnd + surfacesPackageVnd;

  const installationFeeVnd =
    combinedSubtotalVnd > 0 ? round100k(combinedSubtotalVnd * INSTALLATION_RATE) : 0;
  const taxableVnd = combinedSubtotalVnd + installationFeeVnd;
  const vatVnd = taxableVnd > 0 ? round100k(taxableVnd * VAT_RATE) : 0;
  const grandTotalVnd = combinedSubtotalVnd + installationFeeVnd + vatVnd;
  const depositVnd = grandTotalVnd > 0 ? round100k(grandTotalVnd * DEPOSIT_RATE) : 0;

  const furnitureCarbonEstimate = Math.round(furnitureBom.totalUnits * 42.5 * 10) / 10;
  const totalEmbodiedCarbonKgCo2e =
    Math.round(((surfaceEval?.totalCarbonKgCo2e ?? 0) + furnitureCarbonEstimate) * 10) / 10;

  const criticalPathWeeks = Math.max(
    furnitureBom.totalUnits > 0 ? furnitureLeadWeeks : 0,
    surfaceEval?.leadTimeCriticalPathWeeks ?? 0
  );

  return {
    furnitureSubtotalVnd,
    surfacesPackageVnd,
    combinedSubtotalVnd,
    installationFeeVnd,
    vatVnd,
    grandTotalVnd,
    grandTotalUsd: convertVndToUsd(grandTotalVnd),
    depositVnd,
    depositUsd: convertVndToUsd(depositVnd),
    totalEmbodiedCarbonKgCo2e,
    criticalPathWeeks,
  };
}
