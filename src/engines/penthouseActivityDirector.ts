import type { PenthouseEnvelope } from './penthouse3DEngine';

export type PenthousePhaseId =
  | 'design-walk'
  | 'morning-coffee'
  | 'smart-blinds'
  | 'hygge-evening';

export type FloorCareBotMode = 'patrol' | 'cruise' | 'edge-scan' | 'docked';

export interface PenthousePhaseSpec {
  readonly id: PenthousePhaseId;
  readonly order: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly targetSolarHour: number;
  readonly durationSec: number;
  readonly curtainClosure: number; // 0 = fully open, 1 = closed
  readonly sunHaloIntensity: number;
  readonly smartRingIntensity: number;
  readonly steamIntensity: number;
  readonly hyggeAmberBoost: number;
  readonly botMode: FloorCareBotMode;
  readonly accentHex: string;
}

export const PENTHOUSE_PHASES: readonly PenthousePhaseSpec[] = [
  {
    id: 'design-walk',
    order: 0,
    labelEn: 'Design Walk',
    labelVi: 'Kiến Trúc Sư Tư Vấn',
    captionEn: 'Astrid presents spatial floorplan across the oak lounge',
    captionVi: 'KTS Astrid trình bày mặt bằng 3D tại phòng khách gỗ sồi',
    targetSolarHour: 16.5,
    durationSec: 11,
    curtainClosure: 0.14,
    sunHaloIntensity: 0.58,
    smartRingIntensity: 0.44,
    steamIntensity: 0.36,
    hyggeAmberBoost: 0.26,
    botMode: 'patrol',
    accentHex: '#d4a962',
  },
  {
    id: 'morning-coffee',
    order: 1,
    labelEn: 'Morning Coffee',
    labelVi: 'Nắng Sáng Bắc Âu',
    captionEn: 'Golden Nordic daylight bathes the sofa & steaming stoneware coffee',
    captionVi: 'Nắng sáng Bắc Âu rọi ấm bộ sofa & tách cà phê bốc khói',
    targetSolarHour: 9.25,
    durationSec: 11,
    curtainClosure: 0.05,
    sunHaloIntensity: 0.94,
    smartRingIntensity: 0.54,
    steamIntensity: 1.0,
    hyggeAmberBoost: 0.16,
    botMode: 'cruise',
    accentHex: '#f0b865',
  },
  {
    id: 'smart-blinds',
    order: 2,
    labelEn: 'Smart Blinds',
    labelVi: 'Tự Động Ánh Sáng',
    captionEn: 'Motorized Belgian linen drapes & smart light halos balance glare',
    captionVi: 'Rèm lanh tự động & vòng sáng thông minh cân bằng ánh nắng',
    targetSolarHour: 13.5,
    durationSec: 11,
    curtainClosure: 0.66,
    sunHaloIntensity: 0.38,
    smartRingIntensity: 0.9,
    steamIntensity: 0.22,
    hyggeAmberBoost: 0.14,
    botMode: 'edge-scan',
    accentHex: '#7cb594',
  },
  {
    id: 'hygge-evening',
    order: 3,
    labelEn: 'Hygge Evening',
    labelVi: 'Thư Giãn Hygge',
    captionEn: 'Cozy 2700K amber hearth & spun-brass pendants embrace the loft',
    captionVi: 'Ánh lò sưởi 2700K & đèn đồng thau sưởi ấm không gian buổi tối',
    targetSolarHour: 20.5,
    durationSec: 12,
    curtainClosure: 0.78,
    sunHaloIntensity: 0.18,
    smartRingIntensity: 0.74,
    steamIntensity: 0.68,
    hyggeAmberBoost: 1.0,
    botMode: 'docked',
    accentHex: '#f09c50',
  },
] as const;

export const DEFAULT_PENTHOUSE_PHASE_ID: PenthousePhaseId = 'design-walk';
export const MAX_DIRECTOR_DT_SEC = 0.05;

export interface PenthouseDirectorState {
  readonly activePhaseId: PenthousePhaseId;
  readonly previousPhaseId: PenthousePhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly totalElapsedSec: number;
  readonly transitionBlend: number; // 0..1 smooth transition weight into activePhaseId
}

export interface PenthouseDirectorStepResult {
  readonly state: PenthouseDirectorState;
  readonly phaseChanged: boolean;
  readonly newPhaseId: PenthousePhaseId | null;
}

export interface LivingActorAnchors {
  readonly sofaCenterX?: number;
  readonly sofaCenterZ?: number;
  readonly sofaYawRad?: number;
  readonly coffeeTableX?: number;
  readonly coffeeTableZ?: number;
  readonly coffeeTableYawRad?: number;
}

export interface ArchitectPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly walkCycle: number;
  readonly gestureWeight: number;
  readonly headYaw: number;
  readonly headPitch: number;
  readonly tabletTilt: number;
  readonly tabletGlow: number;
  readonly breathOffset: number;
}

export interface SeatedResidentPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly sipWeight: number;
  readonly leanBack: number;
  readonly headYaw: number;
  readonly headPitch: number;
  readonly steamIntensity: number;
  readonly breathOffset: number;
}

export interface TerraceResidentPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly handRaiseWeight: number;
  readonly holdCupWeight: number;
  readonly headYaw: number;
  readonly headPitch: number;
  readonly breathOffset: number;
}

export interface SmartBlindsPose {
  readonly closure: number; // 0..1
  readonly swayRad: number;
  readonly trackLedHex: string;
  readonly trackLedIntensity: number;
}

export interface FloorCareBotPose {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly ringPulse: number;
  readonly sweepRotation: number;
  readonly docked: boolean;
}

export interface SmartAmbiencePose {
  readonly sunHaloOpacity: number;
  readonly sunHaloOffsetX: number;
  readonly sunHaloOffsetZ: number;
  readonly sunHaloScale: number;
  readonly smartRingOpacity: number;
  readonly smartRingScale: number;
  readonly smartRingHex: string;
  readonly hyggeGlowBoost: number;
  readonly coffeeTableX: number;
  readonly coffeeTableZ: number;
  readonly coffeeTableYawRad: number;
  readonly coffeeTableSteam: number;
}

export interface LivingPenthousePose {
  readonly phaseId: PenthousePhaseId;
  readonly architect: ArchitectPose;
  readonly seatedResident: SeatedResidentPose;
  readonly terraceResident: TerraceResidentPose;
  readonly smartBlinds: SmartBlindsPose;
  readonly floorBot: FloorCareBotPose;
  readonly ambience: SmartAmbiencePose;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  const ct = clamp(t, 0, 1);
  return a + (b - a) * ct;
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * clamp(t, 0, 1);
}

export function getPenthousePhase(id: PenthousePhaseId): PenthousePhaseSpec {
  return PENTHOUSE_PHASES.find((p) => p.id === id) ?? PENTHOUSE_PHASES[0]!;
}

export function getPhaseIndex(id: PenthousePhaseId): number {
  const idx = PENTHOUSE_PHASES.findIndex((p) => p.id === id);
  return idx >= 0 ? idx : 0;
}

export function getNextPenthousePhaseId(id: PenthousePhaseId): PenthousePhaseId {
  const idx = getPhaseIndex(id);
  const next = PENTHOUSE_PHASES[(idx + 1) % PENTHOUSE_PHASES.length]!;
  return next.id;
}

export function createPenthouseDirectorState(
  initialPhase: PenthousePhaseId = DEFAULT_PENTHOUSE_PHASE_ID,
  autoCycle = false
): PenthouseDirectorState {
  return {
    activePhaseId: initialPhase,
    previousPhaseId: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: 0,
    transitionBlend: 1,
  };
}

export function selectPenthousePhase(
  state: PenthouseDirectorState,
  phaseId: PenthousePhaseId,
  disableAutoCycle = false
): PenthouseDirectorState {
  if (state.activePhaseId === phaseId) {
    return {
      ...state,
      autoCycle: disableAutoCycle ? false : state.autoCycle,
      phaseElapsedSec: 0,
    };
  }
  return {
    activePhaseId: phaseId,
    previousPhaseId: state.activePhaseId,
    autoCycle: disableAutoCycle ? false : state.autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: state.totalElapsedSec,
    transitionBlend: 0,
  };
}

export function togglePenthouseAutoCycle(
  state: PenthouseDirectorState
): PenthouseDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
    phaseElapsedSec: 0,
  };
}

export function stepPenthouseDirector(
  state: PenthouseDirectorState,
  rawDtSec: number
): PenthouseDirectorStepResult {
  const dt = clamp(rawDtSec, 0, MAX_DIRECTOR_DT_SEC);
  if (dt <= 0) {
    return { state, phaseChanged: false, newPhaseId: null };
  }

  const spec = getPenthousePhase(state.activePhaseId);
  const nextPhaseElapsed = state.phaseElapsedSec + dt;
  const nextTotalElapsed = state.totalElapsedSec + dt;
  const nextBlend = clamp(state.transitionBlend + dt * 2.2, 0, 1);

  if (state.autoCycle && nextPhaseElapsed >= spec.durationSec) {
    const nextId = getNextPenthousePhaseId(state.activePhaseId);
    return {
      state: {
        activePhaseId: nextId,
        previousPhaseId: state.activePhaseId,
        autoCycle: true,
        phaseElapsedSec: 0,
        totalElapsedSec: nextTotalElapsed,
        transitionBlend: 0,
      },
      phaseChanged: true,
      newPhaseId: nextId,
    };
  }

  return {
    state: {
      ...state,
      phaseElapsedSec: nextPhaseElapsed,
      totalElapsedSec: nextTotalElapsed,
      transitionBlend: nextBlend,
    },
    phaseChanged: false,
    newPhaseId: null,
  };
}

interface RawPhasePoseTarget {
  readonly archX: number;
  readonly archZ: number;
  readonly archYaw: number;
  readonly archWalkAmp: number;
  readonly archGesture: number;
  readonly archHeadYaw: number;
  readonly archHeadPitch: number;
  readonly archTabletTilt: number;
  readonly archTabletGlow: number;
  readonly seatedSip: number;
  readonly seatedLeanBack: number;
  readonly seatedHeadYaw: number;
  readonly seatedHeadPitch: number;
  readonly terraceX: number;
  readonly terraceZ: number;
  readonly terraceYaw: number;
  readonly terraceHandRaise: number;
  readonly terraceHoldCup: number;
  readonly terraceHeadYaw: number;
  readonly terraceHeadPitch: number;
}

function getPhasePoseTarget(
  phaseId: PenthousePhaseId,
  t: number,
  envelope: PenthouseEnvelope
): RawPhasePoseTarget {
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;
  const clampX = (x: number) => clamp(x, -halfW + 0.58, halfW - 0.85);
  const clampZ = (z: number) => clamp(z, -halfD + 0.72, halfD - 0.72);

  switch (phaseId) {
    case 'design-walk': {
      const walkWave = Math.sin(t * 0.58);
      const stepCos = Math.cos(t * 0.58);
      return {
        // Framed cleanly in open sunlit aisle between sofa right arm & travertine hearth (100% unoccluded!)
        archX: clampX(-0.98 + walkWave * 0.14),
        archZ: clampZ(-2.02 + stepCos * 0.12),
        archYaw: 0.34 + walkWave * 0.12,
        archWalkAmp: 0.65,
        archGesture: 0.92 + 0.08 * Math.sin(t * 1.9),
        archHeadYaw: -0.14 + Math.sin(t * 0.9) * 0.16,
        archHeadPitch: -0.03 + Math.sin(t * 1.1) * 0.03,
        archTabletTilt: 0.44,
        archTabletGlow: 1.0,
        seatedSip: 0.14 + 0.05 * Math.sin(t * 1.1),
        seatedLeanBack: 0.06,
        seatedHeadYaw: 0.32 + Math.sin(t * 0.85) * 0.08,
        seatedHeadPitch: -0.02,
        terraceX: clampX(-halfW + 0.92),
        terraceZ: clampZ(-0.18 + Math.sin(t * 0.4) * 0.06),
        terraceYaw: 0.92 + Math.sin(t * 0.45) * 0.06,
        terraceHandRaise: 0.18 + 0.06 * Math.sin(t * 1.4),
        terraceHoldCup: 0.12,
        terraceHeadYaw: -0.08 + Math.sin(t * 0.7) * 0.08,
        terraceHeadPitch: 0.0,
      };
    }

    case 'morning-coffee': {
      const sipWave = 0.5 + 0.5 * Math.sin(t * 1.25);
      return {
        archX: clampX(-0.88 + Math.sin(t * 0.35) * 0.06),
        archZ: clampZ(-2.14),
        archYaw: 0.16,
        archWalkAmp: 0.1,
        archGesture: 0.28 + 0.1 * Math.sin(t * 1.2),
        archHeadYaw: -0.26 + Math.sin(t * 0.65) * 0.1,
        archHeadPitch: -0.03,
        archTabletTilt: 0.28,
        archTabletGlow: 0.76,
        seatedSip: 0.76 + 0.24 * sipWave,
        seatedLeanBack: 0.24,
        seatedHeadYaw: 0.16 + Math.sin(t * 0.6) * 0.08,
        seatedHeadPitch: -0.06 + sipWave * 0.05,
        terraceX: clampX(-halfW + 1.05),
        terraceZ: clampZ(-0.02),
        terraceYaw: 0.78,
        terraceHandRaise: 0.12,
        terraceHoldCup: 0.9 + 0.1 * Math.sin(t * 0.95),
        terraceHeadYaw: 0.14 + Math.sin(t * 0.55) * 0.1,
        terraceHeadPitch: -0.04,
      };
    }

    case 'smart-blinds': {
      return {
        archX: clampX(-1.12),
        archZ: clampZ(-1.92),
        archYaw: -0.08,
        archWalkAmp: 0.18,
        archGesture: 0.94 + 0.06 * Math.sin(t * 1.7),
        archHeadYaw: -0.34 + Math.sin(t * 0.75) * 0.12,
        archHeadPitch: -0.06,
        archTabletTilt: 0.54,
        archTabletGlow: 1.0,
        seatedSip: 0.14,
        seatedLeanBack: 0.12,
        seatedHeadYaw: -0.46 + Math.sin(t * 0.65) * 0.08,
        seatedHeadPitch: -0.05,
        terraceX: clampX(-halfW + 0.68),
        terraceZ: clampZ(-0.24),
        terraceYaw: 0.36,
        terraceHandRaise: 0.9 + 0.1 * Math.sin(t * 1.35),
        terraceHoldCup: 0.04,
        terraceHeadYaw: -0.52 + Math.sin(t * 0.65) * 0.14,
        terraceHeadPitch: -0.09,
      };
    }

    case 'hygge-evening': {
      return {
        archX: clampX(-0.88),
        archZ: clampZ(-2.12),
        archYaw: 0.44,
        archWalkAmp: 0.06,
        archGesture: 0.2 + 0.06 * Math.sin(t * 0.85),
        archHeadYaw: -0.14 + Math.sin(t * 0.45) * 0.08,
        archHeadPitch: 0.02,
        archTabletTilt: 0.2,
        archTabletGlow: 0.48,
        seatedSip: 0.46 + 0.16 * Math.sin(t * 0.75),
        seatedLeanBack: 0.82,
        seatedHeadYaw: 0.22 + Math.sin(t * 0.45) * 0.09,
        seatedHeadPitch: -0.02,
        terraceX: clampX(-halfW + 1.32),
        terraceZ: clampZ(-0.52),
        terraceYaw: 0.88,
        terraceHandRaise: 0.1,
        terraceHoldCup: 0.68,
        terraceHeadYaw: 0.16 + Math.sin(t * 0.5) * 0.1,
        terraceHeadPitch: 0.02,
      };
    }
  }
}

function evaluateFloorCareBot(
  mode: FloorCareBotMode,
  t: number,
  envelope: PenthouseEnvelope
): FloorCareBotPose {
  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;
  const clampX = (x: number) => clamp(x, -halfW + 0.65, halfW - 0.65);
  const clampZ = (z: number) => clamp(z, -halfD + 0.65, halfD - 0.65);

  if (mode === 'docked') {
    return {
      x: clampX(1.08),
      z: clampZ(-1.42),
      yaw: -2.15,
      ringPulse: 0.35 + 0.25 * Math.sin(t * 1.4),
      sweepRotation: 0,
      docked: true,
    };
  }

  // Open unobstructed oak floor zone between hearth, armchair & oak bookshelf (100% visible in hero view!)
  const speed = mode === 'cruise' ? 0.78 : mode === 'edge-scan' ? 0.56 : 0.42;
  const rx = mode === 'cruise' ? 0.38 : mode === 'edge-scan' ? 0.32 : 0.34;
  const rz = mode === 'cruise' ? 0.3 : 0.26;
  const cx = 0.68;
  const cz = -1.16;
  const theta = t * speed;
  const x = clampX(cx + Math.cos(theta) * rx);
  const z = clampZ(cz + Math.sin(theta) * rz);
  const vx = -Math.sin(theta) * rx;
  const vz = Math.cos(theta) * rz;
  const yaw = Math.atan2(vx, vz);

  return {
    x,
    z,
    yaw,
    ringPulse: 0.65 + 0.35 * Math.sin(t * 2.6),
    sweepRotation: (t * 2.2) % (Math.PI * 2),
    docked: false,
  };
}

/**
 * Computes full deterministic Living World actor kinematics, smart motorized
 * linen curtains, floor-care bot pathing, and ambient floor halos for a frame.
 */
export function evaluateLivingPenthousePose(
  state: PenthouseDirectorState,
  envelope: PenthouseEnvelope,
  anchors: LivingActorAnchors = {}
): LivingPenthousePose {
  const t = state.totalElapsedSec;
  const blend = smoothstep(state.transitionBlend);
  const prevSpec = getPenthousePhase(state.previousPhaseId);
  const curSpec = getPenthousePhase(state.activePhaseId);

  const prevTarget = getPhasePoseTarget(state.previousPhaseId, t, envelope);
  const curTarget = getPhasePoseTarget(state.activePhaseId, t, envelope);

  const halfW = envelope.widthM / 2;
  const halfD = envelope.depthM / 2;

  const sofaX = anchors.sofaCenterX ?? -2.7;
  const sofaZ = anchors.sofaCenterZ ?? -1.875;
  const sofaYaw = anchors.sofaYawRad ?? 0;
  const localSeatX = 0.05;
  const localSeatZ = -0.16;
  const cosS = Math.cos(sofaYaw);
  const sinS = Math.sin(sofaYaw);
  const seatedX = clamp(
    sofaX + localSeatX * cosS + localSeatZ * sinS,
    -halfW + 0.65,
    halfW - 0.65
  );
  const seatedZ = clamp(
    sofaZ - localSeatX * sinS + localSeatZ * cosS,
    -halfD + 0.65,
    halfD - 0.65
  );
  const seatedYaw = sofaYaw + 0.3;

  const coffeeX = anchors.coffeeTableX ?? -2.5;
  const coffeeZ = anchors.coffeeTableZ ?? 0.075;
  const coffeeYaw = anchors.coffeeTableYawRad ?? 0;

  const archWalkAmp = lerp(prevTarget.archWalkAmp, curTarget.archWalkAmp, blend);
  const steamIntensity = lerp(prevSpec.steamIntensity, curSpec.steamIntensity, blend);
  const curtainClosure = lerp(prevSpec.curtainClosure, curSpec.curtainClosure, blend);
  const sunHaloIntensity = lerp(prevSpec.sunHaloIntensity, curSpec.sunHaloIntensity, blend);
  const smartRingIntensity = lerp(prevSpec.smartRingIntensity, curSpec.smartRingIntensity, blend);
  const hyggeGlowBoost = lerp(prevSpec.hyggeAmberBoost, curSpec.hyggeAmberBoost, blend);

  const prevBot = evaluateFloorCareBot(prevSpec.botMode, t, envelope);
  const curBot = evaluateFloorCareBot(curSpec.botMode, t, envelope);

  const sunPulse = 0.92 + 0.08 * Math.sin(t * 1.15);
  const ringPulse = 0.88 + 0.12 * Math.sin(t * 1.85);

  return {
    phaseId: state.activePhaseId,
    architect: {
      x: lerp(prevTarget.archX, curTarget.archX, blend),
      z: lerp(prevTarget.archZ, curTarget.archZ, blend),
      yaw: lerpAngle(prevTarget.archYaw, curTarget.archYaw, blend),
      walkCycle: Math.sin(t * 2.75) * archWalkAmp,
      gestureWeight: lerp(prevTarget.archGesture, curTarget.archGesture, blend),
      headYaw: lerp(prevTarget.archHeadYaw, curTarget.archHeadYaw, blend),
      headPitch: lerp(prevTarget.archHeadPitch, curTarget.archHeadPitch, blend),
      tabletTilt: lerp(prevTarget.archTabletTilt, curTarget.archTabletTilt, blend),
      tabletGlow: lerp(prevTarget.archTabletGlow, curTarget.archTabletGlow, blend),
      breathOffset: Math.sin(t * 1.9) * 0.006,
    },
    seatedResident: {
      x: seatedX,
      z: seatedZ,
      yaw: seatedYaw,
      sipWeight: lerp(prevTarget.seatedSip, curTarget.seatedSip, blend),
      leanBack: lerp(prevTarget.seatedLeanBack, curTarget.seatedLeanBack, blend),
      headYaw: lerp(prevTarget.seatedHeadYaw, curTarget.seatedHeadYaw, blend),
      headPitch: lerp(prevTarget.seatedHeadPitch, curTarget.seatedHeadPitch, blend),
      steamIntensity,
      breathOffset: Math.sin(t * 1.65 + 0.8) * 0.005,
    },
    terraceResident: {
      x: lerp(prevTarget.terraceX, curTarget.terraceX, blend),
      z: lerp(prevTarget.terraceZ, curTarget.terraceZ, blend),
      yaw: lerpAngle(prevTarget.terraceYaw, curTarget.terraceYaw, blend),
      handRaiseWeight: lerp(prevTarget.terraceHandRaise, curTarget.terraceHandRaise, blend),
      holdCupWeight: lerp(prevTarget.terraceHoldCup, curTarget.terraceHoldCup, blend),
      headYaw: lerp(prevTarget.terraceHeadYaw, curTarget.terraceHeadYaw, blend),
      headPitch: lerp(prevTarget.terraceHeadPitch, curTarget.terraceHeadPitch, blend),
      breathOffset: Math.sin(t * 1.75 + 1.9) * 0.005,
    },
    smartBlinds: {
      closure: curtainClosure,
      swayRad: Math.sin(t * 1.2) * (0.025 + (1 - curtainClosure) * 0.02),
      trackLedHex: curSpec.accentHex,
      trackLedIntensity: 0.45 + smartRingIntensity * 1.45,
    },
    floorBot: {
      x: lerp(prevBot.x, curBot.x, blend),
      z: lerp(prevBot.z, curBot.z, blend),
      yaw: lerpAngle(prevBot.yaw, curBot.yaw, blend),
      ringPulse: lerp(prevBot.ringPulse, curBot.ringPulse, blend),
      sweepRotation: curBot.sweepRotation,
      docked: curSpec.botMode === 'docked' && blend > 0.6,
    },
    ambience: {
      sunHaloOpacity: clamp(sunHaloIntensity * 0.44 * sunPulse, 0.04, 0.48),
      sunHaloOffsetX: -halfW + 2.35 + Math.sin(t * 0.35) * 0.16,
      sunHaloOffsetZ: -0.25 + Math.cos(t * 0.35) * 0.14,
      sunHaloScale: 0.88 + sunHaloIntensity * 0.32,
      smartRingOpacity: clamp(smartRingIntensity * 0.56 * ringPulse, 0.08, 0.62),
      smartRingScale: 0.96 + 0.05 * Math.sin(t * 1.85),
      smartRingHex: curSpec.accentHex,
      hyggeGlowBoost,
      coffeeTableX: coffeeX,
      coffeeTableZ: coffeeZ,
      coffeeTableYawRad: coffeeYaw,
      coffeeTableSteam: steamIntensity,
    },
  };
}
