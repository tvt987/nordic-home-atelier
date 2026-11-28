/**
 * Nordic Atelier v3.0 — Building-Science Daylight, NKBA Ergonomics & Sabine Acoustics Engine
 *
 * Pure, deterministic TypeScript physics engine with 1:1 numerical parity against
 * backend/src/NordicAtelier.Domain/Spatial/DaylightErgonomicsService.cs (.NET 10).
 *
 * Standards & Equations:
 *  1. Daylight Factor (BRE / CIBSE Lynes Equation):
 *       DF (%) = (T_vis * M_f * A_g * theta) / (A_total * (1 - R^2)) * depthModifier
 *  2. Solar Geometry & Vertical Irradiance:
 *       11-hour clear-sky Meinel integration across h = -5..+5 for Saigon (10.8°N) vs Copenhagen (55.7°N)
 *  3. Daylight Glare Probability (Wienold Simplified DGP):
 *       Imperceptible (< 0.35) | Perceptible (0.35–0.40) | Disturbing (>= 0.40)
 *  4. NKBA Kitchen Work-Triangle Standards:
 *       Each leg 1.22m–2.74m (4–9 ft), perimeter 4.0m–7.9m (13–26 ft), island encroachment <= 30cm
 *  5. Sabine Reverberation Time:
 *       RT60 = 0.161 * V / A  (Target Scandinavian Calm living band: 0.35s–0.55s)
 */

export type FacadeOrientation = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
export type GlazingType = 'single-clear' | 'double-low-e' | 'triple-nordic-argon';
export type SolarSeason = 'summer-solstice' | 'equinox' | 'winter-solstice';
export type LatitudePreset = 'saigon' | 'copenhagen';
export type GlareVerdict = 'Imperceptible' | 'Perceptible' | 'Disturbing';
export type DaylightPerformanceGrade = 'Optimal' | 'Advisory' | 'Critical';

export type NkbaPresetId =
  | 'galley-compact'
  | 'nordic-l-shape'
  | 'chef-island-optimal'
  | 'broken-corridor-violation';
export type NkbaLegId = 'sinkToCooktop' | 'cooktopToFridge' | 'fridgeToSink';
export type NkbaLegStatus = 'pass' | 'too-short' | 'too-long';
export type NkbaVerdict = 'ERGONOMIC PASS' | 'VIOLATION';

export type AcousticVerdict = 'Over-Damped' | 'Scandinavian Calm' | 'Reverberant';

export interface GlazingSpec {
  id: GlazingType;
  labelEn: string;
  labelVi: string;
  tVis: number;
  shgc: number;
  uValueWm2K: number;
  frameFactor: number;
}

export interface LatitudeSpec {
  id: LatitudePreset;
  labelEn: string;
  labelVi: string;
  latitudeDeg: number;
  baseSkyIlluminanceLux: number;
  atmosphericClarity: number;
  baseCoolingDeltaT: number;
}

export interface DaylightSolarInput {
  roomWidthM: number;
  roomDepthM: number;
  ceilingHeightM: number;
  windowToWallRatioPct: number;
  orientation: FacadeOrientation;
  glazingType: GlazingType;
  season: SolarSeason;
  latitudePreset: LatitudePreset;
}

export interface DepthLuxContour {
  zoneIndex: number;
  labelEn: string;
  labelVi: string;
  depthStartM: number;
  depthEndM: number;
  estimatedLux: number;
  daylightFactorPct: number;
}

export interface DaylightSolarResult {
  roomWidthM: number;
  roomDepthM: number;
  ceilingHeightM: number;
  windowToWallRatioPct: number;
  floorAreaM2: number;
  glazingAreaM2: number;
  roomVolumeM3: number;
  orientation: FacadeOrientation;
  facadeAzimuthDeg: number;
  glazingType: GlazingType;
  season: SolarSeason;
  latitudePreset: LatitudePreset;
  latitudeDeg: number;
  solarDeclinationDeg: number;
  peakSolarAltitudeDeg: number;
  peakSolarAzimuthDeg: number;
  sunPenetrationDepthM: number;
  daylightFactorPct: number;
  annualIlluminanceLux: number;
  daylightGlareProbability: number;
  glareVerdict: GlareVerdict;
  solarHeatGainWm2: number;
  solarCoolingLoadBtuM2: number;
  performanceGrade: DaylightPerformanceGrade;
  recommendationEn: string;
  recommendationVi: string;
  depthContours: DepthLuxContour[];
}

export interface NkbaKitchenInput {
  sinkToCooktopM: number;
  cooktopToFridgeM: number;
  fridgeToSinkM: number;
  islandObstruction: boolean;
  islandEncroachmentCm?: number;
}

export interface NkbaLegAudit {
  id: NkbaLegId;
  labelEn: string;
  labelVi: string;
  lengthM: number;
  lengthFt: number;
  status: NkbaLegStatus;
  pass: boolean;
  /** Positive = needs lengthening (+m); Negative = exceeds max (-m); 0 = compliant */
  deltaM: number;
}

export interface NkbaKitchenPreset {
  id: NkbaPresetId;
  nameEn: string;
  nameVi: string;
  descriptionEn: string;
  descriptionVi: string;
  input: NkbaKitchenInput;
}

export interface NkbaKitchenResult {
  verdict: NkbaVerdict;
  isPass: boolean;
  violationCount: number;
  legs: NkbaLegAudit[];
  perimeterM: number;
  perimeterFt: number;
  perimeterPass: boolean;
  perimeterDeltaM: number;
  islandObstruction: boolean;
  islandEncroachmentCm: number;
  obstructionPass: boolean;
  triangleGeometryValid: boolean;
  summaryEn: string;
  summaryVi: string;
}

export interface SabineAcousticsInput {
  roomWidthM: number;
  roomDepthM: number;
  ceilingHeightM: number;
  windowToWallRatioPct: number;
  oakSlatsWallPct: number;
  boucleDraperyPct: number;
  woolRugFloorPct: number;
  exposedMicrocementPct: number;
}

export interface SabineMaterialContribution {
  id: 'oakSlats' | 'boucleDrapery' | 'woolRug' | 'exposedMicrocement' | 'architecturalShell';
  labelEn: string;
  labelVi: string;
  surfaceAreaM2: number;
  alphaCoeff: number;
  sabinsM2: number;
  sharePct: number;
}

export interface SabineAcousticsResult {
  roomVolumeM3: number;
  totalAbsorptionSabins: number;
  rt60Seconds: number;
  targetMinSeconds: number;
  targetMaxSeconds: number;
  inTargetBand: boolean;
  verdict: AcousticVerdict;
  deltaToTargetSeconds: number;
  contributions: SabineMaterialContribution[];
  recommendationEn: string;
  recommendationVi: string;
}

export interface DaylightErgonomicsBundleInput {
  daylight: DaylightSolarInput;
  kitchen: NkbaKitchenInput;
  acoustics: Omit<SabineAcousticsInput, 'roomWidthM' | 'roomDepthM' | 'ceilingHeightM' | 'windowToWallRatioPct'>;
}

export interface DaylightErgonomicsBundleResult {
  daylight: DaylightSolarResult;
  kitchen: NkbaKitchenResult;
  acoustics: SabineAcousticsResult;
  overallStudioPass: boolean;
}

// ---------------------------------------------------------------------------
// Architectural Constants (Mirrored 1:1 in .NET 10 Domain)
// ---------------------------------------------------------------------------

export const MIN_ROOM_DIM_M = 2.5;
export const MAX_ROOM_DIM_M = 15.0;
export const MIN_CEILING_HEIGHT_M = 2.4;
export const MAX_CEILING_HEIGHT_M = 5.5;
export const MIN_WWR_PCT = 15;
export const MAX_WWR_PCT = 70;

export const NKBA_MIN_LEG_M = 1.22; // 4.0 ft
export const NKBA_MAX_LEG_M = 2.74; // 9.0 ft
export const NKBA_MIN_PERIMETER_M = 4.0; // 13.1 ft
export const NKBA_MAX_PERIMETER_M = 7.9; // 25.9 ft
export const NKBA_MAX_ENCROACHMENT_CM = 30; // 12 in
export const NKBA_DEFAULT_OBSTRUCTION_CM = 45;

export const SABINE_CONSTANT = 0.161;
export const RT60_TARGET_MIN_S = 0.35;
export const RT60_TARGET_MAX_S = 0.55;

export const BTU_PER_WATT_HOUR = 3.41214;
export const FEET_PER_METER = 3.28084;

const MEAN_SURFACE_REFLECTANCE = 0.56;
const VISIBLE_SKY_ANGLE_DEG = 72.0;
const EXTRATERRESTRIAL_IRRADIANCE_WM2 = 1361.0;

export const FACADE_ORIENTATIONS: readonly FacadeOrientation[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW',
];

export const ORIENTATION_AZIMUTH_DEG: Record<FacadeOrientation, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

export const SEASON_DECLINATION_DEG: Record<SolarSeason, number> = {
  'summer-solstice': 23.44,
  equinox: 0.0,
  'winter-solstice': -23.44,
};

export const GLAZING_SPECS: Record<GlazingType, GlazingSpec> = {
  'single-clear': {
    id: 'single-clear',
    labelEn: 'Single Clear 6mm',
    labelVi: 'Kính Đơn Trong 6mm',
    tVis: 0.88,
    shgc: 0.82,
    uValueWm2K: 5.8,
    frameFactor: 0.85,
  },
  'double-low-e': {
    id: 'double-low-e',
    labelEn: 'Double Low-E Solar',
    labelVi: 'Kính Hộp Low-E Cách Nhiệt',
    tVis: 0.7,
    shgc: 0.42,
    uValueWm2K: 1.6,
    frameFactor: 0.82,
  },
  'triple-nordic-argon': {
    id: 'triple-nordic-argon',
    labelEn: 'Triple Nordic Argon',
    labelVi: 'Kính 3 Lớp Khí Argon Bắc Âu',
    tVis: 0.58,
    shgc: 0.3,
    uValueWm2K: 0.85,
    frameFactor: 0.78,
  },
};

export const LATITUDE_SPECS: Record<LatitudePreset, LatitudeSpec> = {
  saigon: {
    id: 'saigon',
    labelEn: 'Saigon (10.8°N)',
    labelVi: 'Sài Gòn (10.8°B)',
    latitudeDeg: 10.8,
    baseSkyIlluminanceLux: 18500,
    atmosphericClarity: 0.7,
    baseCoolingDeltaT: 9.0,
  },
  copenhagen: {
    id: 'copenhagen',
    labelEn: 'Copenhagen (55.7°N)',
    labelVi: 'Copenhagen (55.7°B)',
    latitudeDeg: 55.7,
    baseSkyIlluminanceLux: 10500,
    atmosphericClarity: 0.74,
    baseCoolingDeltaT: 4.0,
  },
};

export const NKBA_KITCHEN_PRESETS: readonly NkbaKitchenPreset[] = [
  {
    id: 'galley-compact',
    nameEn: 'Galley Compact',
    nameVi: 'Bếp Hành Lang Gọn',
    descriptionEn: 'Tight urban apartment linear galley — 4.70m perimeter',
    descriptionVi: 'Bếp căn hộ nhỏ gọn chuẩn mực — chu vi 4.70m',
    input: {
      sinkToCooktopM: 1.5,
      cooktopToFridgeM: 1.75,
      fridgeToSinkM: 1.45,
      islandObstruction: false,
      islandEncroachmentCm: 0,
    },
  },
  {
    id: 'nordic-l-shape',
    nameEn: 'Nordic L-Shape',
    nameVi: 'Bếp Chữ L Bắc Âu',
    descriptionEn: 'Balanced Scandinavian residential kitchen — 6.05m perimeter',
    descriptionVi: 'Bếp chữ L cân bằng kiểu Bắc Âu — chu vi 6.05m',
    input: {
      sinkToCooktopM: 1.85,
      cooktopToFridgeM: 2.15,
      fridgeToSinkM: 2.05,
      islandObstruction: false,
      islandEncroachmentCm: 0,
    },
  },
  {
    id: 'chef-island-optimal',
    nameEn: 'Chef Island Optimal',
    nameVi: 'Đảo Bếp Chef Chuẩn',
    descriptionEn: 'Open entertaining kitchen with clear island setback — 6.70m',
    descriptionVi: 'Bếp đảo chuẩn khoảng lùi thoáng — chu vi 6.70m',
    input: {
      sinkToCooktopM: 2.1,
      cooktopToFridgeM: 2.35,
      fridgeToSinkM: 2.25,
      islandObstruction: false,
      islandEncroachmentCm: 0,
    },
  },
  {
    id: 'broken-corridor-violation',
    nameEn: 'Broken Corridor Violation',
    nameVi: 'Lỗi Hành Lang & Đảo Bếp',
    descriptionEn: 'Undersized prep gap, overstretched fridge leg + 48cm island block',
    descriptionVi: 'Bồn quá sát bếp, tủ lạnh quá xa + đảo bếp lấn 48cm',
    input: {
      sinkToCooktopM: 0.95,
      cooktopToFridgeM: 3.45,
      fridgeToSinkM: 3.85,
      islandObstruction: true,
      islandEncroachmentCm: 48,
    },
  },
];

export const DEFAULT_DAYLIGHT_INPUT: DaylightSolarInput = {
  roomWidthM: 7.4,
  roomDepthM: 5.4,
  ceilingHeightM: 3.0,
  windowToWallRatioPct: 42,
  orientation: 'SE',
  glazingType: 'double-low-e',
  season: 'equinox',
  latitudePreset: 'saigon',
};

export const DEFAULT_NKBA_INPUT: NkbaKitchenInput = {
  ...NKBA_KITCHEN_PRESETS[1]!.input,
};

export const DEFAULT_ACOUSTICS_MIX = {
  oakSlatsWallPct: 40,
  boucleDraperyPct: 65,
  woolRugFloorPct: 50,
  exposedMicrocementPct: 25,
};

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((val + Number.EPSILON) * factor) / factor;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180.0;
}

function radToDeg(rad: number): number {
  return (rad * 180.0) / Math.PI;
}

// ---------------------------------------------------------------------------
// 1. Daylight & Solar-Gain Compass Engine
// ---------------------------------------------------------------------------

export function computeDaylightSolarAnalysis(input: DaylightSolarInput): DaylightSolarResult {
  const roomWidthM = roundTo(clamp(input.roomWidthM, MIN_ROOM_DIM_M, MAX_ROOM_DIM_M), 2);
  const roomDepthM = roundTo(clamp(input.roomDepthM, MIN_ROOM_DIM_M, MAX_ROOM_DIM_M), 2);
  const ceilingHeightM = roundTo(
    clamp(input.ceilingHeightM, MIN_CEILING_HEIGHT_M, MAX_CEILING_HEIGHT_M),
    2
  );
  const windowToWallRatioPct = roundTo(clamp(input.windowToWallRatioPct, MIN_WWR_PCT, MAX_WWR_PCT), 1);

  const glazing = GLAZING_SPECS[input.glazingType] ?? GLAZING_SPECS['double-low-e'];
  const latSpec = LATITUDE_SPECS[input.latitudePreset] ?? LATITUDE_SPECS.saigon;
  const facadeAzimuthDeg = ORIENTATION_AZIMUTH_DEG[input.orientation] ?? 180;
  const solarDeclinationDeg = SEASON_DECLINATION_DEG[input.season] ?? 0.0;

  const floorAreaM2 = roomWidthM * roomDepthM;
  const facadeWallAreaM2 = roomWidthM * ceilingHeightM;
  const glazingAreaM2 = facadeWallAreaM2 * (windowToWallRatioPct / 100.0);
  const roomVolumeM3 = floorAreaM2 * ceilingHeightM;
  const totalSurfaceAreaM2 =
    2.0 * (roomWidthM * roomDepthM + roomWidthM * ceilingHeightM + roomDepthM * ceilingHeightM);

  // BRE / CIBSE Lynes average Daylight Factor with room-depth attenuation
  const depthRatio = roomDepthM / ceilingHeightM;
  const depthModifier = clamp(1.0 / (1.0 + Math.max(0.0, depthRatio - 1.8) * 0.14), 0.55, 1.0);
  const rawDfPct =
    ((glazing.tVis * glazing.frameFactor * glazingAreaM2 * VISIBLE_SKY_ANGLE_DEG) /
      (totalSurfaceAreaM2 * (1.0 - MEAN_SURFACE_REFLECTANCE * MEAN_SURFACE_REFLECTANCE))) *
    depthModifier;
  const daylightFactorPct = roundTo(rawDfPct, 2);

  // 11-step hourly clear-sky spherical solar geometry (h = -5..+5)
  const phi = degToRad(latSpec.latitudeDeg);
  const delta = degToRad(solarDeclinationDeg);

  let peakBeamWm2 = 0.0;
  let peakTotalWm2 = 0.0;
  let peakSolarAltitudeDeg = clamp(
    90.0 - Math.abs(latSpec.latitudeDeg - solarDeclinationDeg),
    6.0,
    90.0
  );
  let peakSolarAzimuthDeg = latSpec.latitudeDeg >= solarDeclinationDeg ? 180.0 : 0.0;
  let sumTotalVerticalWm2 = 0.0;
  let daylightHours = 0;

  for (let hr = -5; hr <= 5; hr++) {
    const omega = degToRad(hr * 15.0);
    const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(omega);
    if (sinAlt <= 0.02) {
      continue;
    }

    daylightHours += 1;
    const altRad = Math.asin(clamp(sinAlt, -1.0, 1.0));
    const cosAlt = Math.cos(altRad);
    const cosAzRaw = clamp(
      (Math.sin(delta) - sinAlt * Math.sin(phi)) / Math.max(1e-6, cosAlt * Math.cos(phi)),
      -1.0,
      1.0
    );
    let azDeg = radToDeg(Math.acos(cosAzRaw));
    if (hr > 0) {
      azDeg = 360.0 - azDeg;
    }

    const airMass = 1.0 / Math.max(sinAlt, 0.12);
    const iDn =
      EXTRATERRESTRIAL_IRRADIANCE_WM2 * Math.pow(latSpec.atmosphericClarity, Math.pow(airMass, 0.678));
    const cosTheta = cosAlt * Math.cos(degToRad(azDeg - facadeAzimuthDeg));
    const iBeamV = iDn * Math.max(0.0, cosTheta);
    const iDiffuseV = 0.24 * iDn * sinAlt;
    const iTotalV = iBeamV + iDiffuseV;

    sumTotalVerticalWm2 += iTotalV;
    if (iTotalV > peakTotalWm2) {
      peakTotalWm2 = iTotalV;
      peakBeamWm2 = iBeamV;
      peakSolarAltitudeDeg = radToDeg(altRad);
      peakSolarAzimuthDeg = azDeg;
    }
  }

  const avgTotalVerticalWm2 = sumTotalVerticalWm2 / Math.max(1, daylightHours);

  // Seasonal & orientation-adjusted indoor illuminance (lux)
  const seasonLuxFactor =
    latSpec.id === 'saigon'
      ? input.season === 'summer-solstice'
        ? 1.04
        : input.season === 'equinox'
          ? 1.08
          : 0.94
      : input.season === 'summer-solstice'
        ? 1.32
        : input.season === 'equinox'
          ? 0.92
          : 0.36;

  const orientLuxBoost = 0.82 + 0.38 * (avgTotalVerticalWm2 / 520.0);
  const annualIlluminanceLux = Math.round(
    (rawDfPct / 100.0) * latSpec.baseSkyIlluminanceLux * seasonLuxFactor * orientLuxBoost
  );

  // Solar Heat Gain Cooling Load (W/m² & BTU/m² normalized by floor area)
  const conductiveDeltaT =
    latSpec.id === 'saigon'
      ? latSpec.baseCoolingDeltaT *
        (input.season === 'summer-solstice' ? 1.05 : input.season === 'equinox' ? 1.0 : 0.78)
      : input.season === 'summer-solstice'
        ? latSpec.baseCoolingDeltaT
        : 0.0;

  const qSolarW = glazingAreaM2 * glazing.shgc * peakTotalWm2;
  const qConductiveW = glazingAreaM2 * glazing.uValueWm2K * conductiveDeltaT * 0.35;
  const solarHeatGainWm2 = roundTo((qSolarW + qConductiveW) / floorAreaM2, 1);
  const solarCoolingLoadBtuM2 = roundTo(solarHeatGainWm2 * BTU_PER_WATT_HOUR, 1);

  // Wienold Simplified Daylight Glare Probability (DGP) at 2m seated reference point
  const viewFactor = 0.025 + 0.085 * (windowToWallRatioPct / MAX_WWR_PCT);
  const verticalEyeLux = peakTotalWm2 * 105.0 * glazing.tVis * glazing.frameFactor * viewFactor;
  const lowAngleGlareTerm =
    peakBeamWm2 > 120.0
      ? Math.max(0.0, (58.0 - peakSolarAltitudeDeg) / 58.0) *
        0.13 *
        (peakBeamWm2 / 650.0) *
        glazing.tVis *
        (0.5 + 0.5 * (windowToWallRatioPct / MAX_WWR_PCT))
      : 0.0;
  const daylightGlareProbability = roundTo(
    clamp(5.87e-5 * verticalEyeLux + 0.16 + lowAngleGlareTerm, 0.16, 0.75),
    3
  );

  const glareVerdict: GlareVerdict =
    daylightGlareProbability < 0.35
      ? 'Imperceptible'
      : daylightGlareProbability < 0.4
        ? 'Perceptible'
        : 'Disturbing';

  // Direct sun penetration across room depth
  const windowHeadHeightM = ceilingHeightM * 0.85;
  const rawPenetrationM =
    peakBeamWm2 > 60.0
      ? windowHeadHeightM / Math.tan(degToRad(Math.max(peakSolarAltitudeDeg, 8.0)))
      : Math.min(roomDepthM * 0.28, 1.1);
  const sunPenetrationDepthM = roundTo(clamp(rawPenetrationM, 0.35, roomDepthM), 2);

  // 4 spatial daylight lux decay contours across room depth
  const contourSpecs = [
    { labelEn: 'Window Perimeter', labelVi: 'Vùng Sát Cửa Kính', decay: 1.85 },
    { labelEn: 'Primary Lounge', labelVi: 'Vùng Tiếp Khách Chính', decay: 1.12 },
    { labelEn: 'Mid-Room Core', labelVi: 'Vùng Trung Tâm Phòng', decay: 0.64 },
    { labelEn: 'Rear Architectural Wall', labelVi: 'Vùng Tường Hậu', decay: 0.34 },
  ];
  const zoneDepth = roomDepthM / 4.0;
  const depthContours: DepthLuxContour[] = contourSpecs.map((spec, idx) => ({
    zoneIndex: idx,
    labelEn: spec.labelEn,
    labelVi: spec.labelVi,
    depthStartM: roundTo(idx * zoneDepth, 2),
    depthEndM: roundTo((idx + 1) * zoneDepth, 2),
    estimatedLux: Math.max(15, Math.round(annualIlluminanceLux * spec.decay)),
    daylightFactorPct: roundTo(daylightFactorPct * spec.decay, 2),
  }));

  // Performance Grade & Architectural Recommendation
  let performanceGrade: DaylightPerformanceGrade;
  let recommendationEn: string;
  let recommendationVi: string;

  if (glareVerdict === 'Disturbing' || solarHeatGainWm2 > 110.0) {
    performanceGrade = 'Critical';
    recommendationEn =
      input.glazingType === 'single-clear'
        ? 'High solar heat gain and disturbing glare detected. Upgrade immediately to Double Low-E or Triple Nordic Argon glazing and add exterior vertical timber louvers.'
        : 'Direct low-angle sun triggers glare or excess cooling load. Reduce WWR toward 35–42% or pair facade with 1.0m cantilevered brise-soleil and sheer flax screens.';
    recommendationVi =
      input.glazingType === 'single-clear'
        ? 'Cảnh báo bức xạ nhiệt cao và chói lóa khó chịu. Cần nâng cấp ngay lên kính hộp Low-E hoặc kính 3 lớp Argon kết hợp lam gỗ chắn nắng ngoại thất.'
        : 'Nắng xiên góc thấp gây chói lóa hoặc tải lạnh cao. Nên giảm tỷ lệ cửa kính về 35–42% hoặc bổ sung mái đua 1.0m cùng rèm vải lanh tán xạ.';
  } else if (daylightFactorPct < 2.0 || annualIlluminanceLux < 200) {
    performanceGrade = 'Advisory';
    recommendationEn =
      'Daylight Factor falls below the 2.0% EN 17037 residential calm threshold. Increase WWR toward 40–50%, raise lintel height, or pair with 3000K high-CRI wall washers.';
    recommendationVi =
      'Hệ số chiếu sáng tự nhiên dưới chuẩn 2.0% EN 17037. Nên tăng tỷ lệ kính lên 40–50%, nâng cao lanh-tô cửa hoặc kết hợp đèn hắt tường CRI 95+ 3000K.';
  } else if (glareVerdict === 'Perceptible' || solarHeatGainWm2 > 68.0) {
    performanceGrade = 'Advisory';
    recommendationEn =
      'Strong natural daylight with perceptible perimeter glare. Pair glazing with semi-sheer Belgian linen drapery to soften luminance contrast while maintaining views.';
    recommendationVi =
      'Ánh sáng tự nhiên dồi dào nhưng có độ chói nhẹ sát cửa kính. Nên kết hợp rèm vải lanh Bỉ bán xuyên sáng để làm dịu tương phản mà vẫn giữ tầm nhìn.';
  } else {
    performanceGrade = 'Optimal';
    recommendationEn =
      'Balanced Scandinavian daylight envelope: meets EN 17037 DF >= 2.0% with imperceptible glare and controlled cooling load.';
    recommendationVi =
      'Vỏ bao che ánh sáng chuẩn Bắc Âu tối ưu: đạt hệ số DF >= 2.0% theo EN 17037, không gây chói và kiểm soát tốt tải nhiệt làm mát.';
  }

  return {
    roomWidthM,
    roomDepthM,
    ceilingHeightM,
    windowToWallRatioPct,
    floorAreaM2: roundTo(floorAreaM2, 2),
    glazingAreaM2: roundTo(glazingAreaM2, 2),
    roomVolumeM3: roundTo(roomVolumeM3, 2),
    orientation: input.orientation,
    facadeAzimuthDeg,
    glazingType: input.glazingType,
    season: input.season,
    latitudePreset: latSpec.id,
    latitudeDeg: latSpec.latitudeDeg,
    solarDeclinationDeg,
    peakSolarAltitudeDeg: roundTo(peakSolarAltitudeDeg, 1),
    peakSolarAzimuthDeg: roundTo(peakSolarAzimuthDeg, 1),
    sunPenetrationDepthM,
    daylightFactorPct,
    annualIlluminanceLux,
    daylightGlareProbability,
    glareVerdict,
    solarHeatGainWm2,
    solarCoolingLoadBtuM2,
    performanceGrade,
    recommendationEn,
    recommendationVi,
    depthContours,
  };
}

// ---------------------------------------------------------------------------
// 2. NKBA Kitchen Work-Triangle Ergonomics Validator & Auto-Optimizer
// ---------------------------------------------------------------------------

function auditSingleLeg(
  id: NkbaLegId,
  labelEn: string,
  labelVi: string,
  rawLengthM: number
): NkbaLegAudit {
  const lengthM = roundTo(clamp(rawLengthM, 0.5, 6.0), 2);
  let status: NkbaLegStatus = 'pass';
  let deltaM = 0;

  if (lengthM < NKBA_MIN_LEG_M) {
    status = 'too-short';
    deltaM = roundTo(NKBA_MIN_LEG_M - lengthM, 2);
  } else if (lengthM > NKBA_MAX_LEG_M) {
    status = 'too-long';
    deltaM = roundTo(NKBA_MAX_LEG_M - lengthM, 2); // negative value
  }

  return {
    id,
    labelEn,
    labelVi,
    lengthM,
    lengthFt: roundTo(lengthM * FEET_PER_METER, 1),
    status,
    pass: status === 'pass',
    deltaM,
  };
}

export function evaluateNkbaKitchenTriangle(input: NkbaKitchenInput): NkbaKitchenResult {
  const legA = auditSingleLeg('sinkToCooktop', 'Sink ↔ Cooktop', 'Bồn Rửa ↔ Bếp Nấu', input.sinkToCooktopM);
  const legB = auditSingleLeg(
    'cooktopToFridge',
    'Cooktop ↔ Fridge',
    'Bếp Nấu ↔ Tủ Lạnh',
    input.cooktopToFridgeM
  );
  const legC = auditSingleLeg('fridgeToSink', 'Fridge ↔ Sink', 'Tủ Lạnh ↔ Bồn Rửa', input.fridgeToSinkM);
  const legs: NkbaLegAudit[] = [legA, legB, legC];

  const perimeterM = roundTo(legA.lengthM + legB.lengthM + legC.lengthM, 2);
  const perimeterFt = roundTo(perimeterM * FEET_PER_METER, 1);

  let perimeterDeltaM = 0;
  if (perimeterM < NKBA_MIN_PERIMETER_M) {
    perimeterDeltaM = roundTo(NKBA_MIN_PERIMETER_M - perimeterM, 2);
  } else if (perimeterM > NKBA_MAX_PERIMETER_M) {
    perimeterDeltaM = roundTo(NKBA_MAX_PERIMETER_M - perimeterM, 2);
  }
  const perimeterPass = perimeterDeltaM === 0;

  const rawEncroachmentCm =
    input.islandEncroachmentCm !== undefined
      ? Math.round(clamp(input.islandEncroachmentCm, 0, 120))
      : 0;
  const encroachmentCm = input.islandObstruction
    ? Math.max(NKBA_DEFAULT_OBSTRUCTION_CM, rawEncroachmentCm)
    : rawEncroachmentCm;
  const effectiveObstruction = encroachmentCm > NKBA_MAX_ENCROACHMENT_CM;
  const obstructionPass = !effectiveObstruction;

  const triangleGeometryValid =
    legA.lengthM + legB.lengthM > legC.lengthM &&
    legB.lengthM + legC.lengthM > legA.lengthM &&
    legC.lengthM + legA.lengthM > legB.lengthM;

  const legFailures = legs.filter((l) => !l.pass).length;
  const violationCount = legFailures + (perimeterPass ? 0 : 1) + (obstructionPass ? 0 : 1);
  const isPass = violationCount === 0;
  const verdict: NkbaVerdict = isPass ? 'ERGONOMIC PASS' : 'VIOLATION';

  const summaryEn = isPass
    ? `All 3 kitchen work-triangle legs (${perimeterM.toFixed(2)}m perimeter) comply with NKBA 1.22–2.74m leg & 4.0–7.9m perimeter standards with unobstructed flow.`
    : `${violationCount} NKBA architectural violation${violationCount > 1 ? 's' : ''} detected. Click Auto-Optimize to project legs and island setback strictly into NKBA spec.`;

  const summaryVi = isPass
    ? `Cả 3 cạnh tam giác bếp (chu vi ${perimeterM.toFixed(2)}m) đều đạt chuẩn NKBA (cạnh 1.22–2.74m, chu vi 4.0–7.9m) và không bị đảo bếp cản lối.`
    : `Phát hiện ${violationCount} vi phạm chuẩn công thái NKBA. Bấm Tự Động Tối Ưu để hiệu chỉnh ngay 3 cạnh và khoảng lùi đảo bếp về chuẩn.`;

  return {
    verdict,
    isPass,
    violationCount,
    legs,
    perimeterM,
    perimeterFt,
    perimeterPass,
    perimeterDeltaM,
    islandObstruction: effectiveObstruction,
    islandEncroachmentCm: encroachmentCm,
    obstructionPass,
    triangleGeometryValid,
    summaryEn,
    summaryVi,
  };
}

/**
 * Deterministic 1-click projection of any arbitrary kitchen triangle into strict NKBA compliance:
 *  - Every leg in [1.22m, 2.74m]
 *  - Total perimeter in [4.00m, 7.90m]
 *  - Strict Euclidean triangle inequality satisfied (maxLeg <= other1 + other2 - 0.15)
 *  - Zero island obstruction (0 cm encroachment)
 */
export function optimizeNkbaKitchenTriangle(input: NkbaKitchenInput): NkbaKitchenInput {
  const legs = [
    clamp(input.sinkToCooktopM, NKBA_MIN_LEG_M, NKBA_MAX_LEG_M),
    clamp(input.cooktopToFridgeM, NKBA_MIN_LEG_M, NKBA_MAX_LEG_M),
    clamp(input.fridgeToSinkM, NKBA_MIN_LEG_M, NKBA_MAX_LEG_M),
  ];

  // Step 1: Enforce perimeter [4.00, 7.90]
  for (let iter = 0; iter < 4; iter++) {
    const sum = legs[0]! + legs[1]! + legs[2]!;
    if (sum < NKBA_MIN_PERIMETER_M) {
      const deficit = NKBA_MIN_PERIMETER_M - sum;
      const slack = legs.map((l) => Math.max(0, NKBA_MAX_LEG_M - l));
      const totalSlack = slack[0]! + slack[1]! + slack[2]!;
      if (totalSlack > 1e-6) {
        for (let i = 0; i < 3; i++) {
          legs[i] = clamp(legs[i]! + deficit * (slack[i]! / totalSlack), NKBA_MIN_LEG_M, NKBA_MAX_LEG_M);
        }
      }
    } else if (sum > NKBA_MAX_PERIMETER_M) {
      const excess = sum - NKBA_MAX_PERIMETER_M;
      const slack = legs.map((l) => Math.max(0, l - NKBA_MIN_LEG_M));
      const totalSlack = slack[0]! + slack[1]! + slack[2]!;
      if (totalSlack > 1e-6) {
        for (let i = 0; i < 3; i++) {
          legs[i] = clamp(legs[i]! - excess * (slack[i]! / totalSlack), NKBA_MIN_LEG_M, NKBA_MAX_LEG_M);
        }
      }
    } else {
      break;
    }
  }

  // Step 2: Ensure strict triangle inequality while keeping bounds intact
  let maxIdx = 0;
  if (legs[1]! > legs[maxIdx]!) maxIdx = 1;
  if (legs[2]! > legs[maxIdx]!) maxIdx = 2;
  const otherIdxs = [0, 1, 2].filter((idx) => idx !== maxIdx);
  const otherSum = legs[otherIdxs[0]!]! + legs[otherIdxs[1]!]!;
  if (legs[maxIdx]! >= otherSum - 0.15) {
    const needed = legs[maxIdx]! - (otherSum - 0.15);
    const reduceMax = Math.min(needed * 0.5, legs[maxIdx]! - NKBA_MIN_LEG_M);
    legs[maxIdx] = legs[maxIdx]! - reduceMax;
    const boostEach = (needed - reduceMax) * 0.5;
    for (const oi of otherIdxs) {
      legs[oi] = clamp(legs[oi]! + boostEach, NKBA_MIN_LEG_M, NKBA_MAX_LEG_M);
    }
  }

  // Step 3: Round to 0.01m and apply exact rounding guard for perimeter boundaries
  const rounded = legs.map((l) => roundTo(clamp(l, NKBA_MIN_LEG_M, NKBA_MAX_LEG_M), 2));
  let roundedSum = roundTo(rounded[0]! + rounded[1]! + rounded[2]!, 2);
  if (roundedSum < NKBA_MIN_PERIMETER_M) {
    const gap = roundTo(NKBA_MIN_PERIMETER_M - roundedSum, 2);
    for (let i = 0; i < 3 && roundedSum < NKBA_MIN_PERIMETER_M; i++) {
      const room = roundTo(NKBA_MAX_LEG_M - rounded[i]!, 2);
      const add = Math.min(room, gap);
      rounded[i] = roundTo(rounded[i]! + add, 2);
      roundedSum = roundTo(rounded[0]! + rounded[1]! + rounded[2]!, 2);
    }
  } else if (roundedSum > NKBA_MAX_PERIMETER_M) {
    const gap = roundTo(roundedSum - NKBA_MAX_PERIMETER_M, 2);
    for (let i = 0; i < 3 && roundedSum > NKBA_MAX_PERIMETER_M; i++) {
      const room = roundTo(rounded[i]! - NKBA_MIN_LEG_M, 2);
      const sub = Math.min(room, gap);
      rounded[i] = roundTo(rounded[i]! - sub, 2);
      roundedSum = roundTo(rounded[0]! + rounded[1]! + rounded[2]!, 2);
    }
  }

  return {
    sinkToCooktopM: rounded[0]!,
    cooktopToFridgeM: rounded[1]!,
    fridgeToSinkM: rounded[2]!,
    islandObstruction: false,
    islandEncroachmentCm: 0,
  };
}

// ---------------------------------------------------------------------------
// 3. Sabine Acoustic Comfort (RT60 Reverberation Time) Engine
// ---------------------------------------------------------------------------

export function computeSabineAcoustics(input: SabineAcousticsInput): SabineAcousticsResult {
  const roomWidthM = roundTo(clamp(input.roomWidthM, MIN_ROOM_DIM_M, MAX_ROOM_DIM_M), 2);
  const roomDepthM = roundTo(clamp(input.roomDepthM, MIN_ROOM_DIM_M, MAX_ROOM_DIM_M), 2);
  const ceilingHeightM = roundTo(
    clamp(input.ceilingHeightM, MIN_CEILING_HEIGHT_M, MAX_CEILING_HEIGHT_M),
    2
  );
  const windowToWallRatioPct = roundTo(clamp(input.windowToWallRatioPct, MIN_WWR_PCT, MAX_WWR_PCT), 1);

  const oakSlatsWallPct = clamp(input.oakSlatsWallPct, 0, 80);
  const boucleDraperyPct = clamp(input.boucleDraperyPct, 0, 100);
  const woolRugFloorPct = clamp(input.woolRugFloorPct, 0, 85);
  const exposedMicrocementPct = clamp(input.exposedMicrocementPct, 0, 100);

  const floorAreaM2 = roomWidthM * roomDepthM;
  const ceilingAreaM2 = floorAreaM2;
  const roomVolumeM3 = floorAreaM2 * ceilingHeightM;
  const facadeWallAreaM2 = roomWidthM * ceilingHeightM;
  const glazingAreaM2 = facadeWallAreaM2 * (windowToWallRatioPct / 100.0);
  const solidWallAreaM2 = 2.0 * (roomWidthM + roomDepthM) * ceilingHeightM - glazingAreaM2;

  // Material surface partitions
  const oakSlatsAreaM2 = solidWallAreaM2 * (oakSlatsWallPct / 100.0);
  const remainingWallAreaM2 = solidWallAreaM2 - oakSlatsAreaM2;
  const wallMicrocementAreaM2 = remainingWallAreaM2 * (exposedMicrocementPct / 100.0);
  const wallLimewashAreaM2 = remainingWallAreaM2 - wallMicrocementAreaM2;

  const draperyAreaM2 = glazingAreaM2 * (boucleDraperyPct / 100.0);
  const bareGlazingAreaM2 = glazingAreaM2 - draperyAreaM2;

  const woolRugAreaM2 = floorAreaM2 * (woolRugFloorPct / 100.0);
  const remainingFloorAreaM2 = floorAreaM2 - woolRugAreaM2;
  const floorMicrocementAreaM2 = remainingFloorAreaM2 * (exposedMicrocementPct / 100.0);
  const floorOakAreaM2 = remainingFloorAreaM2 - floorMicrocementAreaM2;

  // Absorption coefficients (500-1000 Hz architectural band)
  const alphaOakSlats = 0.68;
  const alphaDrapery = 0.55;
  const alphaWoolRug = 0.42;
  const alphaMicrocement = 0.03;
  const alphaLimewash = 0.07;
  const alphaOakFloor = 0.08;
  const alphaBareGlazing = 0.04;
  const alphaCeiling = 0.08;

  const oakSlatsSabins = oakSlatsAreaM2 * alphaOakSlats;
  const draperySabins = draperyAreaM2 * alphaDrapery;
  const woolRugSabins = woolRugAreaM2 * alphaWoolRug;
  const microcementAreaM2 = wallMicrocementAreaM2 + floorMicrocementAreaM2;
  const microcementSabins = microcementAreaM2 * alphaMicrocement;

  const shellAreaM2 = wallLimewashAreaM2 + floorOakAreaM2 + bareGlazingAreaM2 + ceilingAreaM2;
  const furnitureBaselineSabins = floorAreaM2 * 0.08;
  const shellSabins =
    wallLimewashAreaM2 * alphaLimewash +
    floorOakAreaM2 * alphaOakFloor +
    bareGlazingAreaM2 * alphaBareGlazing +
    ceilingAreaM2 * alphaCeiling +
    furnitureBaselineSabins;

  const totalAbsorptionSabins = Math.max(
    1.0,
    oakSlatsSabins + draperySabins + woolRugSabins + microcementSabins + shellSabins
  );

  // Exact Sabine RT60 = 0.161 * V / A
  const rt60Seconds = roundTo((SABINE_CONSTANT * roomVolumeM3) / totalAbsorptionSabins, 2);

  let verdict: AcousticVerdict;
  let deltaToTargetSeconds: number;
  let recommendationEn: string;
  let recommendationVi: string;

  if (rt60Seconds < RT60_TARGET_MIN_S) {
    verdict = 'Over-Damped';
    deltaToTargetSeconds = roundTo(rt60Seconds - RT60_TARGET_MIN_S, 2); // negative
    recommendationEn =
      'Acoustic absorption exceeds living-room liveliness (studio-dry feel). Expose more solid timber or lime plaster surfaces to restore warm acoustic presence.';
    recommendationVi =
      'Phòng bị hút âm quá mức (cảm giác khô như phòng thu). Nên tăng tỷ lệ bề mặt gỗ tự nhiên hoặc tường vữa khoáng để giữ độ vang ấm áp dễ chịu.';
  } else if (rt60Seconds <= RT60_TARGET_MAX_S) {
    verdict = 'Scandinavian Calm';
    deltaToTargetSeconds = 0;
    recommendationEn =
      'Optimal Scandinavian Calm acoustic band (0.35s–0.55s): effortless conversation clarity with tactile material warmth.';
    recommendationVi =
      'Đạt chuẩn tĩnh lặng Bắc Âu (0.35s–0.55s): giọng nói rõ nét tự nhiên, triệt tiêu tiếng vang chói mà vẫn giữ độ ấm không gian.';
  } else {
    verdict = 'Reverberant';
    deltaToTargetSeconds = roundTo(rt60Seconds - RT60_TARGET_MAX_S, 2); // positive
    recommendationEn =
      'Excessive flutter echo from hard surfaces. Add Nordic Oak acoustic felt slats, heavier bouclé drapery, or a hand-loomed wool rug to bring RT60 under 0.55s.';
    recommendationVi =
      'Không gian bị vang dội do nhiều bề mặt cứng. Hãy tăng tỷ lệ nan gỗ sồi tiêu âm, rèm vải bouclé dày hoặc thảm len dệt tay để kéo RT60 xuống dưới 0.55s.';
  }

  const makeEntry = (
    id: SabineMaterialContribution['id'],
    labelEn: string,
    labelVi: string,
    surfaceAreaM2: number,
    alphaCoeff: number,
    sabinsM2: number
  ): SabineMaterialContribution => ({
    id,
    labelEn,
    labelVi,
    surfaceAreaM2: roundTo(surfaceAreaM2, 2),
    alphaCoeff: roundTo(alphaCoeff, 2),
    sabinsM2: roundTo(sabinsM2, 2),
    sharePct: roundTo((sabinsM2 / totalAbsorptionSabins) * 100.0, 1),
  });

  const contributions: SabineMaterialContribution[] = [
    makeEntry(
      'oakSlats',
      'Nordic Oak Acoustic Slats',
      'Nan Gỗ Sồi Tiêu Âm',
      oakSlatsAreaM2,
      alphaOakSlats,
      oakSlatsSabins
    ),
    makeEntry(
      'boucleDrapery',
      'Bouclé Drapery',
      'Rèm Vải Bouclé Nặng',
      draperyAreaM2,
      alphaDrapery,
      draperySabins
    ),
    makeEntry('woolRug', 'Hand-Loomed Wool Rug', 'Thảm Len Dệt Tay', woolRugAreaM2, alphaWoolRug, woolRugSabins),
    makeEntry(
      'exposedMicrocement',
      'Exposed Microcement',
      'Bề Mặt Microcement Thô',
      microcementAreaM2,
      alphaMicrocement,
      microcementSabins
    ),
    makeEntry(
      'architecturalShell',
      'Ceiling, Limewash & Seating',
      'Trần, Vữa Khoáng & Nội Thất',
      shellAreaM2,
      shellAreaM2 > 0 ? shellSabins / shellAreaM2 : 0.08,
      shellSabins
    ),
  ];

  return {
    roomVolumeM3: roundTo(roomVolumeM3, 2),
    totalAbsorptionSabins: roundTo(totalAbsorptionSabins, 2),
    rt60Seconds,
    targetMinSeconds: RT60_TARGET_MIN_S,
    targetMaxSeconds: RT60_TARGET_MAX_S,
    inTargetBand: verdict === 'Scandinavian Calm',
    verdict,
    deltaToTargetSeconds,
    contributions,
    recommendationEn,
    recommendationVi,
  };
}

export function evaluateDaylightErgonomicsBundle(
  bundle: DaylightErgonomicsBundleInput
): DaylightErgonomicsBundleResult {
  const daylight = computeDaylightSolarAnalysis(bundle.daylight);
  const kitchen = evaluateNkbaKitchenTriangle(bundle.kitchen);
  const acoustics = computeSabineAcoustics({
    roomWidthM: daylight.roomWidthM,
    roomDepthM: daylight.roomDepthM,
    ceilingHeightM: daylight.ceilingHeightM,
    windowToWallRatioPct: daylight.windowToWallRatioPct,
    oakSlatsWallPct: bundle.acoustics.oakSlatsWallPct,
    boucleDraperyPct: bundle.acoustics.boucleDraperyPct,
    woolRugFloorPct: bundle.acoustics.woolRugFloorPct,
    exposedMicrocementPct: bundle.acoustics.exposedMicrocementPct,
  });

  return {
    daylight,
    kitchen,
    acoustics,
    overallStudioPass:
      daylight.performanceGrade !== 'Critical' && kitchen.isPass && acoustics.inTargetBand,
  };
}
