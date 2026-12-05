import type { GlazingType, LatitudePreset } from './daylightErgonomicsEngine';
import {
  computeCombinedLeadWeeks,
  getFabricFinish,
  getWoodFinish,
  type FabricFinishId,
  type WoodFinishId,
} from './materials';
import {
  calculateTurnkeyCombinedSummary,
  computeCircadianKelvinProfile,
  evaluateMaterialSpecification,
  type MaterialSpecEvaluation,
  type SurfaceCategoryId,
  type SurfaceTierSelection,
  type TurnkeyCombinedBoqSummary,
} from './materialOptimizerEngine';
import {
  buildBomFromPlacedRoom,
  calculateBomSummary,
  convertVndToCurrency,
  convertVndToDkk,
  convertVndToEur,
  convertVndToUsd,
  formatCurrency,
  type BomSummary,
  type CurrencyCode,
} from './pricing';
import { computeSolarLightingState } from './penthouse3DEngine';
import type { PlacedFurniture, RoomDimensions, RoomMetrics } from './roomPlanner';
import type { Language } from '../i18n/translations';

// ---------------------------------------------------------------------------
// 1. Curated Nordic Design Packages (4 Signature Copenhagen -> Stockholm Looks)
// ---------------------------------------------------------------------------

export type NordicPackageId =
  | 'copenhagen-minimal'
  | 'japandi-oak'
  | 'gothenburg-coastal'
  | 'stockholm-monochrome';

export interface NordicPackage3DTheme {
  readonly wallLimewashHex: string;
  readonly wallAccentTintHex: string;
  readonly travertineTintHex: string;
  readonly brassTintHex: string;
  readonly steelTintHex: string;
  readonly rugBaseHex: string;
  readonly rugBorderHex: string;
  readonly accentPillowHex: string;
  readonly hearthStoneHex: string;
  readonly beamTintHex: string;
}

export interface NordicDesignPackage {
  readonly id: NordicPackageId;
  readonly code: string;
  readonly nameEn: string;
  readonly nameVi: string;
  readonly taglineEn: string;
  readonly taglineVi: string;
  readonly woodId: WoodFinishId;
  readonly fabricId: FabricFinishId;
  readonly surfaces: SurfaceTierSelection;
  readonly defaultSolarHour: number;
  readonly defaultKelvin: number;
  readonly glazingType: GlazingType;
  readonly swatchStrip: readonly [string, string, string, string];
  readonly theme3D: NordicPackage3DTheme;
}

export const NORDIC_DESIGN_PACKAGES: readonly NordicDesignPackage[] = [
  {
    id: 'copenhagen-minimal',
    code: 'PKG-CPH-01',
    nameEn: 'Copenhagen Minimal',
    nameVi: 'Tối Giản Copenhagen',
    taglineEn: 'Lye-washed Danish white oak, tactile ivory bouclé, honed Roman travertine & mineral limewash.',
    taglineVi: 'Sồi trắng Đan Mạch xử lý kiềm, bouclé ngà voi, đá travertine mài mờ và vữa khoáng.',
    woodId: 'danish-white-oak',
    fabricId: 'ivory-boucle',
    surfaces: {
      flooring: 'atelier',
      millwork: 'atelier',
      countertop: 'atelier',
      acousticWall: 'essential',
    },
    defaultSolarHour: 16.5, // 16:30 Golden Hygge
    defaultKelvin: 3000,
    glazingType: 'triple-nordic-argon',
    swatchStrip: ['#f2ede4', '#c9b18f', '#e5dccb', '#c9a15d'],
    theme3D: {
      wallLimewashHex: '#f2ede4',
      wallAccentTintHex: '#e6dfd3',
      travertineTintHex: '#e6dcd0',
      brassTintHex: '#cba25e',
      steelTintHex: '#1d1e20',
      rugBaseHex: '#ece6da',
      rugBorderHex: '#cabfa9',
      accentPillowHex: '#6c806a',
      hearthStoneHex: '#ded3c3',
      beamTintHex: '#c6aa84',
    },
  },
  {
    id: 'japandi-oak',
    code: 'PKG-JPN-02',
    nameEn: 'Japandi Oak',
    nameVi: 'Gỗ Sồi Japandi',
    taglineEn: 'Quarter-sawn Hokkaido ash, stonewashed Belgian oat linen, sintered limestone & hemp-lime plaster.',
    taglineVi: 'Tần bì Hokkaido xẻ tâm, vải lanh yến mạch Bỉ, đá nung kết mờ và vữa gai dầu tiêu âm.',
    woodId: 'japanese-ash',
    fabricId: 'belgian-oat-linen',
    surfaces: {
      flooring: 'essential',
      millwork: 'atelier',
      countertop: 'essential',
      acousticWall: 'atelier',
    },
    defaultSolarHour: 9.0, // 09:00 Crisp Morning
    defaultKelvin: 3200,
    glazingType: 'double-low-e',
    swatchStrip: ['#efe6d8', '#dfd1b6', '#ded6c7', '#7b8c76'],
    theme3D: {
      wallLimewashHex: '#efe6d8',
      wallAccentTintHex: '#dfd3be',
      travertineTintHex: '#ece5d9',
      brassTintHex: '#b89056',
      steelTintHex: '#2a2623',
      rugBaseHex: '#e5dccb',
      rugBorderHex: '#b8a890',
      accentPillowHex: '#7d8f78',
      hearthStoneHex: '#e4dacb',
      beamTintHex: '#d4c2a2',
    },
  },
  {
    id: 'gothenburg-coastal',
    code: 'PKG-GOT-03',
    nameEn: 'Gothenburg Coastal',
    nameVi: 'Ven Biển Gothenburg',
    taglineEn: 'Airy Nordic daylight oak, crisp flax linen, pale Baltic sintered stone & zero-VOC chalk plaster.',
    taglineVi: 'Gỗ sồi sáng Bắc Âu, vải lanh tự nhiên, đá sáng Baltic và vữa khoáng 0 VOC thoáng nhẹ.',
    woodId: 'danish-white-oak',
    fabricId: 'belgian-oat-linen',
    surfaces: {
      flooring: 'essential',
      millwork: 'essential',
      countertop: 'essential',
      acousticWall: 'essential',
    },
    defaultSolarHour: 9.5, // Crisp Nordic Morning
    defaultKelvin: 3800,
    glazingType: 'triple-nordic-argon',
    swatchStrip: ['#f5f4f0', '#d8cdb8', '#e6e4de', '#5f7887'],
    theme3D: {
      wallLimewashHex: '#f5f4f0',
      wallAccentTintHex: '#e8e6e0',
      travertineTintHex: '#eeece6',
      brassTintHex: '#c6b797',
      steelTintHex: '#252c33',
      rugBaseHex: '#eeece6',
      rugBorderHex: '#9aaab5',
      accentPillowHex: '#5f7887',
      hearthStoneHex: '#e9e7e0',
      beamTintHex: '#d7c8b1',
    },
  },
  {
    id: 'stockholm-monochrome',
    code: 'PKG-STK-04',
    nameEn: 'Stockholm Monochrome',
    nameVi: 'Đơn Sắc Stockholm',
    taglineEn: 'Fumed chevron walnut, cognac saddle leather, Calacatta Viola marble & acoustic oak slat walls.',
    taglineVi: 'Óc chó hun khói xương cá, da thuộc cognac, đá Calacatta Viola và vách nan gỗ tiêu âm.',
    woodId: 'smoked-walnut',
    fabricId: 'cognac-saddle-leather',
    surfaces: {
      flooring: 'collector',
      millwork: 'collector',
      countertop: 'collector',
      acousticWall: 'collector',
    },
    defaultSolarHour: 20.5, // 20:30 Warm Candlelight Evening
    defaultKelvin: 2500,
    glazingType: 'triple-nordic-argon',
    swatchStrip: ['#dad3c8', '#593d2b', '#985530', '#b88d4c'],
    theme3D: {
      wallLimewashHex: '#dcd5ca',
      wallAccentTintHex: '#c8bfb2',
      travertineTintHex: '#eae0da',
      brassTintHex: '#ba8e4d',
      steelTintHex: '#151517',
      rugBaseHex: '#cfc7bc',
      rugBorderHex: '#4f3d30',
      accentPillowHex: '#9a5a36',
      hearthStoneHex: '#cfc5bc',
      beamTintHex: '#5c4130',
    },
  },
] as const;

export const DEFAULT_NORDIC_PACKAGE_ID: NordicPackageId = 'copenhagen-minimal';

export function getNordicPackage(id: NordicPackageId): NordicDesignPackage {
  return NORDIC_DESIGN_PACKAGES.find((p) => p.id === id) ?? NORDIC_DESIGN_PACKAGES[0]!;
}

// ---------------------------------------------------------------------------
// 2. Direct 3D Pickable Architectural Surfaces (Module 1)
// ---------------------------------------------------------------------------

export type ArchitecturalSurfaceId =
  | 'floor'
  | 'walls'
  | 'kitchen-island'
  | 'pendant'
  | 'slat-wall'
  | 'fireplace';

export interface ArchitecturalSurfaceMeta {
  readonly id: ArchitecturalSurfaceId;
  readonly code: string;
  readonly nameEn: string;
  readonly nameVi: string;
  readonly mappedCategory: SurfaceCategoryId | 'lighting';
  readonly materialSpecEn: string;
  readonly materialSpecVi: string;
}

export const ARCHITECTURAL_SURFACES: readonly ArchitecturalSurfaceMeta[] = [
  {
    id: 'floor',
    code: 'ARC-FLR-01',
    nameEn: 'Herringbone Oak Floor',
    nameVi: 'Sàn Xương Cá Gỗ Sồi',
    mappedCategory: 'flooring',
    materialSpecEn: '45° chevron smoked/white oak parquet with acoustic cork underlay',
    materialSpecVi: 'Sàn gỗ xương cá 45° kèm lớp lót bần tiêu âm chuẩn Bắc Âu',
  },
  {
    id: 'walls',
    code: 'ARC-WAL-02',
    nameEn: 'Venetian Limewash Walls',
    nameVi: 'Tường Vữa Khoáng Vôi',
    mappedCategory: 'acousticWall',
    materialSpecEn: '3-coat breathable Copenhagen mineral limewash plaster (0 g/L VOC)',
    materialSpecVi: '3 lớp sơn vữa khoáng thở tự nhiên Copenhagen (0 g/L VOC)',
  },
  {
    id: 'kitchen-island',
    code: 'ARC-ISL-03',
    nameEn: 'Travertine Kitchen Island',
    nameVi: 'Đảo Bếp Đá Travertine',
    mappedCategory: 'countertop',
    materialSpecEn: 'Vein-cut honed Roman travertine waterfall monolith with brass faucet',
    materialSpecVi: 'Đảo bếp nguyên khối đá Travertine La Mã vát cạnh kèm vòi đồng thau',
  },
  {
    id: 'pendant',
    code: 'ARC-LGT-04',
    nameEn: 'Brushed Brass Luminaires',
    nameVi: 'Đèn Thả Đồng Thau Xước',
    mappedCategory: 'lighting',
    materialSpecEn: 'Spun unlacquered Danish brass domes with CRI 98 circadian dim-to-warm LED',
    materialSpecVi: 'Chao đèn đồng thau Đan Mạch kèm LED nhịp sinh học CRI 98',
  },
  {
    id: 'slat-wall',
    code: 'ARC-SLT-05',
    nameEn: 'Acoustic Oak Slat Wall',
    nameVi: 'Vách Nan Gỗ Tiêu Âm',
    mappedCategory: 'millwork',
    materialSpecEn: '38 oiled solid timber battens mounted on NRC 0.85 recycled charcoal wool felt',
    materialSpecVi: '38 nan gỗ tự nhiên trên nền nỉ len tái chế hút âm NRC 0.85',
  },
  {
    id: 'fireplace',
    code: 'ARC-FPL-06',
    nameEn: 'Travertine Fireplace Hearth',
    nameVi: 'Lò Sưởi Đá Travertine',
    mappedCategory: 'countertop',
    materialSpecEn: 'Monolithic carved hearth surround with bio-ethanol / birch ember firebox',
    materialSpecVi: 'Lò sưởi nguyên khối đá tự nhiên kèm buồng lửa than ấm áp',
  },
] as const;

export function getArchitecturalSurface(id: ArchitecturalSurfaceId): ArchitecturalSurfaceMeta {
  return ARCHITECTURAL_SURFACES.find((s) => s.id === id) ?? ARCHITECTURAL_SURFACES[0]!;
}

// ---------------------------------------------------------------------------
// 3. Package BOM Delta & 3-Configuration Side-by-Side Comparator (Modules 3 & 5)
// ---------------------------------------------------------------------------

export interface ConfigurationSnapshot {
  readonly id: string;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly packageId: NordicPackageId | 'custom';
  readonly roomAreaM2: number;
  readonly woodId: WoodFinishId;
  readonly fabricId: FabricFinishId;
  readonly surfaces: SurfaceTierSelection;
  readonly items: readonly PlacedFurniture[];
}

export interface EvaluatedConfiguration {
  readonly snapshot: ConfigurationSnapshot;
  readonly bomSummary: BomSummary;
  readonly surfaceEval: MaterialSpecEvaluation;
  readonly turnkey: TurnkeyCombinedBoqSummary;
  readonly pricePerM2Vnd: number;
  readonly carbonPerM2Kg: number;
  readonly durabilityRating: number;
  readonly aestheticRating: number;
  readonly compositeScore: number;
  readonly deltaVsBaselineVnd: number;
  readonly deltaVsBaselineCarbonKg: number;
}

export function evaluateConfigurationSnapshot(
  snapshot: ConfigurationSnapshot,
  baselineGrandTotalVnd?: number,
  baselineCarbonKg?: number
): EvaluatedConfiguration {
  const entries = buildBomFromPlacedRoom(snapshot.items, snapshot.woodId, snapshot.fabricId);
  const bomSummary = calculateBomSummary(entries);
  const surfaceEval = evaluateMaterialSpecification(snapshot.surfaces, snapshot.roomAreaM2);
  const furnitureLeadWeeks = computeCombinedLeadWeeks(snapshot.woodId, snapshot.fabricId);
  const turnkey = calculateTurnkeyCombinedSummary(bomSummary, surfaceEval, furnitureLeadWeeks);
  const safeArea = Math.max(9, snapshot.roomAreaM2);
  const pricePerM2Vnd = Math.round(turnkey.grandTotalVnd / safeArea / 10_000) * 10_000;
  const carbonPerM2Kg = Math.round((turnkey.totalEmbodiedCarbonKgCo2e / safeArea) * 10) / 10;

  return {
    snapshot,
    bomSummary,
    surfaceEval,
    turnkey,
    pricePerM2Vnd,
    carbonPerM2Kg,
    durabilityRating: surfaceEval.durabilityRating,
    aestheticRating: surfaceEval.aestheticRating,
    compositeScore: surfaceEval.compositeScore,
    deltaVsBaselineVnd:
      baselineGrandTotalVnd !== undefined ? turnkey.grandTotalVnd - baselineGrandTotalVnd : 0,
    deltaVsBaselineCarbonKg:
      baselineCarbonKg !== undefined
        ? Math.round((turnkey.totalEmbodiedCarbonKgCo2e - baselineCarbonKg) * 10) / 10
        : 0,
  };
}

export function buildPackageDeltaTable(
  items: readonly PlacedFurniture[],
  roomAreaM2: number
): EvaluatedConfiguration[] {
  const baselinePkg = getNordicPackage('copenhagen-minimal');
  const baselineEval = evaluateConfigurationSnapshot({
    id: baselinePkg.id,
    labelEn: baselinePkg.nameEn,
    labelVi: baselinePkg.nameVi,
    packageId: baselinePkg.id,
    roomAreaM2,
    woodId: baselinePkg.woodId,
    fabricId: baselinePkg.fabricId,
    surfaces: baselinePkg.surfaces,
    items,
  });

  return NORDIC_DESIGN_PACKAGES.map((pkg) =>
    evaluateConfigurationSnapshot(
      {
        id: pkg.id,
        labelEn: pkg.nameEn,
        labelVi: pkg.nameVi,
        packageId: pkg.id,
        roomAreaM2,
        woodId: pkg.woodId,
        fabricId: pkg.fabricId,
        surfaces: pkg.surfaces,
        items,
      },
      baselineEval.turnkey.grandTotalVnd,
      baselineEval.turnkey.totalEmbodiedCarbonKgCo2e
    )
  );
}

export function buildDefaultComparisonSlots(
  items: readonly PlacedFurniture[],
  roomAreaM2: number
): ConfigurationSnapshot[] {
  const picks: readonly NordicPackageId[] = [
    'copenhagen-minimal',
    'japandi-oak',
    'stockholm-monochrome',
  ];
  return picks.map((pid) => {
    const pkg = getNordicPackage(pid);
    return {
      id: `cmp-${pkg.id}`,
      labelEn: pkg.nameEn,
      labelVi: pkg.nameVi,
      packageId: pkg.id,
      roomAreaM2,
      woodId: pkg.woodId,
      fabricId: pkg.fabricId,
      surfaces: { ...pkg.surfaces },
      items: items.map((it) => ({ ...it })),
    };
  });
}

// ---------------------------------------------------------------------------
// 4. Circadian Daylight, Kelvin Luminance & Energy Efficiency Simulator (Module 4)
// ---------------------------------------------------------------------------

export interface CircadianEnergyInput {
  readonly solarHour: number;
  readonly kelvin: number;
  readonly roomAreaM2: number;
  readonly glazingType: GlazingType;
  readonly windowToWallRatioPct: number;
  readonly latitudePreset: LatitudePreset;
}

export interface CircadianEnergyResult {
  readonly solarHour: number;
  readonly formattedTime: string;
  readonly kelvin: number;
  readonly naturalLux: number;
  readonly artificialLux: number;
  readonly totalLux: number;
  readonly artificialDimmingPct: number;
  readonly circadianMelanopicEdiLux: number;
  readonly ledPowerDensityWm2: number;
  readonly annualLightingKwhM2: number;
  readonly annualHvacKwhM2: number;
  readonly totalEuiKwhM2Yr: number;
  readonly euEnergyClass: 'A+' | 'A' | 'B' | 'C';
  readonly annualEnergyCostVnd: number;
  readonly solarShaftDepthM: number;
  readonly solarSweepBias: number;
  readonly isEveningHygge: boolean;
}

const GLAZING_U_VALUE: Record<GlazingType, number> = {
  'single-clear': 5.4,
  'double-low-e': 1.4,
  'triple-nordic-argon': 0.78,
};

const GLAZING_SHGC: Record<GlazingType, number> = {
  'single-clear': 0.82,
  'double-low-e': 0.44,
  'triple-nordic-argon': 0.36,
};

const GLAZING_TVIS: Record<GlazingType, number> = {
  'single-clear': 0.88,
  'double-low-e': 0.72,
  'triple-nordic-argon': 0.68,
};

/**
 * Deterministic Circadian Daylight + Building Energy Efficiency Simulator
 * (1:1 cross-language parity with .NET 10 backend golden_vectors.json).
 */
export function evaluateCircadianEnergy(input: CircadianEnergyInput): CircadianEnergyResult {
  const safeArea = Math.max(9, Math.min(250, input.roomAreaM2));
  const safeWwr = Math.max(15, Math.min(85, input.windowToWallRatioPct));
  const solar = computeSolarLightingState(input.solarHour);
  const kelvinProfile = computeCircadianKelvinProfile(input.kelvin);

  const tVis = GLAZING_TVIS[input.glazingType];
  const shgc = GLAZING_SHGC[input.glazingType];
  const uValue = GLAZING_U_VALUE[input.glazingType];

  const latFactor = input.latitudePreset === 'copenhagen' ? 0.84 : 1.08;
  const wwrFactor = safeWwr / 55;
  const naturalLux = Math.round(
    Math.max(0, (solar.indoorLux - Math.round(solar.hyggeLampIntensity * 95)) * tVis * wwrFactor * latFactor)
  );

  // Target Scandinavian residential task illuminance = 320 lux
  const targetLux = 320;
  const deficitLux = Math.max(0, targetLux - naturalLux);
  const artificialDimmingPct = Math.round(
    Math.min(100, Math.max(solar.hyggeLampIntensity * 85, (deficitLux / targetLux) * 100))
  );
  const artificialLux = Math.round((artificialDimmingPct / 100) * 280);
  const totalLux = Math.max(45, naturalLux + artificialLux);

  // Melanopic Equivalent Daylight Illuminance (WELL v2 L03 approximation)
  const circadianMelanopicEdiLux = Math.round(
    naturalLux * 0.92 + artificialLux * kelvinProfile.melanopicRatio
  );

  // Connected LED LPD = 6.2 W/m² dimmed automatically by daylight harvesting
  const ledPowerDensityWm2 = Math.round(6.2 * (artificialDimmingPct / 100) * 100) / 100;
  const daylightHarvestSavings = Math.min(0.58, tVis * (safeWwr / 100) * 0.82);
  const annualLightingKwhM2 =
    Math.round(6.2 * 2.9 * 365 * (1 - daylightHarvestSavings) / 1000 * 10) / 10;

  // Envelope thermal + solar HVAC load (Nordic heating in Copenhagen vs cooling in Saigon)
  const hvacClimateBase =
    input.latitudePreset === 'copenhagen'
      ? 22.0 + uValue * 9.8 * (safeWwr / 50) - shgc * 6.5
      : 28.0 + shgc * 34.0 * (safeWwr / 50) + uValue * 2.4;
  const annualHvacKwhM2 = Math.round(Math.max(18.0, hvacClimateBase) * 10) / 10;

  const totalEuiKwhM2Yr = Math.round((annualLightingKwhM2 + annualHvacKwhM2) * 10) / 10;

  const euEnergyClass: CircadianEnergyResult['euEnergyClass'] =
    totalEuiKwhM2Yr <= 42
      ? 'A+'
      : totalEuiKwhM2Yr <= 56
        ? 'A'
        : totalEuiKwhM2Yr <= 74
          ? 'B'
          : 'C';

  // Average blended residential tariff: 3,200 VND / kWh
  const annualEnergyCostVnd =
    Math.round((totalEuiKwhM2Yr * safeArea * 3_200) / 10_000) * 10_000;

  // Solar shaft floor penetration depth from West window bay (height 2.85m)
  const elevRad = (Math.max(6, solar.elevationDeg) * Math.PI) / 180;
  const solarShaftDepthM =
    solar.elevationDeg <= 0
      ? 0
      : Math.round(Math.min(6.4, 2.85 / Math.tan(elevRad)) * 100) / 100;

  const sweepT = Math.max(0, Math.min(1, (solar.hour - 6.0) / 13.0));
  const solarSweepBias = Math.round((-0.46 + sweepT * 0.92) * 100) / 100;

  return {
    solarHour: solar.hour,
    formattedTime: solar.formattedTime,
    kelvin: kelvinProfile.kelvin,
    naturalLux,
    artificialLux,
    totalLux,
    artificialDimmingPct,
    circadianMelanopicEdiLux,
    ledPowerDensityWm2,
    annualLightingKwhM2,
    annualHvacKwhM2,
    totalEuiKwhM2Yr,
    euEnergyClass,
    annualEnergyCostVnd,
    solarShaftDepthM,
    solarSweepBias,
    isEveningHygge: solar.hour >= 18.8,
  };
}

export interface FloorplanSunPolygon {
  readonly visible: boolean;
  readonly points: readonly { xM: number; yM: number }[];
  readonly depthM: number;
  readonly tintHex: string;
  readonly opacity: number;
}

/**
 * Computes exact 2D CAD floorplan sunlight polygon streaming from the panoramic West
 * glass wall (x = 0) across the living room floor synced 1:1 with solarHour.
 */
export function computeFloorplanSunPolygon(
  room: RoomDimensions,
  solarHour: number
): FloorplanSunPolygon {
  const solar = computeSolarLightingState(solarHour);
  if (solar.elevationDeg <= 0.5) {
    return {
      visible: false,
      points: [],
      depthM: 0,
      tintHex: '#6f90c7',
      opacity: 0,
    };
  }

  const elevRad = (Math.max(8, solar.elevationDeg) * Math.PI) / 180;
  const depthM = Math.round(Math.min(room.widthM * 0.92, 2.65 / Math.tan(elevRad)) * 100) / 100;
  const sweepT = Math.max(0, Math.min(1, (solar.hour - 6.0) / 13.0));
  const shiftY = (sweepT - 0.5) * depthM * 0.55;

  const winStartY = Math.min(0.45, room.depthM * 0.1);
  const winEndY = Math.max(room.depthM - 0.45, room.depthM * 0.9);
  const clampY = (y: number) => Math.round(Math.max(0.05, Math.min(room.depthM - 0.05, y)) * 100) / 100;

  const isGolden = solar.moodId === 'golden-hour' || solar.moodId === 'dawn';
  return {
    visible: true,
    points: [
      { xM: 0, yM: winStartY },
      { xM: depthM, yM: clampY(winStartY + shiftY) },
      { xM: depthM, yM: clampY(winEndY + shiftY) },
      { xM: 0, yM: winEndY },
    ],
    depthM,
    tintHex: isGolden ? '#f5a855' : '#fce39c',
    opacity: isGolden ? 0.28 : 0.18,
  };
}

// ---------------------------------------------------------------------------
// 5. 2-Point Meter/Feet Architectural Measurement Ruler (Module 2)
// ---------------------------------------------------------------------------

export type MeasurementUnit = 'metric' | 'imperial';

export interface RulerPoint2D {
  readonly xM: number;
  readonly yM: number;
}

export interface RulerMeasurement {
  readonly id: string;
  readonly start: RulerPoint2D;
  readonly end: RulerPoint2D;
  readonly lengthM: number;
  readonly lengthFt: number;
  readonly dxM: number;
  readonly dyM: number;
  readonly angleDeg: number;
}

export const FEET_PER_METER = 3.28084;

export function computeRulerMeasurement(
  id: string,
  start: RulerPoint2D,
  end: RulerPoint2D
): RulerMeasurement {
  const dxM = Math.round((end.xM - start.xM) * 1000) / 1000;
  const dyM = Math.round((end.yM - start.yM) * 1000) / 1000;
  const lengthM = Math.round(Math.hypot(dxM, dyM) * 1000) / 1000;
  const lengthFt = Math.round(lengthM * FEET_PER_METER * 100) / 100;
  const angleDeg = Math.round(((Math.atan2(dyM, dxM) * 180) / Math.PI) * 10) / 10;
  return { id, start, end, lengthM, lengthFt, dxM, dyM, angleDeg };
}

export function formatRulerLength(lengthM: number, unit: MeasurementUnit): string {
  if (unit === 'imperial') {
    const totalInches = Math.round(lengthM * FEET_PER_METER * 12);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${feet}' ${inches}" (${(lengthM * FEET_PER_METER).toFixed(2)} ft)`;
  }
  return `${lengthM.toFixed(2)} m (${Math.round(lengthM * 100)} cm)`;
}

// ---------------------------------------------------------------------------
// 6. Structured JSON & Markdown Architectural Specification Exporters (Module 6)
// ---------------------------------------------------------------------------

export interface SpecificationExportPayload {
  readonly proposalCode: string;
  readonly projectTitle: string;
  readonly lang: Language;
  readonly currency: CurrencyCode;
  readonly packageId: NordicPackageId | 'custom';
  readonly room: RoomDimensions;
  readonly metrics: RoomMetrics;
  readonly woodId: WoodFinishId;
  readonly fabricId: FabricFinishId;
  readonly bomSummary: BomSummary;
  readonly surfaceEval: MaterialSpecEvaluation | null;
  readonly turnkeySummary: TurnkeyCombinedBoqSummary;
  readonly circadian: CircadianEnergyResult;
  readonly measurements: readonly RulerMeasurement[];
  readonly clientName: string;
  readonly clientEmail: string;
  readonly reservationId: string | null;
}

export function exportSpecificationJson(payload: SpecificationExportPayload): string {
  const pkg = payload.packageId === 'custom' ? null : getNordicPackage(payload.packageId);
  const wood = getWoodFinish(payload.woodId);
  const fabric = getFabricFinish(payload.fabricId);

  const doc = {
    schema: 'nordic-atelier.specification.v5',
    generatedAtUtc: new Date().toISOString(),
    proposalCode: payload.proposalCode,
    projectTitle: payload.projectTitle,
    designPackage: pkg ? { id: pkg.id, code: pkg.code, name: pkg.nameEn } : { id: 'custom', code: 'PKG-CUSTOM', name: 'Bespoke Custom' },
    client: {
      name: payload.clientName,
      email: payload.clientEmail,
      escrowReservationId: payload.reservationId,
    },
    spatialEnvelope: {
      widthM: payload.room.widthM,
      depthM: payload.room.depthM,
      areaM2: payload.metrics.areaM2,
      circulationRatioPct: payload.metrics.circulationRatioPct,
      circulationStatus: payload.metrics.circulationStatus,
      collisions: payload.metrics.collisions.length,
      clearanceWarnings: payload.metrics.clearanceWarnings.length,
    },
    materials: {
      wood: { id: wood.id, code: wood.code, name: wood.nameEn },
      fabric: { id: fabric.id, code: fabric.code, name: fabric.nameEn },
      surfaces: payload.surfaceEval?.lines.map((l) => ({
        category: l.surfaceId,
        tier: l.tier,
        sku: l.option.sku,
        name: l.option.nameEn,
        areaM2: l.effectiveAreaM2,
        costVnd: l.costVnd,
        carbonKgCo2e: l.embodiedCarbonKgCo2e,
      })) ?? [],
    },
    circadianAndEnergy: {
      solarTime: payload.circadian.formattedTime,
      kelvin: payload.circadian.kelvin,
      totalLux: payload.circadian.totalLux,
      melanopicEdiLux: payload.circadian.circadianMelanopicEdiLux,
      euEnergyClass: payload.circadian.euEnergyClass,
      totalEuiKwhM2Yr: payload.circadian.totalEuiKwhM2Yr,
    },
    measurements: payload.measurements,
    financialSchedule: {
      activeCurrency: payload.currency,
      grandTotalVnd: payload.turnkeySummary.grandTotalVnd,
      grandTotalUsd: convertVndToUsd(payload.turnkeySummary.grandTotalVnd),
      grandTotalEur: convertVndToEur(payload.turnkeySummary.grandTotalVnd),
      grandTotalDkk: convertVndToDkk(payload.turnkeySummary.grandTotalVnd),
      deposit30PctActiveCurrency: convertVndToCurrency(payload.turnkeySummary.depositVnd, payload.currency),
      totalEmbodiedCarbonKgCo2e: payload.turnkeySummary.totalEmbodiedCarbonKgCo2e,
      criticalPathWeeks: payload.turnkeySummary.criticalPathWeeks,
    },
    furnitureLines: payload.bomSummary.lines.map((l) => ({
      sku: l.sku,
      name: l.nameEn,
      qty: l.quantity,
      unitPriceVnd: l.unitPriceVnd,
      lineTotalVnd: l.lineTotalVnd,
    })),
  };

  return JSON.stringify(doc, null, 2);
}

export function exportSpecificationMarkdown(payload: SpecificationExportPayload): string {
  const wood = getWoodFinish(payload.woodId);
  const fabric = getFabricFinish(payload.fabricId);
  const pkgLabel =
    payload.packageId === 'custom'
      ? 'Bespoke Custom Specification'
      : getNordicPackage(payload.packageId).nameEn;

  const lines: string[] = [
    `# NORDIC ATELIER — Interior Design Specification (${payload.proposalCode})`,
    '',
    `- **Project:** ${payload.projectTitle}`,
    `- **Design Package:** ${pkgLabel}`,
    `- **Client:** ${payload.clientName} (${payload.clientEmail})`,
    `- **Studio Reservation ID:** ${payload.reservationId ?? 'Pending Escrow Lock'}`,
    `- **Envelope:** ${payload.room.widthM.toFixed(1)}m × ${payload.room.depthM.toFixed(1)}m (${payload.metrics.areaM2.toFixed(1)} m², ${payload.metrics.circulationRatioPct.toFixed(1)}% open flow)`,
    `- **Primary Timber & Textile:** ${wood.nameEn} (${wood.code}) · ${fabric.nameEn} (${fabric.code})`,
    `- **Circadian & Energy Rating:** ${payload.circadian.formattedTime} · ${payload.circadian.kelvin}K · ${payload.circadian.totalLux} lx · EU Class **${payload.circadian.euEnergyClass}** (${payload.circadian.totalEuiKwhM2Yr} kWh/m²·yr)`,
    '',
    '## Multi-Currency Turnkey Investment Schedule',
    '',
    `| Metric | ${payload.currency} (Active) | USD | EUR | DKK | VND |`,
    '| :--- | ---: | ---: | ---: | ---: | ---: |',
    `| Grand Total (incl. 6% Install + 8% VAT) | ${formatCurrency(payload.turnkeySummary.grandTotalVnd, payload.currency, payload.lang)} | ${formatCurrency(payload.turnkeySummary.grandTotalVnd, 'USD', 'en')} | ${formatCurrency(payload.turnkeySummary.grandTotalVnd, 'EUR', 'en')} | ${formatCurrency(payload.turnkeySummary.grandTotalVnd, 'DKK', 'en')} | ${formatCurrency(payload.turnkeySummary.grandTotalVnd, 'VND', 'en')} |`,
    `| 30% Bespoke Production Escrow | ${formatCurrency(payload.turnkeySummary.depositVnd, payload.currency, payload.lang)} | ${formatCurrency(payload.turnkeySummary.depositVnd, 'USD', 'en')} | ${formatCurrency(payload.turnkeySummary.depositVnd, 'EUR', 'en')} | ${formatCurrency(payload.turnkeySummary.depositVnd, 'DKK', 'en')} | ${formatCurrency(payload.turnkeySummary.depositVnd, 'VND', 'en')} |`,
    '',
    `- **Total Embodied Carbon:** ${payload.turnkeySummary.totalEmbodiedCarbonKgCo2e.toLocaleString('en-US')} kgCO2e`,
    `- **Critical-Path Lead Time:** ${payload.turnkeySummary.criticalPathWeeks} weeks`,
    '',
    '## Itemized Bespoke Furniture BOM',
    '',
    '| SKU | Piece | Qty | Line Total |',
    '| :--- | :--- | ---: | ---: |',
    ...payload.bomSummary.lines.map(
      (l) => `| ${l.sku} | ${l.nameEn} | ${l.quantity} | ${formatCurrency(l.lineTotalVnd, payload.currency, payload.lang)} |`
    ),
  ];

  if (payload.measurements.length > 0) {
    lines.push('', '## Architectural Ruler Measurements', '');
    for (const m of payload.measurements) {
      lines.push(
        `- **${m.id}:** (${m.start.xM.toFixed(2)}m, ${m.start.yM.toFixed(2)}m) -> (${m.end.xM.toFixed(2)}m, ${m.end.yM.toFixed(2)}m) = **${m.lengthM.toFixed(2)} m** / **${m.lengthFt.toFixed(2)} ft**`
      );
    }
  }

  return lines.join('\n');
}
