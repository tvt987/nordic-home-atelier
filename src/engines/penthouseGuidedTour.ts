import type { PenthouseEnvelope } from './penthouse3DEngine';

export type GuidedTourStopId =
  | 'copenhagen-skylight'
  | 'lounge-architect'
  | 'oak-joinery-desk';

export interface GuidedTourStopSpec {
  readonly id: GuidedTourStopId;
  readonly index: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly durationSec: number;
  readonly targetSolarHour: number;
  readonly fov: number;
  readonly swayAmpX: number;
  readonly swayAmpY: number;
  readonly swayAmpZ: number;
}

export const GUIDED_TOUR_STOPS: readonly GuidedTourStopSpec[] = [
  {
    id: 'copenhagen-skylight',
    index: 0,
    labelEn: 'Copenhagen Skylight',
    labelVi: 'Giếng Trời Copenhagen',
    captionEn: 'Vaulted oak collar beams, fjord mullioned glazing & golden sun shafts',
    captionVi: 'Hệ dầm gỗ sồi vòm, cửa kính vịnh Bắc Âu & tia nắng vàng',
    durationSec: 7.5,
    targetSolarHour: 16.5,
    fov: 52,
    swayAmpX: 0.24,
    swayAmpY: 0.08,
    swayAmpZ: 0.14,
  },
  {
    id: 'lounge-architect',
    index: 1,
    labelEn: 'Lounge & Architect',
    labelVi: 'Phòng Khách & KTS',
    captionEn: 'Bespoke bouclé lounge, travertine hearth & interior architect Astrid',
    captionVi: 'Phòng khách sofa bouclé, lò sưởi Travertine & KTS nội thất Astrid',
    durationSec: 7.5,
    targetSolarHour: 15.75,
    fov: 46,
    swayAmpX: 0.16,
    swayAmpY: 0.05,
    swayAmpZ: 0.1,
  },
  {
    id: 'oak-joinery-desk',
    index: 2,
    labelEn: 'Oak Joinery & Desk',
    labelVi: 'Hệ Gỗ Sồi & Bàn Đèn',
    captionEn: 'Acoustic oak joinery, kitchen millwork, travertine island & brass luminaires',
    captionVi: 'Hệ gỗ sồi tiêu âm, tủ bếp, đảo đá Travertine & đèn đồng thau',
    durationSec: 7.5,
    targetSolarHour: 18.25,
    fov: 48,
    swayAmpX: 0.18,
    swayAmpY: 0.06,
    swayAmpZ: 0.12,
  },
] as const;

export const MAX_TOUR_DT_SEC = 0.05;

export interface GuidedTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly fromStopIndex: number;
  readonly segmentElapsedSec: number;
  readonly totalElapsedSec: number;
}

export interface GuidedTourStepResult {
  readonly state: GuidedTourState;
  readonly stopChanged: boolean;
  readonly activeStopId: GuidedTourStopId;
}

export interface GuidedTourCameraPose {
  readonly stopIndex: number;
  readonly stopId: GuidedTourStopId;
  readonly position: [number, number, number];
  readonly target: [number, number, number];
  readonly fov: number;
  readonly solarHour: number;
  readonly segmentProgress: number; // 0..1
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  const c = clamp(t, 0, 1);
  return a + (b - a) * c;
}

/** Quintic C2-continuous smootherstep for silk-like architectural dolly glide. */
function smootherstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function getGuidedTourStop(index: number): GuidedTourStopSpec {
  const safeIdx =
    ((Math.floor(index) % GUIDED_TOUR_STOPS.length) + GUIDED_TOUR_STOPS.length) %
    GUIDED_TOUR_STOPS.length;
  return GUIDED_TOUR_STOPS[safeIdx]!;
}

export function createGuidedTourState(active = false): GuidedTourState {
  return {
    active,
    stopIndex: 0,
    fromStopIndex: 0,
    segmentElapsedSec: 0,
    totalElapsedSec: 0,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  if (state.active) {
    return {
      ...state,
      active: false,
    };
  }
  return {
    active: true,
    stopIndex: 0,
    fromStopIndex: 0,
    segmentElapsedSec: 0,
    totalElapsedSec: 0,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function jumpToGuidedTourStop(
  state: GuidedTourState,
  stopIndex: number
): GuidedTourState {
  const safe = getGuidedTourStop(stopIndex).index;
  return {
    active: true,
    stopIndex: safe,
    fromStopIndex: safe,
    segmentElapsedSec: 0,
    totalElapsedSec: state.totalElapsedSec,
  };
}

export function stepGuidedTour(
  state: GuidedTourState,
  rawDtSec: number
): GuidedTourStepResult {
  const currentStop = getGuidedTourStop(state.stopIndex);
  if (!state.active) {
    return { state, stopChanged: false, activeStopId: currentStop.id };
  }

  const dt = clamp(rawDtSec, 0, MAX_TOUR_DT_SEC);
  if (dt <= 0) {
    return { state, stopChanged: false, activeStopId: currentStop.id };
  }

  const nextElapsed = state.segmentElapsedSec + dt;
  const nextTotal = state.totalElapsedSec + dt;

  if (nextElapsed >= currentStop.durationSec) {
    const nextIdx = (currentStop.index + 1) % GUIDED_TOUR_STOPS.length;
    const nextStop = getGuidedTourStop(nextIdx);
    return {
      state: {
        active: true,
        stopIndex: nextIdx,
        fromStopIndex: currentStop.index,
        segmentElapsedSec: nextElapsed - currentStop.durationSec,
        totalElapsedSec: nextTotal,
      },
      stopChanged: true,
      activeStopId: nextStop.id,
    };
  }

  return {
    state: {
      active: true,
      stopIndex: currentStop.index,
      fromStopIndex: state.fromStopIndex,
      segmentElapsedSec: nextElapsed,
      totalElapsedSec: nextTotal,
    },
    stopChanged: false,
    activeStopId: currentStop.id,
  };
}

interface StopAnchorPose {
  readonly pos: [number, number, number];
  readonly target: [number, number, number];
  readonly fov: number;
  readonly solarHour: number;
}

function getStopAnchorPose(stopId: GuidedTourStopId, envelope: PenthouseEnvelope): StopAnchorPose {
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;
  const maxCamX = halfW - 0.65;
  const maxCamZ = halfD - 0.65;
  const maxCamY = envelope.ceilingHeightM - 0.55;

  const clampPos = (x: number, y: number, z: number): [number, number, number] => [
    clamp(x, -maxCamX, maxCamX),
    clamp(y, 1.25, maxCamY),
    clamp(z, -maxCamZ, maxCamZ),
  ];

  switch (stopId) {
    case 'copenhagen-skylight':
      // Sweeping open-aisle perspective across vaulted oak collar beams, PH5 brass pendant,
      // panoramic black-steel West mullioned skylight glazing, fjord pine ridge & golden sun shafts
      return {
        pos: clampPos(Math.min(1.55, halfW * 0.36), 2.08, Math.min(2.45, halfD - 0.85)),
        target: [-halfW * 0.62, 1.82, -halfD * 0.22],
        fov: 52,
        solarHour: 16.5,
      };
    case 'lounge-architect':
      // Unobstructed intimate editorial framing of bespoke bouclé sofa, interior architect Astrid
      // holding her illuminated spatial tablet, steaming stoneware coffee & travertine hearth
      return {
        pos: clampPos(Math.min(1.15, halfW * 0.26), 1.66, Math.min(1.2, halfD * 0.36)),
        target: [-1.22, 1.18, -1.68],
        fov: 46,
        solarHour: 15.75,
      };
    case 'oak-joinery-desk':
      // Open East-wing showcase clear of tall bookshelf (x in [2.0..2.38], z <= 0.5),
      // framing oak kitchen millwork, waterfall Roman travertine island, brass pendants & joinery
      return {
        pos: clampPos(Math.min(2.85, halfW - 1.1), 1.92, Math.min(2.45, halfD - 0.85)),
        target: [Math.min(2.65, halfW * 0.56), 1.18, -halfD * 0.42],
        fov: 48,
        solarHour: 18.25,
      };
  }
}

/**
 * Evaluates smooth, strictly indoor-clamped Guided Cinematic Camera Tour kinematics across:
 *   Copenhagen Skylight -> Bespoke Lounge & Sculpted Interior Architect -> Oak Joinery & Lighting Desk
 *
 * Uses Cartesian straight-line C2 smootherstep paths strictly inside open interior aisles
 * (zero spherical wall-swing clipping!) plus serene slow architectural dolly breathing during dwell.
 */
export function evaluateGuidedTourPose(
  state: GuidedTourState,
  envelope: PenthouseEnvelope
): GuidedTourCameraPose {
  const curStop = getGuidedTourStop(state.stopIndex);
  const fromStop = getGuidedTourStop(state.fromStopIndex);

  const curAnchor = getStopAnchorPose(curStop.id, envelope);
  const fromAnchor = getStopAnchorPose(fromStop.id, envelope);

  const segProgress = clamp(state.segmentElapsedSec / Math.max(0.1, curStop.durationSec), 0, 1);

  // When fromStopIndex === stopIndex (initial Stop 0 start), begin cleanly right at Stop 0 framing!
  const glideT =
    fromStop.index === curStop.index ? 1 : smootherstep(clamp(segProgress / 0.38, 0, 1));

  // Subtle architectural dolly drift during dwell
  const dwellPhase =
    fromStop.index === curStop.index ? segProgress : clamp((segProgress - 0.28) / 0.72, 0, 1);
  const driftWave = Math.sin(dwellPhase * Math.PI);
  const swayX = driftWave * curStop.swayAmpX;
  const swayY = Math.sin(dwellPhase * Math.PI * 0.85) * curStop.swayAmpY;
  const swayZ = -driftWave * curStop.swayAmpZ;

  const halfW = envelope.widthM / 2 - 0.6;
  const halfD = envelope.depthM / 2 - 0.6;
  const maxY = envelope.ceilingHeightM - 0.48;

  const px = clamp(lerp(fromAnchor.pos[0], curAnchor.pos[0], glideT) + swayX, -halfW, halfW);
  const py = clamp(lerp(fromAnchor.pos[1], curAnchor.pos[1], glideT) + swayY, 1.2, maxY);
  const pz = clamp(lerp(fromAnchor.pos[2], curAnchor.pos[2], glideT) + swayZ, -halfD, halfD);

  const tx = lerp(fromAnchor.target[0], curAnchor.target[0], glideT);
  const ty = lerp(fromAnchor.target[1], curAnchor.target[1], glideT);
  const tz = lerp(fromAnchor.target[2], curAnchor.target[2], glideT);

  const fov = lerp(fromAnchor.fov, curAnchor.fov, glideT);
  const solarHour = lerp(fromAnchor.solarHour, curAnchor.solarHour, glideT);

  return {
    stopIndex: curStop.index,
    stopId: curStop.id,
    position: [round3(px), round3(py), round3(pz)],
    target: [round3(tx), round3(ty), round3(tz)],
    fov: round3(fov),
    solarHour: round3(solarHour),
    segmentProgress: round3(segProgress),
  };
}
