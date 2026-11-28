import { describe, expect, it } from 'vitest';
import {
  BTU_PER_WATT_HOUR,
  computeDaylightSolarAnalysis,
  computeSabineAcoustics,
  DEFAULT_ACOUSTICS_MIX,
  DEFAULT_DAYLIGHT_INPUT,
  DEFAULT_NKBA_INPUT,
  evaluateDaylightErgonomicsBundle,
  evaluateNkbaKitchenTriangle,
  FACADE_ORIENTATIONS,
  GLAZING_SPECS,
  LATITUDE_SPECS,
  MAX_CEILING_HEIGHT_M,
  MAX_ROOM_DIM_M,
  MAX_WWR_PCT,
  MIN_CEILING_HEIGHT_M,
  MIN_ROOM_DIM_M,
  MIN_WWR_PCT,
  NKBA_KITCHEN_PRESETS,
  NKBA_MAX_ENCROACHMENT_CM,
  NKBA_MAX_LEG_M,
  NKBA_MAX_PERIMETER_M,
  NKBA_MIN_LEG_M,
  NKBA_MIN_PERIMETER_M,
  optimizeNkbaKitchenTriangle,
  RT60_TARGET_MAX_S,
  RT60_TARGET_MIN_S,
  SABINE_CONSTANT,
  type DaylightSolarInput,
  type NkbaKitchenInput,
} from '../daylightErgonomicsEngine';

describe('Daylight & Solar-Gain Compass Engine', () => {
  it('exposes all 8 compass orientations, 3 glazing tiers, and 2 latitude presets', () => {
    expect(FACADE_ORIENTATIONS).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
    expect(Object.keys(GLAZING_SPECS)).toEqual([
      'single-clear',
      'double-low-e',
      'triple-nordic-argon',
    ]);
    expect(LATITUDE_SPECS.saigon.latitudeDeg).toBe(10.8);
    expect(LATITUDE_SPECS.copenhagen.latitudeDeg).toBe(55.7);
  });

  it('clamps out-of-range room width, depth, ceiling height, and WWR safely', () => {
    const low = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      roomWidthM: 0.5,
      roomDepthM: 1.0,
      ceilingHeightM: 1.2,
      windowToWallRatioPct: 2,
    });
    expect(low.roomWidthM).toBe(MIN_ROOM_DIM_M);
    expect(low.roomDepthM).toBe(MIN_ROOM_DIM_M);
    expect(low.ceilingHeightM).toBe(MIN_CEILING_HEIGHT_M);
    expect(low.windowToWallRatioPct).toBe(MIN_WWR_PCT);

    const high = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      roomWidthM: 40,
      roomDepthM: 25,
      ceilingHeightM: 12,
      windowToWallRatioPct: 95,
    });
    expect(high.roomWidthM).toBe(MAX_ROOM_DIM_M);
    expect(high.roomDepthM).toBe(MAX_ROOM_DIM_M);
    expect(high.ceilingHeightM).toBe(MAX_CEILING_HEIGHT_M);
    expect(high.windowToWallRatioPct).toBe(MAX_WWR_PCT);
  });

  it('increases Daylight Factor strictly with Window-to-Wall Ratio (WWR)', () => {
    const wwr20 = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      windowToWallRatioPct: 20,
    });
    const wwr45 = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      windowToWallRatioPct: 45,
    });
    const wwr70 = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      windowToWallRatioPct: 70,
    });
    expect(wwr45.daylightFactorPct).toBeGreaterThan(wwr20.daylightFactorPct);
    expect(wwr70.daylightFactorPct).toBeGreaterThan(wwr45.daylightFactorPct);
    expect(wwr70.glazingAreaM2).toBeGreaterThan(wwr20.glazingAreaM2);
  });

  it('attenuates Daylight Factor in deeper rooms relative to ceiling height', () => {
    const shallow = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      roomDepthM: 4.5,
    });
    const deep = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      roomDepthM: 11.0,
    });
    expect(shallow.daylightFactorPct).toBeGreaterThan(deep.daylightFactorPct);
  });

  it('reduces Solar Heat Gain and DF proportionally from Single Clear -> Double Low-E -> Triple Argon', () => {
    const base: DaylightSolarInput = {
      ...DEFAULT_DAYLIGHT_INPUT,
      orientation: 'W',
      season: 'summer-solstice',
      windowToWallRatioPct: 60,
      latitudePreset: 'saigon',
    };
    const single = computeDaylightSolarAnalysis({ ...base, glazingType: 'single-clear' });
    const doubleLowE = computeDaylightSolarAnalysis({ ...base, glazingType: 'double-low-e' });
    const triple = computeDaylightSolarAnalysis({ ...base, glazingType: 'triple-nordic-argon' });

    expect(single.solarHeatGainWm2).toBeGreaterThan(doubleLowE.solarHeatGainWm2);
    expect(doubleLowE.solarHeatGainWm2).toBeGreaterThan(triple.solarHeatGainWm2);
    expect(single.daylightFactorPct).toBeGreaterThan(doubleLowE.daylightFactorPct);
    expect(doubleLowE.daylightFactorPct).toBeGreaterThan(triple.daylightFactorPct);
    // Triple Nordic Argon should cut heat gain by more than 55% vs Single Clear
    expect(triple.solarHeatGainWm2 / single.solarHeatGainWm2).toBeLessThan(0.45);
  });

  it('converts solarHeatGainWm2 to solarCoolingLoadBtuM2 using exact BTU_PER_WATT_HOUR factor', () => {
    const res = computeDaylightSolarAnalysis(DEFAULT_DAYLIGHT_INPUT);
    expect(res.solarCoolingLoadBtuM2).toBeCloseTo(res.solarHeatGainWm2 * BTU_PER_WATT_HOUR, 0);
  });

  it('models Saigon tropical vs Copenhagen Nordic winter solar physics accurately', () => {
    const saigonWinter = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'saigon',
      season: 'winter-solstice',
      orientation: 'S',
      windowToWallRatioPct: 45,
    });
    const copenhagenWinter = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'copenhagen',
      season: 'winter-solstice',
      orientation: 'S',
      windowToWallRatioPct: 45,
    });

    // Saigon has dramatically higher winter sun altitude and indoor illuminance than Copenhagen
    expect(saigonWinter.peakSolarAltitudeDeg).toBeGreaterThan(50);
    expect(copenhagenWinter.peakSolarAltitudeDeg).toBeLessThan(15);
    expect(saigonWinter.annualIlluminanceLux).toBeGreaterThan(copenhagenWinter.annualIlluminanceLux * 2);
    // Low Copenhagen winter sun penetrates deeper into the room than high tropical sun
    expect(copenhagenWinter.sunPenetrationDepthM).toBeGreaterThan(saigonWinter.sunPenetrationDepthM);
  });

  it('produces dramatically higher cooling load in Saigon Summer West than Copenhagen Winter North', () => {
    const saigonWest = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'saigon',
      season: 'summer-solstice',
      orientation: 'W',
      glazingType: 'single-clear',
      windowToWallRatioPct: 65,
    });
    const cphNorth = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'copenhagen',
      season: 'winter-solstice',
      orientation: 'N',
      glazingType: 'triple-nordic-argon',
      windowToWallRatioPct: 35,
    });

    expect(saigonWest.solarHeatGainWm2).toBeGreaterThan(150);
    expect(saigonWest.solarCoolingLoadBtuM2).toBeGreaterThan(500);
    expect(cphNorth.solarHeatGainWm2).toBeLessThan(10);
    expect(saigonWest.solarHeatGainWm2).toBeGreaterThan(cphNorth.solarHeatGainWm2 * 20);
  });

  it('classifies DGP glare verdicts across Imperceptible (<0.35), Perceptible (0.35-0.40), and Disturbing (>=0.40)', () => {
    const imperceptible = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'saigon',
      orientation: 'N',
      season: 'equinox',
      glazingType: 'double-low-e',
      windowToWallRatioPct: 35,
    });
    expect(imperceptible.daylightGlareProbability).toBeLessThan(0.35);
    expect(imperceptible.glareVerdict).toBe('Imperceptible');

    const perceptible = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'copenhagen',
      orientation: 'S',
      season: 'summer-solstice',
      glazingType: 'double-low-e',
      windowToWallRatioPct: 45,
    });
    expect(perceptible.daylightGlareProbability).toBeGreaterThanOrEqual(0.35);
    expect(perceptible.daylightGlareProbability).toBeLessThan(0.4);
    expect(perceptible.glareVerdict).toBe('Perceptible');

    const disturbing = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'saigon',
      orientation: 'W',
      season: 'summer-solstice',
      glazingType: 'single-clear',
      windowToWallRatioPct: 65,
    });
    expect(disturbing.daylightGlareProbability).toBeGreaterThanOrEqual(0.4);
    expect(disturbing.glareVerdict).toBe('Disturbing');
    expect(disturbing.performanceGrade).toBe('Critical');
  });

  it('outputs 4 strictly decreasing daylight lux depth contours spanning 0 to roomDepthM', () => {
    const res = computeDaylightSolarAnalysis(DEFAULT_DAYLIGHT_INPUT);
    expect(res.depthContours).toHaveLength(4);
    expect(res.depthContours[0]!.depthStartM).toBe(0);
    expect(res.depthContours[3]!.depthEndM).toBeCloseTo(res.roomDepthM, 2);

    for (let i = 0; i < 3; i++) {
      expect(res.depthContours[i]!.estimatedLux).toBeGreaterThan(
        res.depthContours[i + 1]!.estimatedLux
      );
      expect(res.depthContours[i]!.daylightFactorPct).toBeGreaterThan(
        res.depthContours[i + 1]!.daylightFactorPct
      );
    }
  });

  it('issues Optimal grade for well-balanced low-glare daylighting and Advisory for dim rooms', () => {
    const optimal = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'saigon',
      orientation: 'N',
      season: 'equinox',
      glazingType: 'double-low-e',
      windowToWallRatioPct: 35,
    });
    expect(optimal.performanceGrade).toBe('Optimal');
    expect(optimal.recommendationEn.length).toBeGreaterThan(20);
    expect(optimal.recommendationVi.length).toBeGreaterThan(20);

    const dim = computeDaylightSolarAnalysis({
      ...DEFAULT_DAYLIGHT_INPUT,
      latitudePreset: 'copenhagen',
      orientation: 'N',
      season: 'winter-solstice',
      glazingType: 'triple-nordic-argon',
      windowToWallRatioPct: 18,
    });
    expect(dim.daylightFactorPct).toBeLessThan(2.0);
    expect(dim.performanceGrade).toBe('Advisory');
  });

  it('produces finite, deterministic outputs across all 8 orientations × 3 seasons × 2 latitudes (48 states)', () => {
    const seasons = ['summer-solstice', 'equinox', 'winter-solstice'] as const;
    const latitudes = ['saigon', 'copenhagen'] as const;
    for (const latitudePreset of latitudes) {
      for (const season of seasons) {
        for (const orientation of FACADE_ORIENTATIONS) {
          const out = computeDaylightSolarAnalysis({
            ...DEFAULT_DAYLIGHT_INPUT,
            latitudePreset,
            season,
            orientation,
          });
          expect(Number.isFinite(out.daylightFactorPct)).toBe(true);
          expect(out.daylightFactorPct).toBeGreaterThan(0);
          expect(out.annualIlluminanceLux).toBeGreaterThan(0);
          expect(out.daylightGlareProbability).toBeGreaterThanOrEqual(0.16);
          expect(out.daylightGlareProbability).toBeLessThanOrEqual(0.75);
          expect(out.solarHeatGainWm2).toBeGreaterThanOrEqual(0);
          expect(out.solarCoolingLoadBtuM2).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});

describe('NKBA Kitchen Work-Triangle Ergonomics Validator & Auto-Optimizer', () => {
  it('ships exactly 4 architectural presets: 3 passing and 1 Broken Corridor Violation', () => {
    expect(NKBA_KITCHEN_PRESETS).toHaveLength(4);
    const byId = Object.fromEntries(NKBA_KITCHEN_PRESETS.map((p) => [p.id, p]));

    expect(evaluateNkbaKitchenTriangle(byId['galley-compact']!.input).verdict).toBe('ERGONOMIC PASS');
    expect(evaluateNkbaKitchenTriangle(byId['nordic-l-shape']!.input).verdict).toBe('ERGONOMIC PASS');
    expect(evaluateNkbaKitchenTriangle(byId['chef-island-optimal']!.input).verdict).toBe(
      'ERGONOMIC PASS'
    );

    const broken = evaluateNkbaKitchenTriangle(byId['broken-corridor-violation']!.input);
    expect(broken.verdict).toBe('VIOLATION');
    expect(broken.isPass).toBe(false);
    expect(broken.violationCount).toBe(5); // 3 legs + perimeter + island obstruction
  });

  it('passes exact NKBA minimum and maximum leg boundary values (1.22m and 2.74m)', () => {
    // 1.22 + 1.22 + 1.56 = 4.00m (exact minimum perimeter + two minimum legs)
    const minEdge = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: NKBA_MIN_LEG_M,
      cooktopToFridgeM: NKBA_MIN_LEG_M,
      fridgeToSinkM: 1.56,
      islandObstruction: false,
      islandEncroachmentCm: 0,
    });
    expect(minEdge.verdict).toBe('ERGONOMIC PASS');
    expect(minEdge.perimeterM).toBe(NKBA_MIN_PERIMETER_M);
    expect(minEdge.legs.every((l) => l.deltaM === 0)).toBe(true);

    // 2.74 + 2.74 + 2.42 = 7.90m (exact maximum perimeter + two maximum legs)
    const maxEdge = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: NKBA_MAX_LEG_M,
      cooktopToFridgeM: NKBA_MAX_LEG_M,
      fridgeToSinkM: 2.42,
      islandObstruction: false,
      islandEncroachmentCm: NKBA_MAX_ENCROACHMENT_CM, // exact 30cm allowed
    });
    expect(maxEdge.verdict).toBe('ERGONOMIC PASS');
    expect(maxEdge.perimeterM).toBe(NKBA_MAX_PERIMETER_M);
    expect(maxEdge.obstructionPass).toBe(true);
  });

  it('flags exact positive/negative leg deltas when a leg is < 1.22m or > 2.74m', () => {
    const audit = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: 1.0, // -0.22m short -> delta +0.22
      cooktopToFridgeM: 3.1, // +0.36m over -> delta -0.36
      fridgeToSinkM: 2.0, // pass -> delta 0
      islandObstruction: false,
    });

    expect(audit.verdict).toBe('VIOLATION');
    expect(audit.legs[0]!.status).toBe('too-short');
    expect(audit.legs[0]!.deltaM).toBe(0.22);
    expect(audit.legs[1]!.status).toBe('too-long');
    expect(audit.legs[1]!.deltaM).toBe(-0.36);
    expect(audit.legs[2]!.status).toBe('pass');
    expect(audit.legs[2]!.deltaM).toBe(0);
    expect(audit.perimeterPass).toBe(true); // 6.10m is within 4.0-7.9m
    expect(audit.violationCount).toBe(2);
  });

  it('flags perimeter violation when all individual legs pass but sum < 4.0m or > 7.9m', () => {
    // 1.25 * 3 = 3.75m (< 4.00m by +0.25m)
    const tightSum = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: 1.25,
      cooktopToFridgeM: 1.25,
      fridgeToSinkM: 1.25,
      islandObstruction: false,
    });
    expect(tightSum.legs.every((l) => l.pass)).toBe(true);
    expect(tightSum.perimeterPass).toBe(false);
    expect(tightSum.perimeterDeltaM).toBe(0.25);
    expect(tightSum.verdict).toBe('VIOLATION');

    // 2.70 * 3 = 8.10m (> 7.90m by -0.20m)
    const wideSum = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: 2.7,
      cooktopToFridgeM: 2.7,
      fridgeToSinkM: 2.7,
      islandObstruction: false,
    });
    expect(wideSum.legs.every((l) => l.pass)).toBe(true);
    expect(wideSum.perimeterPass).toBe(false);
    expect(wideSum.perimeterDeltaM).toBe(-0.2);
    expect(wideSum.verdict).toBe('VIOLATION');
  });

  it('enforces the 30cm NKBA island encroachment threshold accurately', () => {
    const pass30 = evaluateNkbaKitchenTriangle({
      ...DEFAULT_NKBA_INPUT,
      islandObstruction: false,
      islandEncroachmentCm: 30,
    });
    expect(pass30.obstructionPass).toBe(true);
    expect(pass30.verdict).toBe('ERGONOMIC PASS');

    const fail31 = evaluateNkbaKitchenTriangle({
      ...DEFAULT_NKBA_INPUT,
      islandObstruction: false,
      islandEncroachmentCm: 31,
    });
    expect(fail31.obstructionPass).toBe(false);
    expect(fail31.verdict).toBe('VIOLATION');

    const failToggle = evaluateNkbaKitchenTriangle({
      ...DEFAULT_NKBA_INPUT,
      islandObstruction: true,
    });
    expect(failToggle.obstructionPass).toBe(false);
    expect(failToggle.islandEncroachmentCm).toBeGreaterThan(30);
    expect(failToggle.verdict).toBe('VIOLATION');
  });

  it('Auto-Optimize converges 100% of arbitrary extreme kitchen inputs into ERGONOMIC PASS', () => {
    const adversarialCases: NkbaKitchenInput[] = [
      { sinkToCooktopM: 0.6, cooktopToFridgeM: 0.7, fridgeToSinkM: 0.65, islandObstruction: true },
      { sinkToCooktopM: 5.5, cooktopToFridgeM: 5.0, fridgeToSinkM: 4.8, islandObstruction: true, islandEncroachmentCm: 90 },
      { sinkToCooktopM: 0.95, cooktopToFridgeM: 3.45, fridgeToSinkM: 3.85, islandObstruction: true, islandEncroachmentCm: 48 },
      { sinkToCooktopM: 1.22, cooktopToFridgeM: 1.22, fridgeToSinkM: 1.22, islandObstruction: false },
      { sinkToCooktopM: 2.74, cooktopToFridgeM: 2.74, fridgeToSinkM: 2.74, islandObstruction: false },
      { sinkToCooktopM: 1.22, cooktopToFridgeM: 1.22, fridgeToSinkM: 2.74, islandObstruction: true }, // degenerate triangle
    ];

    for (const input of adversarialCases) {
      const optimized = optimizeNkbaKitchenTriangle(input);
      const audited = evaluateNkbaKitchenTriangle(optimized);
      expect(audited.verdict).toBe('ERGONOMIC PASS');
      expect(audited.isPass).toBe(true);
      expect(audited.violationCount).toBe(0);
      expect(audited.triangleGeometryValid).toBe(true);
      expect(audited.perimeterM).toBeGreaterThanOrEqual(NKBA_MIN_PERIMETER_M);
      expect(audited.perimeterM).toBeLessThanOrEqual(NKBA_MAX_PERIMETER_M);
      expect(audited.islandObstruction).toBe(false);
      expect(audited.islandEncroachmentCm).toBe(0);
    }
  });

  it('preserves already-optimal NKBA triangles without unnecessary distortion on Auto-Optimize', () => {
    const optimal = optimizeNkbaKitchenTriangle(DEFAULT_NKBA_INPUT);
    expect(optimal.sinkToCooktopM).toBe(DEFAULT_NKBA_INPUT.sinkToCooktopM);
    expect(optimal.cooktopToFridgeM).toBe(DEFAULT_NKBA_INPUT.cooktopToFridgeM);
    expect(optimal.fridgeToSinkM).toBe(DEFAULT_NKBA_INPUT.fridgeToSinkM);
    expect(optimal.islandObstruction).toBe(false);
  });

  it('reports accurate imperial foot equivalents for NKBA 4ft–9ft leg and 13ft–26ft perimeter rules', () => {
    const res = evaluateNkbaKitchenTriangle({
      sinkToCooktopM: 1.22,
      cooktopToFridgeM: 2.74,
      fridgeToSinkM: 2.04,
      islandObstruction: false,
    });
    expect(res.legs[0]!.lengthFt).toBe(4.0);
    expect(res.legs[1]!.lengthFt).toBe(9.0);
    expect(res.perimeterM).toBe(6.0);
    expect(res.perimeterFt).toBe(19.7);
  });
});

describe('Sabine Acoustic Comfort (RT60) Engine & Combined Studio Bundle', () => {
  it('computes exact Sabine equation RT60 = 0.161 * V / A', () => {
    const res = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 3.0,
      windowToWallRatioPct: 42,
      ...DEFAULT_ACOUSTICS_MIX,
    });

    const expectedVolume = 7.4 * 5.4 * 3.0;
    expect(res.roomVolumeM3).toBeCloseTo(expectedVolume, 2);
    const expectedRt60 = (SABINE_CONSTANT * res.roomVolumeM3) / res.totalAbsorptionSabins;
    expect(res.rt60Seconds).toBeCloseTo(expectedRt60, 2);
  });

  it('places default Scandinavian material balance inside 0.35s–0.55s Scandinavian Calm band', () => {
    const res = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 3.0,
      windowToWallRatioPct: 42,
      ...DEFAULT_ACOUSTICS_MIX,
    });

    expect(res.rt60Seconds).toBeGreaterThanOrEqual(RT60_TARGET_MIN_S);
    expect(res.rt60Seconds).toBeLessThanOrEqual(RT60_TARGET_MAX_S);
    expect(res.verdict).toBe('Scandinavian Calm');
    expect(res.inTargetBand).toBe(true);
    expect(res.deltaToTargetSeconds).toBe(0);
  });

  it('flags bare exposed microcement shell as Reverberant (> 0.55s)', () => {
    const echoic = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 3.2,
      windowToWallRatioPct: 45,
      oakSlatsWallPct: 0,
      boucleDraperyPct: 0,
      woolRugFloorPct: 0,
      exposedMicrocementPct: 100,
    });

    expect(echoic.rt60Seconds).toBeGreaterThan(1.2);
    expect(echoic.verdict).toBe('Reverberant');
    expect(echoic.inTargetBand).toBe(false);
    expect(echoic.deltaToTargetSeconds).toBeGreaterThan(0.65);
  });

  it('flags maximally damped soft room as Over-Damped (< 0.35s)', () => {
    const dry = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 2.8,
      windowToWallRatioPct: 35,
      oakSlatsWallPct: 80,
      boucleDraperyPct: 100,
      woolRugFloorPct: 85,
      exposedMicrocementPct: 0,
    });

    expect(dry.rt60Seconds).toBeLessThan(RT60_TARGET_MIN_S);
    expect(dry.verdict).toBe('Over-Damped');
    expect(dry.inTargetBand).toBe(false);
    expect(dry.deltaToTargetSeconds).toBeLessThan(0);
  });

  it('monotonically reduces RT60 as Nordic Oak Slats, Bouclé Drapery, or Wool Rug increase', () => {
    const base = {
      roomWidthM: 6.5,
      roomDepthM: 5.0,
      ceilingHeightM: 3.0,
      windowToWallRatioPct: 40,
      oakSlatsWallPct: 15,
      boucleDraperyPct: 20,
      woolRugFloorPct: 20,
      exposedMicrocementPct: 60,
    };
    const rBase = computeSabineAcoustics(base);
    const rMoreSlats = computeSabineAcoustics({ ...base, oakSlatsWallPct: 55 });
    const rMoreDrape = computeSabineAcoustics({ ...base, boucleDraperyPct: 90 });
    const rMoreRug = computeSabineAcoustics({ ...base, woolRugFloorPct: 75 });
    const rMoreMicro = computeSabineAcoustics({ ...base, exposedMicrocementPct: 100 });

    expect(rMoreSlats.rt60Seconds).toBeLessThan(rBase.rt60Seconds);
    expect(rMoreDrape.rt60Seconds).toBeLessThan(rBase.rt60Seconds);
    expect(rMoreRug.rt60Seconds).toBeLessThan(rBase.rt60Seconds);
    expect(rMoreMicro.rt60Seconds).toBeGreaterThanOrEqual(rBase.rt60Seconds);
  });

  it('itemizes all 5 acoustic absorption contributions summing to ~100% share and total Sabins', () => {
    const res = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 3.0,
      windowToWallRatioPct: 42,
      ...DEFAULT_ACOUSTICS_MIX,
    });

    expect(res.contributions).toHaveLength(5);
    const sabinSum = res.contributions.reduce((acc, c) => acc + c.sabinsM2, 0);
    const shareSum = res.contributions.reduce((acc, c) => acc + c.sharePct, 0);
    expect(sabinSum).toBeCloseTo(res.totalAbsorptionSabins, 1);
    expect(shareSum).toBeCloseTo(100, 0);
  });

  it('scales RT60 upward when ceiling height increases for the same floor plan', () => {
    const lowCeil = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 2.6,
      windowToWallRatioPct: 40,
      ...DEFAULT_ACOUSTICS_MIX,
    });
    const highCeil = computeSabineAcoustics({
      roomWidthM: 7.4,
      roomDepthM: 5.4,
      ceilingHeightM: 5.0,
      windowToWallRatioPct: 40,
      ...DEFAULT_ACOUSTICS_MIX,
    });
    expect(highCeil.roomVolumeM3).toBeGreaterThan(lowCeil.roomVolumeM3);
    expect(highCeil.rt60Seconds).toBeGreaterThan(lowCeil.rt60Seconds);
  });

  it('evaluates full Daylight + NKBA + Sabine studio bundle coherently', () => {
    const bundle = evaluateDaylightErgonomicsBundle({
      daylight: DEFAULT_DAYLIGHT_INPUT,
      kitchen: DEFAULT_NKBA_INPUT,
      acoustics: DEFAULT_ACOUSTICS_MIX,
    });

    expect(bundle.daylight.floorAreaM2).toBe(39.96);
    expect(bundle.kitchen.verdict).toBe('ERGONOMIC PASS');
    expect(bundle.acoustics.verdict).toBe('Scandinavian Calm');
    expect(bundle.overallStudioPass).toBe(true);

    const failedBundle = evaluateDaylightErgonomicsBundle({
      daylight: {
        ...DEFAULT_DAYLIGHT_INPUT,
        orientation: 'W',
        season: 'summer-solstice',
        glazingType: 'single-clear',
        windowToWallRatioPct: 68,
      },
      kitchen: NKBA_KITCHEN_PRESETS[3]!.input,
      acoustics: {
        oakSlatsWallPct: 0,
        boucleDraperyPct: 0,
        woolRugFloorPct: 0,
        exposedMicrocementPct: 100,
      },
    });
    expect(failedBundle.daylight.performanceGrade).toBe('Critical');
    expect(failedBundle.kitchen.verdict).toBe('VIOLATION');
    expect(failedBundle.acoustics.verdict).toBe('Reverberant');
    expect(failedBundle.overallStudioPass).toBe(false);
  });
});
