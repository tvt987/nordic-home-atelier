import { describe, expect, it } from 'vitest';
import {
  clampKitchenIsland,
  clampWalkthroughPosition,
  computePenthouseEnvelope,
  computePenthouseNkbaAnalysis,
  computeSolarLightingState,
  computeWalkthroughLookTarget,
  DEFAULT_SOLAR_HOUR,
  formatSolarHour,
  getCameraPresetPose,
  getDefaultKitchenIsland,
  getWalkthroughWaypoints,
  kelvinToHex,
  lerpHexColor,
  MAX_SOLAR_HOUR,
  MIN_SOLAR_HOUR,
  PENTHOUSE_MATERIAL_PALETTES,
  resolve3DFurnitureDrag,
  room2DToWorld3D,
  SOLAR_MOOD_PRESETS,
  WALKTHROUGH_EYE_HEIGHT_M,
  world3DToRoom2D,
} from '../penthouse3DEngine';
import { ARCHITECTURAL_PRESETS, type PlacedFurniture } from '../roomPlanner';

describe('Penthouse 3D Engine — Solar Lighting, Kelvin & Hygge Night Automation', () => {
  it('formats fractional solar hours accurately across 06:00 to 22:00', () => {
    expect(formatSolarHour(6.0)).toBe('06:00');
    expect(formatSolarHour(6.5)).toBe('06:30');
    expect(formatSolarHour(12.5)).toBe('12:30');
    expect(formatSolarHour(17.5)).toBe('17:30');
    expect(formatSolarHour(21.0)).toBe('21:00');
  });

  it('clamps out-of-range solar hours strictly within [6.0, 22.0]', () => {
    expect(computeSolarLightingState(2.0).hour).toBe(MIN_SOLAR_HOUR);
    expect(computeSolarLightingState(25.0).hour).toBe(MAX_SOLAR_HOUR);
    expect(computeSolarLightingState(Number.NaN).hour).toBe(MIN_SOLAR_HOUR);
  });

  it('models 06:30 Dawn with low warm-rose oblique elevation, warm Kelvin & long shadows', () => {
    const dawn = computeSolarLightingState(6.5);
    expect(dawn.moodId).toBe('dawn');
    expect(dawn.elevationDeg).toBeGreaterThan(5);
    expect(dawn.elevationDeg).toBeLessThan(24);
    expect(dawn.kelvin).toBeGreaterThanOrEqual(3200);
    expect(dawn.kelvin).toBeLessThanOrEqual(3900);
    expect(dawn.sunDirection.x).toBeLessThan(-0.5); // shines through West glass facade
    expect(dawn.sunDirection.z).toBeLessThan(0); // angled from NW morning
    expect(dawn.sunbeamOpacity).toBeGreaterThan(0.08);
  });

  it('models 12:30 Zenith with crisp Nordic alabaster daylight (~5850K), high elevation & ~800 lx', () => {
    const noon = computeSolarLightingState(12.5);
    expect(noon.moodId).toBe('daylight');
    expect(noon.elevationDeg).toBeGreaterThanOrEqual(58);
    expect(noon.kelvin).toBeGreaterThanOrEqual(5600);
    expect(noon.kelvin).toBeLessThanOrEqual(6100);
    expect(noon.indoorLux).toBeGreaterThanOrEqual(750);
    expect(noon.hyggeLampIntensity).toBe(0);
    expect(noon.pendantPointIntensity).toBe(0);
  });

  it('models 17:30 Golden Hour with low amber oblique rays (3000K-3450K), peak sunbeams & dusk warm glow', () => {
    const golden = computeSolarLightingState(DEFAULT_SOLAR_HOUR);
    expect(golden.formattedTime).toBe('17:30');
    expect(golden.moodId).toBe('golden-hour');
    expect(golden.elevationDeg).toBeGreaterThan(14);
    expect(golden.elevationDeg).toBeLessThan(34);
    expect(golden.kelvin).toBeGreaterThanOrEqual(3000);
    expect(golden.kelvin).toBeLessThanOrEqual(3550);
    expect(golden.sunDirection.x).toBeLessThan(-0.5);
    expect(golden.sunDirection.z).toBeGreaterThan(0.1); // angled from SW late afternoon
    expect(golden.sunbeamOpacity).toBeGreaterThan(0.18);
    expect(golden.hyggeLampIntensity).toBeGreaterThan(0.1);
    expect(golden.hyggeLampIntensity).toBeLessThan(0.5);
  });

  it('models 21:00 Hygge Night with sub-horizon sun, deep twilight sky & full 2700K Nordic lamps', () => {
    const night = computeSolarLightingState(21.0);
    expect(night.moodId).toBe('hygge-night');
    expect(night.elevationDeg).toBeLessThan(0);
    expect(night.kelvin).toBe(2700);
    expect(night.hyggeLampIntensity).toBe(1);
    expect(night.pendantPointIntensity).toBeGreaterThan(3.0);
    expect(night.floorLampPointIntensity).toBeGreaterThan(2.5);
    expect(night.underCabinetIntensity).toBeGreaterThan(2.0);
    expect(night.sunIntensity).toBeLessThan(0.35);
    expect(night.sunbeamOpacity).toBe(0);
    expect(night.skyTopHex).toBe('#091121');
  });

  it('monotonically sweeps solar azimuth from morning through evening', () => {
    const hours = [6.5, 9.0, 12.5, 15.5, 17.5, 19.5];
    const azimuths = hours.map((h) => computeSolarLightingState(h).azimuthDeg);
    for (let i = 1; i < azimuths.length; i++) {
      expect(azimuths[i]!).toBeGreaterThan(azimuths[i - 1]!);
    }
  });

  it('always produces unit-length sunDirection vector across all hours', () => {
    for (let h = 6; h <= 22; h += 0.5) {
      const s = computeSolarLightingState(h);
      const mag = Math.hypot(s.sunDirection.x, s.sunDirection.y, s.sunDirection.z);
      expect(mag).toBeCloseTo(1.0, 2);
    }
  });

  it('converts blackbody Kelvin to warm amber at 2700K and crisp white-blue at 6200K', () => {
    const warm = kelvinToHex(2700);
    const cool = kelvinToHex(6200);
    expect(warm).toMatch(/^#[0-9a-f]{6}$/);
    expect(cool).toMatch(/^#[0-9a-f]{6}$/);
    // Red channel dominant in warm 2700K vs balanced blue in 6200K
    const warmB = parseInt(warm.slice(5, 7), 16);
    const coolB = parseInt(cool.slice(5, 7), 16);
    expect(coolB).toBeGreaterThan(warmB + 80);
  });

  it('interpolates hex colors cleanly at 0, 0.5, and 1', () => {
    expect(lerpHexColor('#000000', '#ffffff', 0)).toBe('#000000');
    expect(lerpHexColor('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(lerpHexColor('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('exposes all 4 curated solar mood presets and 3 architectural wood palettes', () => {
    expect(SOLAR_MOOD_PRESETS).toHaveLength(4);
    expect(SOLAR_MOOD_PRESETS.map((m) => m.id)).toEqual([
      'dawn',
      'daylight',
      'golden-hour',
      'hygge-night',
    ]);
    expect(Object.keys(PENTHOUSE_MATERIAL_PALETTES)).toEqual([
      'danish-white-oak',
      'japanese-ash',
      'smoked-walnut',
    ]);
  });
});

describe('Penthouse 3D Engine — Open-Plan Envelope, Coordinate Sync & NKBA Work Triangle', () => {
  it('yields exact 9.6m x 6.8m Scandinavian penthouse envelope for flagship 7.4m x 5.4m preset', () => {
    const flagship = ARCHITECTURAL_PRESETS[0]!;
    const env = computePenthouseEnvelope(flagship.dimensions);
    expect(env.widthM).toBe(9.6);
    expect(env.depthM).toBe(6.8);
    expect(env.ceilingHeightM).toBe(3.15);
    expect(env.livingWidthM).toBe(7.4);
    expect(env.livingDepthM).toBe(5.4);
  });

  it('expands penthouse envelope cleanly when user grows room dimensions beyond 7.4m x 5.4m', () => {
    const env = computePenthouseEnvelope({ widthM: 8.8, depthM: 7.0 });
    expect(env.widthM).toBeCloseTo(11.0, 2);
    expect(env.depthM).toBeCloseTo(8.4, 2);
  });

  it('round-trips room2DToWorld3D and world3DToRoom2D with sub-millimeter precision', () => {
    const env = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });
    const world = room2DToWorld3D(2.35, 3.85, env);
    expect(world).toEqual({ x: -2.45, z: 0.45 });
    const back = world3DToRoom2D(world.x, world.z, env);
    expect(back).toEqual({ xM: 2.35, yM: 3.85 });
  });

  it('places default Limestone Kitchen Island in valid NKBA Ergonomic Pass configuration', () => {
    const flagship = ARCHITECTURAL_PRESETS[0]!;
    const env = computePenthouseEnvelope(flagship.dimensions);
    const island = getDefaultKitchenIsland(env);
    const analysis = computePenthouseNkbaAnalysis(island, env, flagship.items);

    expect(analysis.nkba.isPass).toBe(true);
    expect(analysis.nkba.verdict).toBe('ERGONOMIC PASS');
    expect(analysis.nkba.perimeterM).toBeGreaterThanOrEqual(4.0);
    expect(analysis.nkba.perimeterM).toBeLessThanOrEqual(7.9);
    expect(analysis.encroachingItemIds).toHaveLength(0);
    for (const leg of analysis.nkba.legs) {
      expect(leg.pass).toBe(true);
      expect(leg.lengthM).toBeGreaterThanOrEqual(1.22);
      expect(leg.lengthM).toBeLessThanOrEqual(2.74);
    }
  });

  it('clamps kitchen island safely inside kitchen pavilion bounds when dragged too far', () => {
    const env = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });
    const base = getDefaultKitchenIsland(env);
    const pushedFar = clampKitchenIsland({ ...base, xM: 20, yM: -5 }, env);
    expect(pushedFar.xM + pushedFar.widthM).toBeLessThanOrEqual(env.widthM - 0.5);
    expect(pushedFar.yM).toBeGreaterThanOrEqual(1.45);
  });

  it('flags NKBA VIOLATION when kitchen island is dragged too far South (overstretching legs > 2.74m)', () => {
    const env = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });
    const stretchedIsland = { xM: 7.9, yM: 3.35, widthM: 0.92, depthM: 2.1 };
    const analysis = computePenthouseNkbaAnalysis(stretchedIsland, env, []);
    expect(analysis.nkba.isPass).toBe(false);
    expect(analysis.nkba.verdict).toBe('VIOLATION');
    expect(analysis.nkba.legs.some((l) => l.status === 'too-long')).toBe(true);
  });

  it('detects furniture encroachment into the NKBA Kitchen Work-Triangle path', () => {
    const env = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });
    const island = getDefaultKitchenIsland(env);
    const blocker: PlacedFurniture = {
      instanceId: 'block-chair',
      catalogId: 'lounge-armchair',
      xM: 6.95, // directly in the Fridge (6.45, 0.38) -> Sink (8.28, 2.30) corridor
      yM: 0.9,
      rotation: 0,
    };
    const analysis = computePenthouseNkbaAnalysis(island, env, [blocker]);
    expect(analysis.encroachingItemIds).toContain('block-chair');
    expect(analysis.encroachmentCm).toBeGreaterThan(30);
    expect(analysis.nkba.obstructionPass).toBe(false);
    expect(analysis.nkba.verdict).toBe('VIOLATION');
  });
});

describe('Penthouse 3D Engine — Direct 3D Floor Drag Physics & Walkthrough Camera Rig', () => {
  const flagship = ARCHITECTURAL_PRESETS[0]!;
  const env = computePenthouseEnvelope(flagship.dimensions);
  const island = getDefaultKitchenIsland(env);

  it('snaps 3D dragged furniture to 5cm architectural grid and reports clean open placement', () => {
    const coffee = flagship.items.find((i) => i.instanceId === 'td-coffee-1')!;
    const targetWorld = room2DToWorld3D(2.63, 3.47, env);
    const res = resolve3DFurnitureDrag(
      coffee,
      targetWorld.x,
      targetWorld.z,
      flagship.dimensions,
      env,
      flagship.items,
      island
    );
    expect(res.isColliding).toBe(false);
    expect(res.collidesWithIsland).toBe(false);
    expect(res.wasClampedToWalls).toBe(false);
    // 5cm grid snap check
    expect(Math.round(res.clampedItem.xM * 100) % 5).toBe(0);
    expect(Math.round(res.clampedItem.yM * 100) % 5).toBe(0);
  });

  it('detects real-time red AABB collision when dragging coffee table onto L-Shaped Linen Sofa', () => {
    const coffee = flagship.items.find((i) => i.instanceId === 'td-coffee-1')!;
    const sofaWorld = room2DToWorld3D(2.0, 1.5, env);
    const res = resolve3DFurnitureDrag(
      coffee,
      sofaWorld.x,
      sofaWorld.z,
      flagship.dimensions,
      env,
      flagship.items,
      island
    );
    expect(res.isColliding).toBe(true);
    expect(res.collidingIds).toContain('td-sofa-1');
    expect(res.minGapM).toBe(0);
  });

  it('clamps furniture dragged outside room perimeter back inside structural walls', () => {
    const armchair = flagship.items.find((i) => i.instanceId === 'td-chair-1')!;
    const res = resolve3DFurnitureDrag(
      armchair,
      -20,
      -20,
      flagship.dimensions,
      env,
      flagship.items,
      island
    );
    expect(res.wasClampedToWalls).toBe(true);
    expect(res.clampedItem.xM).toBe(0);
    expect(res.clampedItem.yM).toBe(0);
  });

  it('never flags collision when dragging floor-layer Bouclé Rug under solid furniture', () => {
    const rug = flagship.items.find((i) => i.instanceId === 'td-rug-1')!;
    const sofaWorld = room2DToWorld3D(2.2, 1.6, env);
    const res = resolve3DFurnitureDrag(
      rug,
      sofaWorld.x,
      sofaWorld.z,
      flagship.dimensions,
      env,
      flagship.items,
      island
    );
    expect(res.isColliding).toBe(false);
    expect(res.collidingIds).toHaveLength(0);
  });

  it('triggers tight walkway clearance alert when solid furniture is dragged within < 60cm', () => {
    const chair = flagship.items.find((i) => i.instanceId === 'td-chair-1')!;
    // Sofa occupies x: 0.70..3.50, y: 0.65..2.40; place chair (0.85x0.85) at center (4.18, 2.05) -> 25cm gap to sofa, clear of lamp (y <= 1.20)
    const nearSofaWorld = room2DToWorld3D(4.18, 2.05, env);
    const res = resolve3DFurnitureDrag(
      chair,
      nearSofaWorld.x,
      nearSofaWorld.z,
      flagship.dimensions,
      env,
      flagship.items,
      island
    );
    expect(res.isColliding).toBe(false);
    expect(res.isTightClearance).toBe(true);
    expect(res.minGapM).toBeLessThan(0.6);
  });

  it('detects collision against the Limestone Kitchen Island when room extends into island zone', () => {
    const largeRoom = { widthM: 9.0, depthM: 6.5 };
    const largeEnv = computePenthouseEnvelope(largeRoom);
    const largeIsland = getDefaultKitchenIsland(largeEnv);
    const chair: PlacedFurniture = {
      instanceId: 'c-test',
      catalogId: 'lounge-armchair',
      xM: 1.0,
      yM: 1.0,
      rotation: 0,
    };
    const islandCenter = room2DToWorld3D(
      largeIsland.xM + largeIsland.widthM / 2,
      largeIsland.yM + largeIsland.depthM / 2,
      largeEnv
    );
    // Only test collision if island falls inside room's clampable bounds
    const chairInRoom: PlacedFurniture = { ...chair };
    const res = resolve3DFurnitureDrag(
      chairInRoom,
      islandCenter.x,
      islandCenter.z,
      largeRoom,
      largeEnv,
      [chairInRoom],
      { ...largeIsland, xM: 7.5, yM: 2.0 }
    );
    expect(res.collidesWithIsland).toBe(true);
    expect(res.isColliding).toBe(true);
  });

  it('returns distinct camera poses for Isometric Dollhouse, Walkthrough POV (1.62m eye), and Kitchen Triangle', () => {
    const iso = getCameraPresetPose('isometric', env);
    const pov = getCameraPresetPose('walkthrough', env);
    const kit = getCameraPresetPose('kitchen', env);

    expect(iso.position[1]).toBeGreaterThan(6.0);
    expect(pov.position[1]).toBeCloseTo(WALKTHROUGH_EYE_HEIGHT_M, 2);
    expect(pov.fov).toBeGreaterThan(iso.fov);
    expect(kit.target[0]).toBeGreaterThan(iso.target[0]); // focused on East Kitchen Pavilion
  });

  it('provides 4 interior walkthrough waypoints strictly inside penthouse walls at 1.62m eye height', () => {
    const waypoints = getWalkthroughWaypoints(env);
    expect(waypoints).toHaveLength(4);
    for (const wp of waypoints) {
      expect(wp.pos[1]).toBeCloseTo(WALKTHROUGH_EYE_HEIGHT_M, 2);
      expect(Math.abs(wp.pos[0])).toBeLessThan(env.widthM / 2);
      expect(Math.abs(wp.pos[2])).toBeLessThan(env.depthM / 2);
    }
  });

  it('clamps walkthrough eye position cleanly inside walls with 55cm architectural margin', () => {
    const clamped = clampWalkthroughPosition({ x: 99, z: -99 }, env);
    expect(clamped.x).toBeCloseTo(env.widthM / 2 - 0.55, 2);
    expect(clamped.z).toBeCloseTo(-(env.depthM / 2 - 0.55), 2);
  });

  it('computes accurate 3D walkthrough look targets and clamps extreme pitch angles', () => {
    const eye = { x: 0, y: WALKTHROUGH_EYE_HEIGHT_M, z: 0 };
    const north = computeWalkthroughLookTarget(eye, 0, 0);
    expect(north.x).toBeCloseTo(0, 2);
    expect(north.y).toBeCloseTo(WALKTHROUGH_EYE_HEIGHT_M, 2);
    expect(north.z).toBeCloseTo(-4.0, 2);

    const east = computeWalkthroughLookTarget(eye, 90, 0);
    expect(east.x).toBeCloseTo(4.0, 2);
    expect(east.z).toBeCloseTo(0, 2);

    const clampedUp = computeWalkthroughLookTarget(eye, 0, 85);
    const maxUp = computeWalkthroughLookTarget(eye, 0, 28);
    expect(clampedUp.y).toBeCloseTo(maxUp.y, 2);
  });
});
