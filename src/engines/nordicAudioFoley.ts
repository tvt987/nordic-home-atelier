export type TimberChimeKind = 'finish' | 'lighting' | 'phase' | 'tour';

export interface NordicAmbienceParams {
  readonly airCutoffHz: number;
  readonly airGain: number;
  readonly droneGain: number;
  readonly hearthWarmth: number;
}

export interface TimberChimeSpec {
  readonly primaryHz: number;
  readonly harmonicHz: number;
  readonly secondaryHz: number;
  readonly durationSec: number;
}

export interface NordicAudioFoleyState {
  readonly enabled: boolean;
  readonly supported: boolean;
  readonly silencedByLifecycle: boolean;
  readonly contextState: AudioContextState | 'unavailable' | 'uninitialized';
}

export interface NordicAudioFoleyOptions {
  readonly initialSolarHour?: number;
  readonly initialKelvin?: number;
  readonly createAudioContext?: () => AudioContext | null;
}

export interface NordicAudioFoleyController {
  getState(): NordicAudioFoleyState;
  setEnabled(nextEnabled: boolean): NordicAudioFoleyState;
  toggle(): NordicAudioFoleyState;
  setPaused(paused: boolean): NordicAudioFoleyState;
  updateAmbience(solarHour: number, kelvin: number): void;
  playTimberChime(kind: TimberChimeKind): boolean;
  dispose(): void;
}

const MASTER_ACTIVE_GAIN = 0.14;
const SILENT_GAIN = 0.0001;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  const c = clamp(t, 0, 1);
  return a + (b - a) * c;
}

/**
 * Computes calm architectural acoustic parameters from diurnal solar hour and Kelvin tint.
 * Morning/midday yields crisp airy Nordic room tone; Hygge evening shifts warmer & deeper.
 */
export function computeNordicAmbienceParams(
  solarHour: number,
  kelvin: number
): NordicAmbienceParams {
  const safeHour = clamp(solarHour, 6, 22);
  const safeKelvin = clamp(kelvin, 2200, 6500);

  // Daylight curve peaks around 12:30, settles warmly after 18:30
  const daylightNorm = Math.max(0, Math.sin(clamp((safeHour - 6) / 13, 0, 1) * Math.PI));
  const kelvinNorm = clamp((safeKelvin - 2400) / 3600, 0, 1);
  const hearthWarmth = clamp((safeHour - 17.5) / 3.0, 0, 1);

  const airCutoffHz = Math.round(
    lerp(255, 430, daylightNorm * 0.65 + kelvinNorm * 0.35)
  );
  const airGain = Number(lerp(0.044, 0.062, daylightNorm * 0.5 + hearthWarmth * 0.5).toFixed(4));
  const droneGain = Number(lerp(0.014, 0.024, hearthWarmth).toFixed(4));

  return {
    airCutoffHz,
    airGain,
    droneGain,
    hearthWarmth: Number(hearthWarmth.toFixed(3)),
  };
}

/**
 * Pentatonic oak-marimba resonance intervals calibrated for tactile architectural UI feedback.
 * The 2.756x overtone mirrors the acoustic second partial of solid seasoned oak bars.
 */
export function getTimberChimeFrequencies(kind: TimberChimeKind): TimberChimeSpec {
  switch (kind) {
    case 'finish':
      return { primaryHz: 293.66, harmonicHz: 293.66 * 2.756, secondaryHz: 440.0, durationSec: 0.42 };
    case 'lighting':
      return { primaryHz: 329.63, harmonicHz: 329.63 * 2.756, secondaryHz: 493.88, durationSec: 0.46 };
    case 'phase':
      return { primaryHz: 261.63, harmonicHz: 261.63 * 2.756, secondaryHz: 392.0, durationSec: 0.48 };
    case 'tour':
      return { primaryHz: 392.0, harmonicHz: 392.0 * 2.756, secondaryHz: 587.33, durationSec: 0.52 };
  }
}

function defaultCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1024, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Deterministic LCG + Paul Kellet 7-pole pink noise filter (zero Math.random jitter spikes)
  let seed = 0x51a7c3d1;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
    b6 = white * 0.115926;

    // Gentle seamless loop crossfade at start/end edges
    const edgeSamples = Math.min(256, Math.floor(length * 0.05));
    let env = 1;
    if (i < edgeSamples) {
      env = i / edgeSamples;
    } else if (i > length - edgeSamples) {
      env = (length - i) / edgeSamples;
    }
    data[i] = clamp(pink * env, -0.5, 0.5);
  }

  return buffer;
}

/**
 * Opt-in Procedural Web Audio Nordic Architectural Foley synthesizer.
 * Strictly muted by default (zero AudioContext allocation until user toggles ON)
 * and automatically silenced on document.hidden, tvt:pause-bg-webgl, or Docs open.
 */
export function createNordicAudioFoley(
  options: NordicAudioFoleyOptions = {}
): NordicAudioFoleyController {
  const ctxFactory = options.createAudioContext ?? defaultCreateAudioContext;

  let enabled = false;
  let supported = true;
  let externalPaused = false;
  let modalPaused = false;
  let documentHidden = typeof document !== 'undefined' ? document.hidden : false;
  let disposed = false;

  let solarHour = options.initialSolarHour ?? 16.5;
  let kelvin = options.initialKelvin ?? 3000;

  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let airFilter: BiquadFilterNode | null = null;
  let airGainNode: GainNode | null = null;
  let droneGainNode: GainNode | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let droneOscA: OscillatorNode | null = null;
  let droneOscB: OscillatorNode | null = null;
  let breathLfo: OscillatorNode | null = null;

  const isSilenced = (): boolean => externalPaused || modalPaused || documentHidden;

  const syncMasterPlayback = () => {
    if (!audioCtx || !masterGain || disposed) return;
    const now = audioCtx.currentTime;
    const shouldPlay = enabled && !isSilenced();

    try {
      masterGain.gain.cancelScheduledValues(now);
      if (shouldPlay) {
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => {});
        }
        masterGain.gain.setTargetAtTime(MASTER_ACTIVE_GAIN, now, 0.14);
      } else {
        masterGain.gain.setTargetAtTime(SILENT_GAIN, now, 0.05);
        if (audioCtx.state === 'running') {
          void audioCtx.suspend().catch(() => {});
        }
      }
    } catch {
      // Defensive guard against closed/restricted browser audio state
    }
  };

  const applyAmbienceParams = () => {
    if (!audioCtx || !airFilter || !airGainNode || !droneGainNode || disposed) return;
    const params = computeNordicAmbienceParams(solarHour, kelvin);
    const now = audioCtx.currentTime;
    try {
      airFilter.frequency.setTargetAtTime(params.airCutoffHz, now, 0.25);
      airGainNode.gain.setTargetAtTime(params.airGain, now, 0.25);
      droneGainNode.gain.setTargetAtTime(params.droneGain, now, 0.25);
    } catch {
      // Safe no-op if audio param scheduling unavailable
    }
  };

  const ensureAudioGraph = (): boolean => {
    if (disposed) return false;
    if (audioCtx) return true;

    const ctx = ctxFactory();
    if (!ctx) {
      supported = false;
      return false;
    }

    try {
      audioCtx = ctx;
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(SILENT_GAIN, ctx.currentTime);
      masterGain.connect(ctx.destination);

      // 1. Soft Pink-Filtered Nordic Room Air
      const noiseBuf = createPinkNoiseBuffer(ctx, 2.0);
      noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuf;
      noiseSource.loop = true;

      airFilter = ctx.createBiquadFilter();
      airFilter.type = 'lowpass';
      airFilter.Q.setValueAtTime(0.65, ctx.currentTime);

      airGainNode = ctx.createGain();
      noiseSource.connect(airFilter);
      airFilter.connect(airGainNode);
      airGainNode.connect(masterGain);

      // 2. Subtle Scandinavian Acoustic Fifth Warmth (A2 110Hz + E3 164.81Hz)
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(240, ctx.currentTime);
      droneFilter.Q.setValueAtTime(0.5, ctx.currentTime);

      droneGainNode = ctx.createGain();
      droneOscA = ctx.createOscillator();
      droneOscA.type = 'sine';
      droneOscA.frequency.setValueAtTime(110.0, ctx.currentTime);

      droneOscB = ctx.createOscillator();
      droneOscB.type = 'sine';
      droneOscB.frequency.setValueAtTime(164.81, ctx.currentTime);

      // Gentle 0.11 Hz architectural breathing modulation on the warm fifth
      breathLfo = ctx.createOscillator();
      breathLfo.type = 'sine';
      breathLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.004, ctx.currentTime);
      breathLfo.connect(lfoDepth);
      lfoDepth.connect(droneGainNode.gain);

      droneOscA.connect(droneFilter);
      droneOscB.connect(droneFilter);
      droneFilter.connect(droneGainNode);
      droneGainNode.connect(masterGain);

      applyAmbienceParams();

      noiseSource.start();
      droneOscA.start();
      droneOscB.start();
      breathLfo.start();
      return true;
    } catch {
      supported = false;
      audioCtx = null;
      masterGain = null;
      return false;
    }
  };

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined' || disposed) return;
    documentHidden = document.hidden;
    syncMasterPlayback();
  };

  const handleModalPause = (ev: Event) => {
    if (disposed) return;
    const detail = (ev as CustomEvent<{ paused?: boolean } | boolean>).detail;
    modalPaused = typeof detail === 'boolean' ? detail : Boolean(detail && detail.paused);
    syncMasterPlayback();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('tvt:pause-bg-webgl', handleModalPause as EventListener);
  }

  const getState = (): NordicAudioFoleyState => ({
    enabled,
    supported,
    silencedByLifecycle: isSilenced(),
    contextState: !supported
      ? 'unavailable'
      : audioCtx
        ? audioCtx.state
        : 'uninitialized',
  });

  return {
    getState,

    setEnabled(nextEnabled: boolean): NordicAudioFoleyState {
      if (disposed) return getState();
      if (!nextEnabled) {
        enabled = false;
        syncMasterPlayback();
        return getState();
      }
      if (!ensureAudioGraph()) {
        enabled = false;
        return getState();
      }
      enabled = true;
      syncMasterPlayback();
      return getState();
    },

    toggle(): NordicAudioFoleyState {
      return this.setEnabled(!enabled);
    },

    setPaused(paused: boolean): NordicAudioFoleyState {
      externalPaused = Boolean(paused);
      syncMasterPlayback();
      return getState();
    },

    updateAmbience(nextSolarHour: number, nextKelvin: number): void {
      solarHour = nextSolarHour;
      kelvin = nextKelvin;
      applyAmbienceParams();
    },

    playTimberChime(kind: TimberChimeKind): boolean {
      if (disposed || !enabled || isSilenced() || !audioCtx || !masterGain) {
        return false;
      }
      const spec = getTimberChimeFrequencies(kind);
      const now = audioCtx.currentTime;

      try {
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.Q.setValueAtTime(0.8, now);
        filter.connect(masterGain);

        // Fundamental seasoned-oak bar resonance
        const fundOsc = audioCtx.createOscillator();
        const fundGain = audioCtx.createGain();
        fundOsc.type = 'sine';
        fundOsc.frequency.setValueAtTime(spec.primaryHz, now);
        fundGain.gain.setValueAtTime(SILENT_GAIN, now);
        fundGain.gain.linearRampToValueAtTime(0.32, now + 0.009);
        fundGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, now + spec.durationSec);
        fundOsc.connect(fundGain);
        fundGain.connect(filter);

        // Wooden 2.756x partial transient (short percussive oak strike)
        const woodOsc = audioCtx.createOscillator();
        const woodGain = audioCtx.createGain();
        woodOsc.type = 'triangle';
        woodOsc.frequency.setValueAtTime(spec.harmonicHz, now);
        woodGain.gain.setValueAtTime(SILENT_GAIN, now);
        woodGain.gain.linearRampToValueAtTime(0.085, now + 0.005);
        woodGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, now + 0.11);
        woodOsc.connect(woodGain);
        woodGain.connect(filter);

        // Gentle fifth reply chime 75ms later
        const replyStart = now + 0.075;
        const replyOsc = audioCtx.createOscillator();
        const replyGain = audioCtx.createGain();
        replyOsc.type = 'sine';
        replyOsc.frequency.setValueAtTime(spec.secondaryHz, replyStart);
        replyGain.gain.setValueAtTime(SILENT_GAIN, replyStart);
        replyGain.gain.linearRampToValueAtTime(0.18, replyStart + 0.012);
        replyGain.gain.exponentialRampToValueAtTime(SILENT_GAIN, replyStart + spec.durationSec);
        replyOsc.connect(replyGain);
        replyGain.connect(filter);

        const stopAt = replyStart + spec.durationSec + 0.04;
        fundOsc.start(now);
        woodOsc.start(now);
        replyOsc.start(replyStart);

        fundOsc.stop(now + spec.durationSec + 0.03);
        woodOsc.stop(now + 0.14);
        replyOsc.stop(stopAt);

        replyOsc.onended = () => {
          try {
            fundOsc.disconnect();
            woodOsc.disconnect();
            replyOsc.disconnect();
            fundGain.disconnect();
            woodGain.disconnect();
            replyGain.disconnect();
            filter.disconnect();
          } catch {
            // Safe disconnect cleanup
          }
        };

        return true;
      } catch {
        return false;
      }
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      enabled = false;

      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('tvt:pause-bg-webgl', handleModalPause as EventListener);
      }

      try {
        noiseSource?.stop();
        droneOscA?.stop();
        droneOscB?.stop();
        breathLfo?.stop();
      } catch {
        // Ignore already-stopped sources
      }
      try {
        noiseSource?.disconnect();
        droneOscA?.disconnect();
        droneOscB?.disconnect();
        breathLfo?.disconnect();
        airFilter?.disconnect();
        airGainNode?.disconnect();
        droneGainNode?.disconnect();
        masterGain?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }

      audioCtx = null;
      masterGain = null;
      airFilter = null;
      airGainNode = null;
      droneGainNode = null;
      noiseSource = null;
      droneOscA = null;
      droneOscB = null;
      breathLfo = null;
    },
  };
}
