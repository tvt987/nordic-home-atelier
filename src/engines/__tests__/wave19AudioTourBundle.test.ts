import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  computeNordicAmbienceParams,
  createNordicAudioFoley,
  getTimberChimeFrequencies,
} from '../nordicAudioFoley';
import { computePenthouseEnvelope } from '../penthouse3DEngine';
import {
  createGuidedTourState,
  evaluateGuidedTourPose,
  GUIDED_TOUR_STOPS,
  jumpToGuidedTourStop,
  MAX_TOUR_DT_SEC,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
} from '../penthouseGuidedTour';

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const FORBIDDEN_UI_EMOJI = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;

describe('Wave 19A Bundle & Preload Hygiene Invariants', () => {
  it('excludes Three.js, postprocessing, docs, inspector, below-fold studios & PDF/QR from modulePreload', () => {
    const viteCfg = readFileSync(resolve(REPO_ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    expect(viteCfg).toContain('three');
    expect(viteCfg).toContain('postprocessing');
    expect(viteCfg).toContain('graphics-aaa');
    expect(viteCfg).toContain('ProjectDocsDrawer');
    expect(viteCfg).toContain('below-fold-studios');
    expect(viteCfg).toContain('export-pdf-qr');
  });

  it('strictly lazy-loads EffectComposer & UnrealBloomPass via dynamic import() with zero static postprocessing imports', () => {
    const runtimeSrc = readFileSync(
      resolve(REPO_ROOT, 'src/graphics/studioStageRuntime.ts'),
      'utf8'
    );
    expect(runtimeSrc).not.toMatch(/^import\s+.*EffectComposer/m);
    expect(runtimeSrc).not.toMatch(/^import\s+.*UnrealBloomPass/m);
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
    expect(runtimeSrc).toContain('THREE.BasicShadowMap');
  });

  it('keeps App.tsx lazy-split with startTransition & useDeferredValue and zero UI emojis or backdrop-filter in stage', () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, 'src/App.tsx'), 'utf8');
    const stageSrc = readFileSync(
      resolve(REPO_ROOT, 'src/components/Penthouse3DStage.tsx'),
      'utf8'
    );
    const belowFoldSrc = readFileSync(
      resolve(REPO_ROOT, 'src/components/BelowFoldStudios.tsx'),
      'utf8'
    );

    expect(appSrc).toContain('lazy(');
    expect(appSrc).toContain('ProjectDocsDrawer');
    expect(appSrc).toContain('BelowFoldStudios');
    expect(appSrc).toContain('startTransition');
    expect(appSrc).toContain('useDeferredValue');

    expect(belowFoldSrc).toContain('lazy(');
    expect(belowFoldSrc).toContain('PrintableProposal');
    expect(belowFoldSrc).toContain('BomCheckoutSection');

    expect(stageSrc).toContain('enablePostBloomOnHighGpu: false');
    expect(stageSrc).not.toMatch(/new\s+THREE\.PointLight\s*\(/);
    expect(stageSrc).not.toMatch(/backdrop-blur|backdrop-filter/i);
    expect(FORBIDDEN_UI_EMOJI.test(stageSrc)).toBe(false);
    expect(stageSrc).toContain('data-testid="toggle-guided-tour-btn"');
    expect(stageSrc).toContain('data-testid="toggle-nordic-sound-btn"');
  });
});

describe('Wave 19C Guided Cinematic Camera Tour Kinematics', () => {
  const envelope = computePenthouseEnvelope({ widthM: 7.4, depthM: 5.4 });

  it('defines 3 architectural stops in exact Copenhagen Skylight -> Lounge & Architect -> Oak Joinery & Desk order', () => {
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      'copenhagen-skylight',
      'lounge-architect',
      'oak-joinery-desk',
    ]);
    for (const stop of GUIDED_TOUR_STOPS) {
      expect(stop.labelEn.length).toBeGreaterThan(4);
      expect(stop.labelVi.length).toBeGreaterThan(4);
      expect(stop.captionEn.length).toBeGreaterThan(10);
      expect(stop.captionVi.length).toBeGreaterThan(10);
      expect(FORBIDDEN_UI_EMOJI.test(stop.labelEn + stop.labelVi + stop.captionEn + stop.captionVi)).toBe(false);
    }
  });

  it('starts inactive, toggles/stops/jumps cleanly, and clamps extreme dt safely', () => {
    const initial = createGuidedTourState();
    expect(initial.active).toBe(false);
    expect(initial.stopIndex).toBe(0);

    // Stepping while inactive is a no-op
    const idleStep = stepGuidedTour(initial, 0.05);
    expect(idleStep.stopChanged).toBe(false);
    expect(idleStep.state.totalElapsedSec).toBe(0);

    const active = toggleGuidedTour(initial);
    expect(active.active).toBe(true);

    // Huge or negative dt clamped cleanly to [0, MAX_TOUR_DT_SEC]
    const negStep = stepGuidedTour(active, -5);
    expect(negStep.state.segmentElapsedSec).toBe(0);
    const clampedStep = stepGuidedTour(active, 99);
    expect(clampedStep.state.segmentElapsedSec).toBeCloseTo(MAX_TOUR_DT_SEC, 6);

    const jumped = jumpToGuidedTourStop(active, 2);
    expect(jumped.active).toBe(true);
    expect(jumped.stopIndex).toBe(2);

    const stopped = stopGuidedTour(jumped);
    expect(stopped.active).toBe(false);
  });

  it('glides smoothly across all 3 landmarks without clipping loft walls or ceiling across a full 24s loop', () => {
    let state = toggleGuidedTour(createGuidedTourState());
    const visited = new Set<string>([GUIDED_TOUR_STOPS[0]!.id]);
    const halfW = envelope.widthM / 2;
    const halfD = envelope.depthM / 2;

    // Simulate 24 seconds at 20Hz (dt = 0.05s)
    for (let i = 0; i < 480; i++) {
      const res = stepGuidedTour(state, 0.05);
      state = res.state;
      if (res.stopChanged) {
        visited.add(res.activeStopId);
      }

      const pose = evaluateGuidedTourPose(state, envelope);
      const [px, py, pz] = pose.position;
      const [tx, ty, tz] = pose.target;

      expect(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)).toBe(true);
      expect(Number.isFinite(tx) && Number.isFinite(ty) && Number.isFinite(tz)).toBe(true);
      expect(Math.abs(px)).toBeLessThan(halfW - 0.35);
      expect(Math.abs(pz)).toBeLessThan(halfD - 0.3);
      expect(py).toBeGreaterThanOrEqual(1.1);
      expect(py).toBeLessThan(envelope.ceilingHeightM - 0.3);
      expect(pose.fov).toBeGreaterThanOrEqual(42);
      expect(pose.fov).toBeLessThanOrEqual(54);
    }

    expect(visited.size).toBe(3);
  });
});

describe('Wave 19C Procedural Web Audio Nordic Architectural Foley', () => {
  it('computes diurnal Nordic ambience parameters smoothly from morning daylight to Hygge evening', () => {
    const morning = computeNordicAmbienceParams(10.5, 4200);
    const evening = computeNordicAmbienceParams(21.0, 2600);

    expect(morning.airCutoffHz).toBeGreaterThan(evening.airCutoffHz);
    expect(evening.hearthWarmth).toBeGreaterThan(morning.hearthWarmth);
    expect(evening.droneGain).toBeGreaterThan(morning.droneGain);

    for (const kind of ['finish', 'lighting', 'phase', 'tour'] as const) {
      const chime = getTimberChimeFrequencies(kind);
      expect(chime.primaryHz).toBeGreaterThan(200);
      expect(chime.harmonicHz).toBeCloseTo(chime.primaryHz * 2.756, 1);
      expect(chime.durationSec).toBeGreaterThan(0.3);
    }
  });

  it('defaults to muted and degrades gracefully when Web Audio API is unavailable', () => {
    const foley = createNordicAudioFoley({
      createAudioContext: () => null,
    });

    expect(foley.getState().enabled).toBe(false);
    expect(foley.getState().contextState).toBe('uninitialized');
    expect(foley.playTimberChime('finish')).toBe(false);

    const afterEnable = foley.setEnabled(true);
    expect(afterEnable.enabled).toBe(false);
    expect(afterEnable.supported).toBe(false);
    expect(afterEnable.contextState).toBe('unavailable');

    // Never throws even after failed enable or repeated dispose
    expect(() => foley.updateAmbience(18.0, 2800)).not.toThrow();
    expect(foley.playTimberChime('lighting')).toBe(false);
    expect(() => foley.dispose()).not.toThrow();
    expect(() => foley.dispose()).not.toThrow();
  });

  it('lazily creates Web Audio graph on opt-in, plays timber chimes, auto-silences when paused, and cleans up on dispose', () => {
    const makeParam = () => ({
      setValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    });

    let ctxCreatedCount = 0;
    const suspendSpy = vi.fn(async () => {});
    const resumeSpy = vi.fn(async () => {});
    const closeSpy = vi.fn(async () => {});
    const createdOscillators: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: (() => void) | null }> = [];

    const mockAudioContext = () => {
      ctxCreatedCount += 1;
      const ctx = {
        state: 'running' as AudioContextState,
        currentTime: 1.25,
        sampleRate: 44100,
        destination: {},
        suspend: vi.fn(async () => {
          ctx.state = 'suspended';
          await suspendSpy();
        }),
        resume: vi.fn(async () => {
          ctx.state = 'running';
          await resumeSpy();
        }),
        close: vi.fn(async () => {
          ctx.state = 'closed';
          await closeSpy();
        }),
        createGain: vi.fn(() => ({
          gain: makeParam(),
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createBiquadFilter: vi.fn(() => ({
          type: 'lowpass',
          frequency: makeParam(),
          Q: makeParam(),
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createOscillator: vi.fn(() => {
          const osc = {
            type: 'sine',
            frequency: makeParam(),
            connect: vi.fn(),
            disconnect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
            onended: null as (() => void) | null,
          };
          createdOscillators.push(osc);
          return osc;
        }),
        createBuffer: vi.fn((_ch: number, len: number) => ({
          getChannelData: () => new Float32Array(len),
        })),
        createBufferSource: vi.fn(() => ({
          buffer: null,
          loop: false,
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        })),
      };
      return ctx as unknown as AudioContext;
    };

    const foley = createNordicAudioFoley({
      initialSolarHour: 16.5,
      initialKelvin: 3000,
      createAudioContext: mockAudioContext,
    });

    // Strictly zero AudioContext allocation while muted by default!
    expect(ctxCreatedCount).toBe(0);
    expect(foley.getState().enabled).toBe(false);

    // Opt-in toggle initializes graph & enables chimes
    const onState = foley.toggle();
    expect(ctxCreatedCount).toBe(1);
    expect(onState.enabled).toBe(true);
    expect(onState.supported).toBe(true);
    expect(foley.playTimberChime('finish')).toBe(true);
    expect(foley.playTimberChime('lighting')).toBe(true);

    // Auto-silences cleanly when paused (Docs open / hidden tab / Space)
    const pausedState = foley.setPaused(true);
    expect(pausedState.silencedByLifecycle).toBe(true);
    expect(suspendSpy).toHaveBeenCalledTimes(1);
    expect(foley.playTimberChime('tour')).toBe(false);

    // Resumes cleanly when unpaused
    const resumedState = foley.setPaused(false);
    expect(resumedState.silencedByLifecycle).toBe(false);
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(foley.playTimberChime('phase')).toBe(true);

    // Clean disposal closes AudioContext and stops ambient oscillators
    foley.dispose();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(foley.getState().enabled).toBe(false);
    expect(createdOscillators.length).toBeGreaterThanOrEqual(6);
  });
});
