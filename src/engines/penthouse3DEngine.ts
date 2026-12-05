import { getFurnitureById, type FurnitureId } from './catalog';
import {
  evaluateNkbaKitchenTriangle,
  type NkbaKitchenResult,
} from './daylightErgonomicsEngine';
import type { WoodFinishId } from './materials';
import {
  clampItemToRoom,
  clampRoomDimensions,
  computeAabbOverlap,
  computeEdgeClearance,
  getEffectiveSize,
  getItemBoundingBox,
  MIN_WALKWAY_CLEARANCE_M,
  snapToGrid,
  type BoundingBox,
  type PlacedFurniture,
  type RoomDimensions,
} from './roomPlanner';

// ---------------------------------------------------------------------------
// Types & Constants
// ---------------------------------------------------------------------------

export type SolarMoodId = 'dawn' | 'daylight' | 'golden-hour' | 'hygge-night';
export type CameraPresetId =
  | 'living-lounge'
  | 'kitchen-island'
  | 'dollhouse-cutaway'
  | 'window-daylight-pov'
  | 'evening-hygge'
  | 'isometric'
  | 'walkthrough'
  | 'kitchen';
export type PenthousePaletteId = WoodFinishId;

export interface SolarMoodPreset {
  id: SolarMoodId;
  hour: number;
  badgeTime: string;
  labelEn: string;
  labelVi: string;
}

export interface PenthouseMaterialPalette {
  id: PenthousePaletteId;
  labelEn: string;
  labelVi: string;
  floorBaseHex: string;
  floorAltHex: string;
  floorGrainHex: string;
  floorGrooveHex: string;
  millworkHex: string;
  slatHex: string;
  accentWoodHex: string;
  swatchHex: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SolarLightingState {
  hour: number;
  formattedTime: string;
  moodId: SolarMoodId;
  elevationDeg: number;
  azimuthDeg: number;
  sunDirection: Vec3;
  sunPosition: Vec3;
  kelvin: number;
  sunColorHex: string;
  sunIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  skyTopHex: string;
  skyHorizonHex: string;
  sceneBgHex: string;
  shadowOpacity: number;
  sunbeamOpacity: number;
  hyggeLampIntensity: number;
  pendantPointIntensity: number;
  floorLampPointIntensity: number;
  underCabinetIntensity: number;
  indoorLux: number;
  exposure: number;
}

export interface PenthouseEnvelope {
  widthM: number;
  depthM: number;
  ceilingHeightM: number;
  livingWidthM: number;
  livingDepthM: number;
}

export interface KitchenIslandState {
  xM: number;
  yM: number;
  widthM: number;
  depthM: number;
}

export interface PenthouseNkbaAnalysis {
  sinkPos: { xM: number; yM: number };
  cooktopPos: { xM: number; yM: number };
  fridgePos: { xM: number; yM: number };
  nkba: NkbaKitchenResult;
  encroachingItemIds: string[];
  encroachmentCm: number;
}

export interface Drag3DResolution {
  clampedItem: PlacedFurniture;
  worldCenter: { x: number; z: number };
  isColliding: boolean;
  collidingIds: string[];
  collidesWithIsland: boolean;
  isTightClearance: boolean;
  minGapM: number;
  wasClampedToWalls: boolean;
}

export interface WalkthroughWaypoint {
  id: 'lounge-hero' | 'window-bay' | 'kitchen-chef' | 'dining-alcove';
  labelEn: string;
  labelVi: string;
  pos: [number, number, number];
  yawDeg: number;
  pitchDeg: number;
}

export interface CameraRigPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const MIN_SOLAR_HOUR = 6.0;
export const MAX_SOLAR_HOUR = 22.0;
export const DEFAULT_SOLAR_HOUR = 17.5; // 17:30 Golden Hour Hero View
export const PENTHOUSE_MIN_WIDTH_M = 9.6;
export const PENTHOUSE_MIN_DEPTH_M = 6.8;
export const PENTHOUSE_CEILING_M = 3.15;
export const WALKTHROUGH_EYE_HEIGHT_M = 1.62;

export const SOLAR_MOOD_PRESETS: readonly SolarMoodPreset[] = [
  {
    id: 'dawn',
    hour: 7.0,
    badgeTime: '07:00',
    labelEn: 'Dawn',
    labelVi: 'Bình Minh',
  },
  {
    id: 'daylight',
    hour: 12.5,
    badgeTime: '12:30',
    labelEn: 'Daylight',
    labelVi: 'Ban Trưa',
  },
  {
    id: 'golden-hour',
    hour: 17.5,
    badgeTime: '17:30',
    labelEn: 'Golden',
    labelVi: 'Hoàng Hôn',
  },
  {
    id: 'hygge-night',
    hour: 21.0,
    badgeTime: '21:00',
    labelEn: 'Hygge Night',
    labelVi: 'Đêm Hygge',
  },
] as const;

export const PENTHOUSE_MATERIAL_PALETTES: Record<PenthousePaletteId, PenthouseMaterialPalette> = {
  'danish-white-oak': {
    id: 'danish-white-oak',
    labelEn: 'Copenhagen Oak',
    labelVi: 'Gỗ Sồi Copenhagen',
    floorBaseHex: '#d7c09e',
    floorAltHex: '#ceb590',
    floorGrainHex: '#b39770',
    floorGrooveHex: '#a78c68',
    millworkHex: '#d0b691',
    slatHex: '#c2a47b',
    accentWoodHex: '#b4946c',
    swatchHex: '#c9b18f',
  },
  'japanese-ash': {
    id: 'japanese-ash',
    labelEn: 'Japandi Ash',
    labelVi: 'Tần Bì Japandi',
    floorBaseHex: '#e6dac3',
    floorAltHex: '#ddd0b6',
    floorGrainHex: '#c2af8b',
    floorGrooveHex: '#b4a07e',
    millworkHex: '#dfd3bc',
    slatHex: '#d2c2a4',
    accentWoodHex: '#c4b08e',
    swatchHex: '#dfd1b6',
  },
  'smoked-walnut': {
    id: 'smoked-walnut',
    labelEn: 'Smoked Walnut',
    labelVi: 'Óc Chó Hun Khói',
    floorBaseHex: '#846148',
    floorAltHex: '#76553e',
    floorGrainHex: '#573c2a',
    floorGrooveHex: '#4b3222',
    millworkHex: '#6c4b36',
    slatHex: '#79563e',
    accentWoodHex: '#593d2b',
    swatchHex: '#593d2b',
  },
};

// ---------------------------------------------------------------------------
// Math & Color Helpers
// ---------------------------------------------------------------------------

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function lerp(a: number, b: number, t: number): number {
  const ct = clamp(t, 0, 1);
  return a + (b - a) * ct;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function lerpHexColor(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t));
}

/**
 * Physically inspired blackbody Kelvin (2400K–6500K) to sRGB hex conversion
 * (Tanner Helland formulation tuned for warm Nordic architectural rendering).
 */
export function kelvinToHex(kelvin: number): string {
  const temp = clamp(kelvin, 2200, 6800) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  return rgbToHex(r, g, b);
}

export function formatSolarHour(hour: number): string {
  const safe = clamp(hour, MIN_SOLAR_HOUR, MAX_SOLAR_HOUR);
  const wholeHours = Math.floor(safe);
  const mins = Math.round((safe - wholeHours) * 60);
  const finalH = mins === 60 ? wholeHours + 1 : wholeHours;
  const finalM = mins === 60 ? 0 : mins;
  return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// 1. Astronomical Solar Elevation, Azimuth, Kelvin & Hygge Lamp Engine
// ---------------------------------------------------------------------------

/**
 * Computes full deterministic 3D solar lighting, sky colors, volumetric sunbeam
 * strength, indoor lux, and automatic 2700K Hygge night lamp activation across 06:00–22:00.
 *
 * Architectural Window Facade lies along the West wall (-X). The sun arcs outside
 * the facade so directional shafts sweep diagonally across the herringbone oak floor
 * from Dawn (06:30, NW warm rose) → Zenith (12:30, crisp high alabaster) →
 * Golden Hour (17:30, dramatic low SW amber mullions) → Hygge Night (21:00, twilight sky + 2700K lamps).
 */
export function computeSolarLightingState(rawHour: number): SolarLightingState {
  const hour = round2(clamp(rawHour, MIN_SOLAR_HOUR, MAX_SOLAR_HOUR));
  const formattedTime = formatSolarHour(hour);

  // Solar elevation curve: sunrise ~05:45 (0°), peaks at 12:30 (62°), sunset ~19:00 (0°), dusk/night (-10°)
  const solarPhase = (hour - 6.0) / 13.0; // 0 at 06:00, 0.5 at 12:30, 1.0 at 19:00
  let elevationDeg: number;
  if (hour <= 19.0) {
    const arc = Math.sin(clamp(solarPhase, 0, 1) * Math.PI);
    // Lift dawn/golden hour slightly above horizon for dramatic interior shaft sweep
    elevationDeg = round2(Math.max(0, arc * 62.0 + (1 - arc) * (hour < 18.6 ? 5.5 : 0) * smoothstep(19.0, 18.2, hour)));
  } else {
    elevationDeg = round2(-10.0 * smoothstep(19.0, 20.5, hour));
  }

  // Smooth solar sweep azimuth (75° ENE-style dawn oblique → 180° solar noon → 280° SW golden hour)
  const azimuthDeg = round2(lerp(76, 282, clamp((hour - 6.0) / 14.0, 0, 1)));

  // Convert into architectural 3D sun vector shining THROUGH the West panoramic glass wall (-X → +X)
  // Morning (06:00–11:00): sweeps from front-left/NW (-Z); Noon: overhead-west; Golden Hour (15:30–18:45): SW (+Z)
  const elevRad = (Math.max(4, elevationDeg) * Math.PI) / 180;
  const horizLen = Math.cos(elevRad);
  const sweepT = clamp((hour - 6.0) / 13.0, 0, 1); // 0 morning -> 1 sunset
  const zBias = lerp(-0.52, 0.44, sweepT);
  const rawX = -Math.sqrt(Math.max(0.25, 1 - zBias * zBias));
  const dx = rawX * horizLen;
  const dy = Math.sin(elevRad);
  const dz = zBias * horizLen;
  const len = Math.hypot(dx, dy, dz) || 1;
  const sunDirection: Vec3 = {
    x: round3(dx / len),
    y: round3(dy / len),
    z: round3(dz / len),
  };

  const SUN_DIST = 14.5;
  const sunPosition: Vec3 = {
    x: round3(sunDirection.x * SUN_DIST),
    y: round3(Math.max(1.8, sunDirection.y * SUN_DIST)),
    z: round3(sunDirection.z * SUN_DIST),
  };

  // Mood classification
  let moodId: SolarMoodId;
  if (hour < 9.5) {
    moodId = 'dawn';
  } else if (hour < 15.5) {
    moodId = 'daylight';
  } else if (hour < 19.0) {
    moodId = 'golden-hour';
  } else {
    moodId = 'hygge-night';
  }

  // Color temperature Kelvin: 3400K dawn -> 5850K midday zenith -> 3050K golden hour -> 2700K hygge night
  let kelvin: number;
  if (hour <= 12.5) {
    const t = smoothstep(6.0, 12.5, hour);
    kelvin = Math.round(lerp(3350, 5850, t));
  } else if (hour <= 18.5) {
    const t = smoothstep(12.5, 18.0, hour);
    kelvin = Math.round(lerp(5850, 3050, t));
  } else {
    const t = smoothstep(18.5, 20.5, hour);
    kelvin = Math.round(lerp(3050, 2700, t));
  }

  // Daylight strength envelope (0 at night, peaks around midday & strong warm beams at golden hour)
  const daylightFactor = smoothstep(5.8, 7.2, hour) * (1 - smoothstep(17.9, 19.3, hour));
  const goldenBoost = Math.exp(-Math.pow((hour - 17.35) / 1.35, 2));
  const dawnBoost = Math.exp(-Math.pow((hour - 7.0) / 1.25, 2));

  // Automatic 2700K Hygge Lamp activation (subtle accent glow at golden hour, full cozy glow at dusk/night)
  const duskRamp = smoothstep(16.6, 19.8, hour);
  const dawnLampFade = 1 - smoothstep(6.0, 8.2, hour);
  const hyggeLampIntensity = round3(clamp(Math.max(duskRamp, dawnLampFade * 0.35), 0, 1));

  // Sun color & intensity
  const isNight = hour >= 19.2;
  const sunColorHex = isNight
    ? '#6f90c7' // subtle Copenhagen twilight moonlight rim
    : kelvinToHex(kelvin);

  const sunIntensity = round3(
    isNight
      ? 0.24
      : clamp(daylightFactor * 2.95 + goldenBoost * 0.65, 0.28, 3.35)
  );

  // Sky & Hemisphere color palette keyframes
  let skyTopHex: string;
  let skyHorizonHex: string;
  let hemiSkyHex: string;
  let hemiGroundHex: string;
  let sceneBgHex: string;

  if (hour < 10.5) {
    const t = smoothstep(6.5, 10.5, hour);
    skyTopHex = lerpHexColor('#5d6e96', '#6da3d6', t);
    skyHorizonHex = lerpHexColor('#f4bf9a', '#e8efe9', t);
    hemiSkyHex = lerpHexColor('#fce0cc', '#f3f6fa', t);
    hemiGroundHex = lerpHexColor('#9c7b5c', '#bfa689', t);
    sceneBgHex = lerpHexColor('#ede3d8', '#eceae4', t);
  } else if (hour < 15.0) {
    const t = smoothstep(10.5, 15.0, hour);
    skyTopHex = lerpHexColor('#6da3d6', '#7ba7d1', t);
    skyHorizonHex = lerpHexColor('#e8efe9', '#efe7da', t);
    hemiSkyHex = lerpHexColor('#f3f6fa', '#f8f2e8', t);
    hemiGroundHex = lerpHexColor('#bfa689', '#b89a78', t);
    sceneBgHex = lerpHexColor('#eceae4', '#eee9e0', t);
  } else if (hour < 18.8) {
    const t = smoothstep(15.0, 18.4, hour);
    skyTopHex = lerpHexColor('#7ba7d1', '#3b4c73', t);
    skyHorizonHex = lerpHexColor('#efe7da', '#f39b57', t);
    hemiSkyHex = lerpHexColor('#f8f2e8', '#ffcf9e', t);
    hemiGroundHex = lerpHexColor('#b89a78', '#8f6442', t);
    sceneBgHex = lerpHexColor('#eee9e0', '#e6dacb', t);
  } else {
    const t = smoothstep(18.6, 20.6, hour);
    skyTopHex = lerpHexColor('#3b4c73', '#091121', t);
    skyHorizonHex = lerpHexColor('#d97d4b', '#172845', t);
    hemiSkyHex = lerpHexColor('#cfa586', '#283d63', t);
    hemiGroundHex = lerpHexColor('#7c573c', '#3c291b', t);
    sceneBgHex = lerpHexColor('#34302c', '#101521', t);
  }

  const hemiIntensity = round3(lerp(0.44, 0.92, daylightFactor));
  const shadowOpacity = round3(lerp(0.16, 0.52, daylightFactor));
  const sunbeamOpacity = round3(
    clamp((goldenBoost * 0.24 + dawnBoost * 0.16) * (1 - smoothstep(18.5, 19.2, hour)), 0, 0.26)
  );

  // Indoor architectural illuminance (lux): ~820 lx at 12:30 zenith, ~460 lx golden hour, ~95 lx hygge night
  const naturalLux = Math.round(
    Math.max(0, Math.sin(clamp(solarPhase, 0, 1) * Math.PI)) * 780 +
      (goldenBoost * 115 + dawnBoost * 85) * daylightFactor
  );
  const lampLux = Math.round(hyggeLampIntensity * 95);
  const indoorLux = Math.max(45, naturalLux + lampLux);

  // Warm 2700K point light intensities for Three.js lamps (rich warm pools across lounge & kitchen at night)
  const pendantPointIntensity = round3(hyggeLampIntensity * 5.6);
  const floorLampPointIntensity = round3(hyggeLampIntensity * 6.2);
  const underCabinetIntensity = round3(hyggeLampIntensity * 3.6);

  // ACES Filmic exposure balanced per lighting mood
  const exposure = round3(
    isNight ? 1.16 : lerp(1.12, 1.18, goldenBoost)
  );

  return {
    hour,
    formattedTime,
    moodId,
    elevationDeg,
    azimuthDeg,
    sunDirection,
    sunPosition,
    kelvin,
    sunColorHex,
    sunIntensity,
    hemiSkyHex,
    hemiGroundHex,
    hemiIntensity,
    skyTopHex,
    skyHorizonHex,
    sceneBgHex,
    shadowOpacity,
    sunbeamOpacity,
    hyggeLampIntensity,
    pendantPointIntensity,
    floorLampPointIntensity,
    underCabinetIntensity,
    indoorLux,
    exposure,
  };
}

// ---------------------------------------------------------------------------
// 2. Penthouse Envelope, Bi-Directional 2D/3D Coordinates & Kitchen Island
// ---------------------------------------------------------------------------

/**
 * Computes the open-plan architectural penthouse footprint.
 * For the flagship Thao Dien Penthouse (7.4m x 5.4m living zone), yields an exact
 * 9.6m x 6.8m Scandinavian open-plan penthouse with integrated kitchen & dining pavilion.
 */
export function computePenthouseEnvelope(room: RoomDimensions): PenthouseEnvelope {
  const safe = clampRoomDimensions(room);
  const widthM = round2(Math.max(PENTHOUSE_MIN_WIDTH_M, safe.widthM + 2.2));
  const depthM = round2(Math.max(PENTHOUSE_MIN_DEPTH_M, safe.depthM + 1.4));
  return {
    widthM,
    depthM,
    ceilingHeightM: PENTHOUSE_CEILING_M,
    livingWidthM: safe.widthM,
    livingDepthM: safe.depthM,
  };
}

export function room2DToWorld3D(
  xM: number,
  yM: number,
  envelope: PenthouseEnvelope
): { x: number; z: number } {
  return {
    x: round3(xM - envelope.widthM / 2),
    z: round3(yM - envelope.depthM / 2),
  };
}

export function world3DToRoom2D(
  worldX: number,
  worldZ: number,
  envelope: PenthouseEnvelope
): { xM: number; yM: number } {
  return {
    xM: round3(worldX + envelope.widthM / 2),
    yM: round3(worldZ + envelope.depthM / 2),
  };
}

export function getDefaultKitchenIsland(envelope: PenthouseEnvelope): KitchenIslandState {
  // Cleanly positioned in East Kitchen Pavilion with >= 64cm clearance to lounge bookshelf
  const widthM = 0.92;
  const depthM = 2.1;
  const xM = round2(Math.max(envelope.livingWidthM + 0.42, envelope.widthM - 1.78));
  const yM = 1.75;
  return clampKitchenIsland({ xM, yM, widthM, depthM }, envelope);
}

export function clampKitchenIsland(
  island: KitchenIslandState,
  envelope: PenthouseEnvelope
): KitchenIslandState {
  // Keep kitchen island inside the architectural kitchen wing (clear of North cabinets z=0.68 and walls)
  const minX = round2(Math.max(5.2, envelope.widthM - 3.6));
  const maxX = round2(envelope.widthM - island.widthM - 0.55);
  const minY = 1.45;
  const maxY = round2(envelope.depthM - island.depthM - 1.25);

  return {
    ...island,
    xM: round2(clamp(snapToGrid(island.xM), minX, Math.max(minX, maxX))),
    yM: round2(clamp(snapToGrid(island.yM), minY, Math.max(minY, maxY))),
  };
}

export function getKitchenIslandBoundingBox(island: KitchenIslandState): BoundingBox {
  const x = round3(island.xM);
  const y = round3(island.yM);
  const right = round3(x + island.widthM);
  const bottom = round3(y + island.depthM);
  return {
    x,
    y,
    width: island.widthM,
    depth: island.depthM,
    right,
    bottom,
    cx: round3(x + island.widthM / 2),
    cy: round3(y + island.depthM / 2),
  };
}

// ---------------------------------------------------------------------------
// 3. Live 3D NKBA Kitchen Work-Triangle Solver
// ---------------------------------------------------------------------------

/**
 * Computes exact point-to-segment distance in 2D floor space to measure if any
 * solid furniture item encroaches into the NKBA Kitchen Work-Triangle paths.
 */
function pointToSegmentDistM(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-8) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

function boxEncroachmentCmOnSegment(
  box: BoundingBox,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  // Sample 9 points along segment to check if segment passes inside or clips solid furniture AABB
  let maxDepthM = 0;
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const sx = lerp(ax, bx, t);
    const sy = lerp(ay, by, t);
    if (sx >= box.x && sx <= box.right && sy >= box.y && sy <= box.bottom) {
      const penetration = Math.min(sx - box.x, box.right - sx, sy - box.y, box.bottom - sy);
      if (penetration > maxDepthM) maxDepthM = penetration;
    }
  }
  if (maxDepthM > 0) {
    // Convert penetration into cm (minimum 35cm if directly cutting through a solid block)
    return Math.round(Math.max(35, maxDepthM * 100 + 22));
  }
  // Also check if box center is extremely close to leg line (< 0.18m clearance)
  const distToCenter = pointToSegmentDistM(box.cx, box.cy, ax, ay, bx, by);
  const effectiveRadius = Math.min(box.width, box.depth) * 0.42;
  if (distToCenter < effectiveRadius) {
    return Math.round((effectiveRadius - distToCenter) * 100);
  }
  return 0;
}

/**
 * Evaluates live NKBA Kitchen Work-Triangle (Sink on Island ↔ Cooktop on Back Wall ↔ Fridge Tower)
 * in the 3D penthouse, updating dynamically whenever the kitchen island OR any furniture piece moves!
 */
export function computePenthouseNkbaAnalysis(
  island: KitchenIslandState,
  envelope: PenthouseEnvelope,
  placedItems: readonly PlacedFurniture[]
): PenthouseNkbaAnalysis {
  // Fixed architectural back-wall kitchen appliances on North-East millwork wall (z = 0.38m)
  const fridgePos = {
    xM: round2(envelope.widthM - 3.15), // 6.45m in 9.6m penthouse
    yM: 0.38,
  };
  const cooktopPos = {
    xM: round2(envelope.widthM - 0.95), // 8.65m in 9.6m penthouse
    yM: 0.38,
  };
  // Undermount sink sits on the North half of the movable Limestone Kitchen Island
  const sinkPos = {
    xM: round2(island.xM + island.widthM * 0.5),
    yM: round2(island.yM + 0.55),
  };

  const sinkToCooktopM = round2(Math.hypot(sinkPos.xM - cooktopPos.xM, sinkPos.yM - cooktopPos.yM));
  const cooktopToFridgeM = round2(Math.hypot(cooktopPos.xM - fridgePos.xM, cooktopPos.yM - fridgePos.yM));
  const fridgeToSinkM = round2(Math.hypot(fridgePos.xM - sinkPos.xM, fridgePos.yM - sinkPos.yM));

  // Detect any solid furniture piece encroaching into the 3 work-triangle legs
  const encroachingItemIds: string[] = [];
  let maxEncroachmentCm = 0;

  for (const item of placedItems) {
    const def = getFurnitureById(item.catalogId);
    if (def.isRug) continue;
    const box = getItemBoundingBox(item);
    const encA = boxEncroachmentCmOnSegment(box, sinkPos.xM, sinkPos.yM, cooktopPos.xM, cooktopPos.yM);
    const encB = boxEncroachmentCmOnSegment(box, cooktopPos.xM, cooktopPos.yM, fridgePos.xM, fridgePos.yM);
    const encC = boxEncroachmentCmOnSegment(box, fridgePos.xM, fridgePos.yM, sinkPos.xM, sinkPos.yM);
    const worst = Math.max(encA, encB, encC);
    if (worst > 0) {
      encroachingItemIds.push(item.instanceId);
      if (worst > maxEncroachmentCm) maxEncroachmentCm = worst;
    }
  }

  const nkba = evaluateNkbaKitchenTriangle({
    sinkToCooktopM,
    cooktopToFridgeM,
    fridgeToSinkM,
    islandObstruction: maxEncroachmentCm > 30,
    islandEncroachmentCm: maxEncroachmentCm,
  });

  return {
    sinkPos,
    cooktopPos,
    fridgePos,
    nkba,
    encroachingItemIds,
    encroachmentCm: maxEncroachmentCm,
  };
}

// ---------------------------------------------------------------------------
// 4. Direct 3D Floor Raycast Furniture Drag & AABB Collision Guard
// ---------------------------------------------------------------------------

/**
 * Resolves a live 3D floor-plane drag for any furniture item:
 *  - Converts Three.js world (X, Z) center back to 2D architectural coordinates
 *  - Snaps to 5cm millimeter grid & strictly clamps inside room walls
 *  - Checks exact AABB collisions against all other solid furniture AND kitchen island
 *  - Computes minimum ergonomic walkway clearance (< 60cm tight alert)
 */
export function resolve3DFurnitureDrag(
  item: PlacedFurniture,
  targetWorldCenterX: number,
  targetWorldCenterZ: number,
  room: RoomDimensions,
  envelope: PenthouseEnvelope,
  allItems: readonly PlacedFurniture[],
  island: KitchenIslandState
): Drag3DResolution {
  const { widthM, depthM } = getEffectiveSize(item.catalogId, item.rotation);
  const rawCenter2D = world3DToRoom2D(targetWorldCenterX, targetWorldCenterZ, envelope);
  const rawTopLeftX = snapToGrid(rawCenter2D.xM - widthM / 2);
  const rawTopLeftY = snapToGrid(rawCenter2D.yM - depthM / 2);

  const clampedItem = clampItemToRoom(
    { ...item, xM: rawTopLeftX, yM: rawTopLeftY },
    room
  );

  const wasClampedToWalls =
    Math.abs(clampedItem.xM - rawTopLeftX) > 0.002 ||
    Math.abs(clampedItem.yM - rawTopLeftY) > 0.002;

  const box = getItemBoundingBox(clampedItem);
  const worldCenter = room2DToWorld3D(box.cx, box.cy, envelope);

  const def = getFurnitureById(item.catalogId);
  if (def.isRug) {
    return {
      clampedItem,
      worldCenter,
      isColliding: false,
      collidingIds: [],
      collidesWithIsland: false,
      isTightClearance: false,
      minGapM: 9.99,
      wasClampedToWalls,
    };
  }

  const collidingIds: string[] = [];
  let minGapM = 9.99;

  for (const other of allItems) {
    if (other.instanceId === item.instanceId) continue;
    if (getFurnitureById(other.catalogId).isRug) continue;
    const otherBox = getItemBoundingBox(other);
    if (computeAabbOverlap(box, otherBox) !== null) {
      collidingIds.push(other.instanceId);
      minGapM = 0;
    } else {
      const gap = computeEdgeClearance(box, otherBox).gapM;
      if (gap < minGapM) minGapM = gap;
    }
  }

  const islandBox = getKitchenIslandBoundingBox(island);
  const collidesWithIsland = computeAabbOverlap(box, islandBox) !== null;
  if (collidesWithIsland) {
    minGapM = 0;
  } else {
    const islandGap = computeEdgeClearance(box, islandBox).gapM;
    if (islandGap < minGapM) minGapM = islandGap;
  }

  const isColliding = collidingIds.length > 0 || collidesWithIsland;
  const isTightClearance = !isColliding && minGapM < MIN_WALKWAY_CLEARANCE_M - 0.001;

  return {
    clampedItem,
    worldCenter,
    isColliding,
    collidingIds,
    collidesWithIsland,
    isTightClearance,
    minGapM: round3(minGapM),
    wasClampedToWalls,
  };
}

// ---------------------------------------------------------------------------
// 5. Camera Presets & First-Person Walkthrough POV Navigation
// ---------------------------------------------------------------------------

export function getCameraPresetPose(
  preset: CameraPresetId,
  envelope: PenthouseEnvelope
): CameraRigPose {
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;

  if (preset === 'walkthrough' || preset === 'window-daylight-pov') {
    // Eye-level (1.62m) Architectural Digest vantage inside the open lounge looking diagonally
    // across the Bouclé L-Sofa, Travertine Coffee Table, Olive Tree, Sunlit Panoramic Glass Wall & Oak Slats
    return {
      position: [round2(halfW * 0.28), WALKTHROUGH_EYE_HEIGHT_M, round2(halfD - 0.85)],
      target: [round2(-halfW * 0.42), 1.18, round2(-halfD * 0.32)],
      fov: 56,
    };
  }

  if (preset === 'living-lounge') {
    // Signature Copenhagen Architectural Loft Interior Hero Framing:
    // Immersive 3-wall + vaulted timber beam residence looking across L-sofa, honed travertine table,
    // hearth fireplace, Fiddle-Leaf Fig & Olive tree, and tall mullioned coastal fjord atelier windows!
    return {
      position: [round2(halfW * 0.62), 2.18, round2(halfD - 0.48)],
      target: [round2(-halfW * 0.28), 1.14, round2(-halfD * 0.26)],
      fov: 48,
    };
  }

  if (preset === 'evening-hygge') {
    // Warm architectural interior perspective highlighting fireplace hearth glow, brushed brass pendants,
    // oak slat cove illumination, and twilight coastal fjord horizon through the mullioned facade
    return {
      position: [round2(halfW * 0.42), 1.92, round2(halfD - 0.56)],
      target: [round2(-halfW * 0.12), 1.05, round2(-halfD * 0.42)],
      fov: 50,
    };
  }

  if (preset === 'kitchen' || preset === 'kitchen-island') {
    // Architectural framing highlighting waterfall Roman Travertine Kitchen Island, brushed brass
    // pendant domes, oak bar stools, matte oak millwork & live NKBA work-triangle lasers
    return {
      position: [round2(halfW + 1.45), 4.65, round2(halfD + 2.65)],
      target: [round2(halfW - 2.25), 0.72, round2(-halfD + 2.15)],
      fov: 44,
    };
  }

  // 'dollhouse-cutaway' & legacy 'isometric': iconic 3/4 Scandinavian architectural section cutaway
  return {
    position: [round2(halfW + 4.25), 7.85, round2(halfD + 5.95)],
    target: [0.05, 0.38, -0.15],
    fov: 38,
  };
}

export function getWalkthroughWaypoints(envelope: PenthouseEnvelope): WalkthroughWaypoint[] {
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;

  return [
    {
      id: 'lounge-hero',
      labelEn: 'Living Lounge',
      labelVi: 'Phòng Khách',
      pos: [round2(halfW * 0.24), WALKTHROUGH_EYE_HEIGHT_M, round2(halfD - 0.85)],
      yawDeg: -38,
      pitchDeg: -6,
    },
    {
      id: 'window-bay',
      labelEn: 'Sunlit Glass Bay',
      labelVi: 'Khung Kính Nắng',
      pos: [round2(-halfW + 1.05), WALKTHROUGH_EYE_HEIGHT_M, round2(halfD - 1.15)],
      yawDeg: 44,
      pitchDeg: -6,
    },
    {
      id: 'kitchen-chef',
      labelEn: 'Kitchen Island',
      labelVi: 'Đảo Bếp Đá',
      pos: [round2(halfW - 2.35), WALKTHROUGH_EYE_HEIGHT_M, round2(-halfD + 1.35)],
      yawDeg: 215,
      pitchDeg: -8,
    },
    {
      id: 'dining-alcove',
      labelEn: 'Dining Pavilion',
      labelVi: 'Khu Bàn Ăn',
      pos: [round2(halfW - 1.15), WALKTHROUGH_EYE_HEIGHT_M, round2(halfD - 0.85)],
      yawDeg: -42,
      pitchDeg: -6,
    },
  ];
}

export function clampWalkthroughPosition(
  pos: { x: number; z: number },
  envelope: PenthouseEnvelope
): { x: number; z: number } {
  const margin = 0.55;
  const halfW = envelope.widthM / 2 - margin;
  const halfD = envelope.depthM / 2 - margin;
  return {
    x: round3(clamp(pos.x, -halfW, halfW)),
    z: round3(clamp(pos.z, -halfD, halfD)),
  };
}

/**
 * Computes normalized 3D look target 4m ahead of eye position given yawDeg (0° = North/-Z, 90° = East/+X)
 * and pitchDeg (-35°..+28°).
 */
export function computeWalkthroughLookTarget(
  eyePos: Vec3,
  yawDeg: number,
  pitchDeg: number
): Vec3 {
  const safePitch = clamp(pitchDeg, -38, 28);
  const yawRad = (yawDeg * Math.PI) / 180;
  const pitchRad = (safePitch * Math.PI) / 180;
  const dist = 4.0;
  const cosP = Math.cos(pitchRad);
  return {
    x: round3(eyePos.x + Math.sin(yawRad) * cosP * dist),
    y: round3(eyePos.y + Math.sin(pitchRad) * dist),
    z: round3(eyePos.z - Math.cos(yawRad) * cosP * dist),
  };
}

export function getFurnitureHeightM(catalogId: FurnitureId): number {
  return getFurnitureById(catalogId).heightM;
}
