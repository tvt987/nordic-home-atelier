import { describe, expect, it } from 'vitest';
import { computePenthouseEnvelope } from '../penthouse3DEngine';
import {
  createPenthouseDirectorState,
  DEFAULT_PENTHOUSE_PHASE_ID,
  evaluateLivingPenthousePose,
  getNextPenthousePhaseId,
  getPenthousePhase,
  getPhaseIndex,
  MAX_DIRECTOR_DT_SEC,
  PENTHOUSE_PHASES,
  selectPenthousePhase,
  stepPenthouseDirector,
  togglePenthouseAutoCycle,
  type PenthousePhaseId,
} from '../penthouseActivityDirector';

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Penthouse Activity Director — Wave 18 Living World Choreography Engine', () => {
  const defaultEnvelope = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });

  it('defines 4 bilingual EN/VI penthouse living phases with zero UI emojis', () => {
    expect(PENTHOUSE_PHASES).toHaveLength(4);
    expect(PENTHOUSE_PHASES.map((p) => p.id)).toEqual([
      'design-walk',
      'morning-coffee',
      'smart-blinds',
      'hygge-evening',
    ]);
    for (const phase of PENTHOUSE_PHASES) {
      expect(phase.labelEn.length).toBeGreaterThan(3);
      expect(phase.labelVi.length).toBeGreaterThan(3);
      expect(phase.captionEn.length).toBeGreaterThan(10);
      expect(phase.captionVi.length).toBeGreaterThan(10);
      expect(EMOJI_PATTERN.test(phase.labelEn)).toBe(false);
      expect(EMOJI_PATTERN.test(phase.labelVi)).toBe(false);
      expect(EMOJI_PATTERN.test(phase.captionEn)).toBe(false);
      expect(EMOJI_PATTERN.test(phase.captionVi)).toBe(false);
      expect(phase.targetSolarHour).toBeGreaterThanOrEqual(6);
      expect(phase.targetSolarHour).toBeLessThanOrEqual(22);
    }
  });

  it('cycles deterministically through all 4 phases and wraps cleanly back to design-walk', () => {
    expect(getPhaseIndex('design-walk')).toBe(0);
    expect(getNextPenthousePhaseId('design-walk')).toBe('morning-coffee');
    expect(getNextPenthousePhaseId('morning-coffee')).toBe('smart-blinds');
    expect(getNextPenthousePhaseId('smart-blinds')).toBe('hygge-evening');
    expect(getNextPenthousePhaseId('hygge-evening')).toBe('design-walk');
  });

  it('initializes in Design Walk with smooth full blend and toggles auto-cycle cleanly', () => {
    const initial = createPenthouseDirectorState();
    expect(initial.activePhaseId).toBe(DEFAULT_PENTHOUSE_PHASE_ID);
    expect(initial.autoCycle).toBe(false);
    expect(initial.transitionBlend).toBe(1);

    const enabled = togglePenthouseAutoCycle(initial);
    expect(enabled.autoCycle).toBe(true);
    const disabled = togglePenthouseAutoCycle(enabled);
    expect(disabled.autoCycle).toBe(false);
  });

  it('transitions smoothly between manually selected phases and resets transitionBlend to 0', () => {
    const base = createPenthouseDirectorState('design-walk', true);
    const switched = selectPenthousePhase(base, 'morning-coffee', true);
    expect(switched.activePhaseId).toBe('morning-coffee');
    expect(switched.previousPhaseId).toBe('design-walk');
    expect(switched.transitionBlend).toBe(0);
    expect(switched.autoCycle).toBe(false);

    // Stepping smoothly ramps transitionBlend toward 1
    let cur = switched;
    for (let i = 0; i < 12; i++) {
      cur = stepPenthouseDirector(cur, 0.05).state;
    }
    expect(cur.transitionBlend).toBe(1);
    expect(cur.totalElapsedSec).toBeCloseTo(0.6, 5);
  });

  it('strictly clamps frame dt to [0, 0.05s] against tab-switch spikes or NaN inputs', () => {
    const s0 = createPenthouseDirectorState('design-walk', false);
    const spike = stepPenthouseDirector(s0, 12.5);
    expect(spike.state.totalElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);
    expect(spike.phaseChanged).toBe(false);

    const neg = stepPenthouseDirector(spike.state, -2.0);
    expect(neg.state.totalElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);

    const nan = stepPenthouseDirector(spike.state, Number.NaN);
    expect(nan.state.totalElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);
  });

  it('auto-advances phases cleanly when autoCycle is enabled and stays pinned when disabled', () => {
    // Auto-cycle OFF: remains in design-walk even past phase duration
    let manual = createPenthouseDirectorState('design-walk', false);
    const walkDuration = getPenthousePhase('design-walk').durationSec;
    const stepsNeeded = Math.ceil((walkDuration + 1.0) / MAX_DIRECTOR_DT_SEC);
    for (let i = 0; i < stepsNeeded; i++) {
      const res = stepPenthouseDirector(manual, MAX_DIRECTOR_DT_SEC);
      expect(res.phaseChanged).toBe(false);
      manual = res.state;
    }
    expect(manual.activePhaseId).toBe('design-walk');

    // Auto-cycle ON: advances cleanly to morning-coffee once durationSec elapses
    let auto = createPenthouseDirectorState('design-walk', true);
    let triggeredPhase: PenthousePhaseId | null = null;
    for (let i = 0; i < stepsNeeded; i++) {
      const res = stepPenthouseDirector(auto, MAX_DIRECTOR_DT_SEC);
      auto = res.state;
      if (res.phaseChanged) {
        triggeredPhase = res.newPhaseId;
        break;
      }
    }
    expect(triggeredPhase).toBe('morning-coffee');
    expect(auto.activePhaseId).toBe('morning-coffee');
    expect(auto.previousPhaseId).toBe('design-walk');
    expect(auto.transitionBlend).toBe(0);
  });

  it('produces distinct domain-authentic choreography poses across all 4 phases', () => {
    const evalPhase = (id: PenthousePhaseId, t = 2.4) => {
      const st = {
        ...createPenthouseDirectorState(id, false),
        totalElapsedSec: t,
        phaseElapsedSec: t,
      };
      return evaluateLivingPenthousePose(st, defaultEnvelope);
    };

    const walk = evalPhase('design-walk');
    const coffee = evalPhase('morning-coffee');
    const blinds = evalPhase('smart-blinds');
    const hygge = evalPhase('hygge-evening');

    // Design Walk: Architect Astrid actively gestures with bright spatial floorplan tablet
    expect(walk.architect.gestureWeight).toBeGreaterThan(0.75);
    expect(walk.architect.tabletGlow).toBeCloseTo(1.0, 2);

    // Morning Coffee: Peak coffee steam wisps, open curtains, vivid sun halo, seated mug sip
    expect(coffee.seatedResident.steamIntensity).toBeCloseTo(1.0, 2);
    expect(coffee.ambience.coffeeTableSteam).toBeCloseTo(1.0, 2);
    expect(coffee.seatedResident.sipWeight).toBeGreaterThan(0.5);
    expect(coffee.smartBlinds.closure).toBeLessThan(0.1);
    expect(coffee.ambience.sunHaloOpacity).toBeGreaterThan(walk.ambience.sunHaloOpacity);

    // Smart Blinds: Motorized linen drapes draw inward & terrace resident raises hand
    expect(blinds.smartBlinds.closure).toBeGreaterThan(0.6);
    expect(blinds.terraceResident.handRaiseWeight).toBeGreaterThan(0.7);
    expect(blinds.ambience.smartRingOpacity).toBeGreaterThan(walk.ambience.smartRingOpacity);

    // Hygge Evening: Cozy amber boost peaks, seated resident reclines, floor bot docks
    expect(hygge.ambience.hyggeGlowBoost).toBeCloseTo(1.0, 2);
    expect(hygge.seatedResident.leanBack).toBeGreaterThan(0.75);
    expect(hygge.floorBot.docked).toBe(true);
    expect(coffee.floorBot.docked).toBe(false);
  });

  it('keeps all living actors and autonomous floor bot strictly inside penthouse walls and tracks sofa anchor', () => {
    const compactEnvelope = computePenthouseEnvelope({ widthM: 5.4, depthM: 4.4 });
    const halfW = compactEnvelope.widthM / 2;
    const halfD = compactEnvelope.depthM / 2;

    for (const spec of PENTHOUSE_PHASES) {
      const st = { ...createPenthouseDirectorState(spec.id, false), totalElapsedSec: 3.1 };
      const pose = evaluateLivingPenthousePose(st, compactEnvelope, {
        sofaCenterX: -1.8,
        sofaCenterZ: -1.2,
        sofaYawRad: 0,
        coffeeTableX: -1.6,
        coffeeTableZ: 0.3,
        coffeeTableYawRad: 0,
      });

      expect(Math.abs(pose.architect.x)).toBeLessThan(halfW);
      expect(Math.abs(pose.architect.z)).toBeLessThan(halfD);
      expect(Math.abs(pose.seatedResident.x)).toBeLessThan(halfW);
      expect(Math.abs(pose.seatedResident.z)).toBeLessThan(halfD);
      expect(Math.abs(pose.terraceResident.x)).toBeLessThan(halfW);
      expect(Math.abs(pose.terraceResident.z)).toBeLessThan(halfD);
      expect(Math.abs(pose.floorBot.x)).toBeLessThan(halfW);
      expect(Math.abs(pose.floorBot.z)).toBeLessThan(halfD);

      // Seated resident follows the sofa anchor smoothly
      expect(pose.seatedResident.x).toBeCloseTo(-1.75, 2);
      expect(pose.seatedResident.z).toBeCloseTo(-1.36, 2);
    }
  });
});
