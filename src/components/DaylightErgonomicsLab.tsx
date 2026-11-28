import { useMemo, useState } from 'react';
import {
  computeDaylightSolarAnalysis,
  computeSabineAcoustics,
  DEFAULT_ACOUSTICS_MIX,
  DEFAULT_DAYLIGHT_INPUT,
  DEFAULT_NKBA_INPUT,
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
  type DaylightSolarInput,
  type FacadeOrientation,
  type GlazingType,
  type LatitudePreset,
  type NkbaKitchenInput,
  type NkbaPresetId,
  type SolarSeason,
} from '../engines/daylightErgonomicsEngine';
import type { RoomDimensions } from '../engines/roomPlanner';
import type { Language, Translations } from '../i18n/translations';
import {
  AlertTriangleIcon,
  CheckIcon,
  CompassRoseIcon,
  SoundWaveIcon,
  SparkOptimizeIcon,
  TriangleRulerIcon,
} from './Icons';

export interface DaylightErgonomicsLabProps {
  t: Translations;
  lang: Language;
  activeRoom: RoomDimensions;
}

const SEASONS: readonly SolarSeason[] = ['summer-solstice', 'equinox', 'winter-solstice'];
const GLAZING_LIST: readonly GlazingType[] = ['single-clear', 'double-low-e', 'triple-nordic-argon'];
const LATITUDE_LIST: readonly LatitudePreset[] = ['saigon', 'copenhagen'];

function normalizeAngleDelta(deg: number): number {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d < -180) d += 360;
  return d;
}

function polarToSvg(cx: number, cy: number, radius: number, azimuthDeg: number) {
  const rad = ((azimuthDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function DaylightErgonomicsLab({ t, lang, activeRoom }: DaylightErgonomicsLabProps) {
  const [daylightInput, setDaylightInput] = useState<DaylightSolarInput>(() => ({
    ...DEFAULT_DAYLIGHT_INPUT,
    roomWidthM: activeRoom.widthM,
    roomDepthM: activeRoom.depthM,
  }));

  const [kitchenInput, setKitchenInput] = useState<NkbaKitchenInput>(DEFAULT_NKBA_INPUT);
  const [activeNkbaPreset, setActiveNkbaPreset] = useState<NkbaPresetId | 'custom'>('nordic-l-shape');
  const [optimizedFlash, setOptimizedFlash] = useState(false);

  const [acousticsMix, setAcousticsMix] = useState(DEFAULT_ACOUSTICS_MIX);

  const daylight = useMemo(() => computeDaylightSolarAnalysis(daylightInput), [daylightInput]);
  const kitchen = useMemo(() => evaluateNkbaKitchenTriangle(kitchenInput), [kitchenInput]);
  const acoustics = useMemo(
    () =>
      computeSabineAcoustics({
        roomWidthM: daylight.roomWidthM,
        roomDepthM: daylight.roomDepthM,
        ceilingHeightM: daylight.ceilingHeightM,
        windowToWallRatioPct: daylight.windowToWallRatioPct,
        ...acousticsMix,
      }),
    [daylight.roomWidthM, daylight.roomDepthM, daylight.ceilingHeightM, daylight.windowToWallRatioPct, acousticsMix]
  );

  const overallPass =
    daylight.performanceGrade !== 'Critical' && kitchen.isPass && acoustics.inTargetBand;

  const handleSyncToActiveRoom = () => {
    setDaylightInput((prev) => ({
      ...prev,
      roomWidthM: activeRoom.widthM,
      roomDepthM: activeRoom.depthM,
    }));
  };

  const handleSelectNkbaPreset = (presetId: NkbaPresetId) => {
    const found = NKBA_KITCHEN_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setKitchenInput({ ...found.input });
    setActiveNkbaPreset(presetId);
    setOptimizedFlash(false);
  };

  const handleAutoOptimizeNkba = () => {
    const optimized = optimizeNkbaKitchenTriangle(kitchenInput);
    setKitchenInput(optimized);
    setActiveNkbaPreset('custom');
    setOptimizedFlash(true);
    window.setTimeout(() => setOptimizedFlash(false), 3200);
  };

  // -------------------------------------------------------------------------
  // SVG 1 Geometry: Daylight Floorplan & Solar Compass Rose (580 x 316)
  // -------------------------------------------------------------------------
  const fpMaxW = 286;
  const fpMaxH = 204;
  const fpScale = Math.min(fpMaxW / daylight.roomWidthM, fpMaxH / daylight.roomDepthM);
  const roomPxW = daylight.roomWidthM * fpScale;
  const roomPxH = daylight.roomDepthM * fpScale;
  const roomX = 28 + (fpMaxW - roomPxW) / 2;
  const roomY = 64 + (fpMaxH - roomPxH) / 2;

  const glazingPxW = roomPxW * (daylight.windowToWallRatioPct / 100);
  const glazingX = roomX + (roomPxW - glazingPxW) / 2;

  const relSunAngleDeg = Math.max(
    -52,
    Math.min(52, normalizeAngleDelta(daylight.peakSolarAzimuthDeg - daylight.facadeAzimuthDeg))
  );
  const penetrationPx = Math.min(roomPxH - 6, daylight.sunPenetrationDepthM * fpScale);
  const rayTiltDx = Math.sin((relSunAngleDeg * Math.PI) / 180) * penetrationPx * 0.55;

  const compassCx = 468;
  const compassCy = 152;
  const compassR = 76;
  const sunOrb = polarToSvg(compassCx, compassCy, compassR + 12, daylight.peakSolarAzimuthDeg);
  const sunInner = polarToSvg(compassCx, compassCy, 24, daylight.peakSolarAzimuthDeg);
  const wedgeStart = polarToSvg(compassCx, compassCy, compassR - 4, daylight.facadeAzimuthDeg - 22);
  const wedgeEnd = polarToSvg(compassCx, compassCy, compassR - 4, daylight.facadeAzimuthDeg + 22);
  const facadeWedgePath = `M ${compassCx} ${compassCy} L ${wedgeStart.x.toFixed(1)} ${wedgeStart.y.toFixed(1)} A ${compassR - 4} ${compassR - 4} 0 0 1 ${wedgeEnd.x.toFixed(1)} ${wedgeEnd.y.toFixed(1)} Z`;

  // -------------------------------------------------------------------------
  // SVG 2 Geometry: NKBA Work-Triangle Diagram (380 x 196)
  // -------------------------------------------------------------------------
  const triGeometry = useMemo(() => {
    const a = kitchen.legs[0]!.lengthM; // Sink -> Cooktop (bottom horizontal)
    const b = kitchen.legs[1]!.lengthM; // Cooktop -> Fridge
    const c = kitchen.legs[2]!.lengthM; // Fridge -> Sink

    const cosA = Math.max(-0.88, Math.min(0.88, (a * a + c * c - b * b) / Math.max(0.01, 2 * a * c)));
    const sinA = Math.max(0.36, Math.sqrt(Math.max(0, 1 - cosA * cosA)));

    const rawSink = { x: 0, y: 0 };
    const rawCooktop = { x: a, y: 0 };
    const rawFridge = { x: c * cosA, y: -c * sinA };

    const minX = Math.min(rawSink.x, rawCooktop.x, rawFridge.x);
    const maxX = Math.max(rawSink.x, rawCooktop.x, rawFridge.x);
    const minY = Math.min(rawSink.y, rawCooktop.y, rawFridge.y);
    const maxY = Math.max(rawSink.y, rawCooktop.y, rawFridge.y);

    const spanX = Math.max(0.8, maxX - minX);
    const spanY = Math.max(0.8, maxY - minY);
    const scale = Math.min(248 / spanX, 118 / spanY);

    const offsetX = 190 - ((minX + maxX) / 2) * scale;
    const offsetY = 104 - ((minY + maxY) / 2) * scale;

    const toPt = (p: { x: number; y: number }) => ({
      x: offsetX + p.x * scale,
      y: offsetY + p.y * scale,
    });

    const sink = toPt(rawSink);
    const cooktop = toPt(rawCooktop);
    const fridge = toPt(rawFridge);
    const centroid = {
      x: (sink.x + cooktop.x + fridge.x) / 3,
      y: (sink.y + cooktop.y + fridge.y) / 3,
    };
    return { sink, cooktop, fridge, centroid };
  }, [kitchen.legs]);

  // -------------------------------------------------------------------------
  // SVG 3 Geometry: Sabine RT60 Decay Curve (380 x 134)
  // -------------------------------------------------------------------------
  const maxAxisT = 1.6;
  const chartL = 38;
  const chartR = 362;
  const chartT = 16;
  const chartB = 104;
  const chartW = chartR - chartL;
  const chartH = chartB - chartT;
  const timeToX = (sec: number) => chartL + (Math.min(maxAxisT, Math.max(0, sec)) / maxAxisT) * chartW;

  const calmX1 = timeToX(RT60_TARGET_MIN_S);
  const calmX2 = timeToX(RT60_TARGET_MAX_S);
  const decayEndX = timeToX(acoustics.rt60Seconds);
  const decayEndY =
    acoustics.rt60Seconds <= maxAxisT
      ? chartB
      : chartT + (maxAxisT / acoustics.rt60Seconds) * chartH;

  const glareBadgeStyle =
    daylight.glareVerdict === 'Imperceptible'
      ? { backgroundColor: 'var(--sage-soft)', color: 'var(--sage)', borderColor: 'var(--sage)' }
      : daylight.glareVerdict === 'Perceptible'
        ? { backgroundColor: 'var(--walnut-soft)', color: 'var(--walnut)', borderColor: 'var(--walnut)' }
        : {
            backgroundColor: 'var(--terracotta-soft)',
            color: 'var(--terracotta)',
            borderColor: 'var(--terracotta)',
          };

  const sabineBadgeStyle =
    acoustics.verdict === 'Scandinavian Calm'
      ? { backgroundColor: 'var(--sage-soft)', color: 'var(--sage)', borderColor: 'var(--sage)' }
      : acoustics.verdict === 'Over-Damped'
        ? { backgroundColor: 'var(--walnut-soft)', color: 'var(--walnut)', borderColor: 'var(--walnut)' }
        : {
            backgroundColor: 'var(--terracotta-soft)',
            color: 'var(--terracotta)',
            borderColor: 'var(--terracotta)',
          };

  const seasonLabel = (s: SolarSeason) =>
    s === 'summer-solstice'
      ? t.daylightLab.seasonSummer
      : s === 'equinox'
        ? t.daylightLab.seasonEquinox
        : t.daylightLab.seasonWinter;

  const perimeterBarPct = Math.min(100, Math.max(0, ((kitchen.perimeterM - 2.5) / 7.5) * 100));
  const perimeterSafeStartPct = ((NKBA_MIN_PERIMETER_M - 2.5) / 7.5) * 100;
  const perimeterSafeWidthPct = ((NKBA_MAX_PERIMETER_M - NKBA_MIN_PERIMETER_M) / 7.5) * 100;

  return (
    <section
      id="daylight-lab"
      className="no-print scroll-mt-16 border-b py-16 sm:py-20"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Editorial Header */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
              {t.daylightLab.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.01em] sm:text-4xl lg:text-[42px]">
              {t.daylightLab.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              {t.daylightLab.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSyncToActiveRoom}
              data-testid="sync-daylight-room-btn"
              className="font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-medium uppercase tracking-wider text-[var(--ink)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <CompassRoseIcon className="h-3.5 w-3.5 text-[var(--walnut)]" />
              <span>
                {t.daylightLab.syncRoomBtn} ({activeRoom.widthM.toFixed(1)}×{activeRoom.depthM.toFixed(1)}m)
              </span>
            </button>

            <span
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider"
              data-testid="studio-overall-badge"
              style={
                overallPass
                  ? { backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage)', color: 'var(--sage)' }
                  : {
                      backgroundColor: 'var(--walnut-soft)',
                      borderColor: 'var(--walnut)',
                      color: 'var(--walnut)',
                    }
              }
            >
              {overallPass ? <CheckIcon className="h-3.5 w-3.5" /> : <AlertTriangleIcon className="h-3.5 w-3.5" />}
              <span>{overallPass ? t.daylightLab.studioPassBadge : t.daylightLab.studioAdvisoryBadge}</span>
            </span>
          </div>
        </div>

        {/* MODULE 01: Interactive Architectural Daylight & Solar-Gain Compass */}
        <div
          className="mt-8 rounded-2xl border p-5 sm:p-6"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
            <div>
              <div className="flex items-center gap-2 text-[var(--walnut)]">
                <CompassRoseIcon className="h-4 w-4" />
                <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase">
                  01 · {t.daylightLab.moduleDaylightTitle}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.daylightLab.moduleDaylightSub}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
              <span
                className="rounded-full border px-3 py-1 text-[var(--ink-muted)]"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {daylight.floorAreaM2.toFixed(1)} m² · {daylight.roomVolumeM3.toFixed(1)} m³
              </span>
              <span
                className="rounded-full border px-3 py-1 font-semibold text-[var(--walnut)]"
                style={{ backgroundColor: 'var(--walnut-soft)', borderColor: 'var(--walnut)' }}
              >
                GLAZING {daylight.glazingAreaM2.toFixed(1)} m²
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LEFT 5 COLS: Daylight Controls */}
            <div className="space-y-4 lg:col-span-5">
              {/* Latitude Preset + Solar Season */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="font-mono-tech mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.latitudeLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LATITUDE_LIST.map((latId) => {
                      const spec = LATITUDE_SPECS[latId];
                      const active = daylightInput.latitudePreset === latId;
                      return (
                        <button
                          key={latId}
                          type="button"
                          onClick={() => setDaylightInput((p) => ({ ...p, latitudePreset: latId }))}
                          data-latitude-preset={latId}
                          aria-pressed={active}
                          className="rounded-xl border px-2.5 py-2 text-left transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--btn-primary-bg)',
                                  borderColor: 'var(--btn-primary-bg)',
                                  color: 'var(--btn-primary-ink)',
                                }
                              : {
                                  backgroundColor: 'var(--bg)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--ink)',
                                }
                          }
                        >
                          <span className="block text-[11px] font-semibold leading-tight">
                            {latId === 'saigon' ? (lang === 'vi' ? 'Sài Gòn' : 'Saigon') : 'Copenhagen'}
                          </span>
                          <span className="font-mono-tech mt-0.5 block text-[10px] opacity-80">
                            {spec.latitudeDeg.toFixed(1)}°N
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="font-mono-tech mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.seasonLabel}
                  </p>
                  <div className="flex flex-col gap-1">
                    {SEASONS.map((s) => {
                      const active = daylightInput.season === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setDaylightInput((p) => ({ ...p, season: s }))}
                          data-solar-season={s}
                          aria-pressed={active}
                          className="rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--walnut-soft)',
                                  borderColor: 'var(--walnut)',
                                  color: 'var(--walnut)',
                                }
                              : {
                                  backgroundColor: 'var(--bg)',
                                  borderColor: 'var(--border)',
                                  color: 'var(--ink-muted)',
                                }
                          }
                        >
                          {seasonLabel(s)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 8-Point Facade Orientation */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.orientationLabel}
                  </span>
                  <span className="font-mono-tech text-[10px] text-[var(--walnut)]">
                    {daylight.orientation} · {daylight.facadeAzimuthDeg}° AZ
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {FACADE_ORIENTATIONS.map((dir: FacadeOrientation) => {
                    const active = daylightInput.orientation === dir;
                    return (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setDaylightInput((p) => ({ ...p, orientation: dir }))}
                        data-orientation={dir}
                        aria-pressed={active}
                        className="font-mono-tech rounded-lg border py-1.5 text-center text-[11px] font-semibold transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--btn-primary-bg)',
                                borderColor: 'var(--btn-primary-bg)',
                                color: 'var(--btn-primary-ink)',
                              }
                            : {
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border)',
                                color: 'var(--ink-muted)',
                              }
                        }
                      >
                        {dir}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Glazing Type 3-Card Selector */}
              <div>
                <p className="font-mono-tech mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                  {t.daylightLab.glazingLabel}
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {GLAZING_LIST.map((gId) => {
                    const spec = GLAZING_SPECS[gId];
                    const active = daylightInput.glazingType === gId;
                    return (
                      <button
                        key={gId}
                        type="button"
                        onClick={() => setDaylightInput((p) => ({ ...p, glazingType: gId }))}
                        data-glazing={gId}
                        aria-pressed={active}
                        className="rounded-xl border p-2.5 text-left transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--walnut-soft)',
                                borderColor: 'var(--walnut)',
                                boxShadow: '0 0 0 1px var(--walnut)',
                              }
                            : {
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border)',
                              }
                        }
                      >
                        <span className="block text-[11px] font-semibold leading-snug text-[var(--ink)]">
                          {lang === 'vi' ? spec.labelVi : spec.labelEn}
                        </span>
                        <span className="font-mono-tech mt-1 block text-[10px] text-[var(--ink-muted)]">
                          T {Math.round(spec.tVis * 100)}% · SHGC {spec.shgc.toFixed(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Envelope Sliders */}
              <div
                className="space-y-3 rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="daylight-width-slider" className="text-[var(--ink-muted)]">
                      {t.daylightLab.roomWidthLabel}
                    </label>
                    <span className="font-mono-tech font-semibold text-[var(--ink)]">
                      {daylight.roomWidthM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="daylight-width-slider"
                    type="range"
                    min={MIN_ROOM_DIM_M}
                    max={MAX_ROOM_DIM_M}
                    step={0.2}
                    value={daylightInput.roomWidthM}
                    onChange={(e) =>
                      setDaylightInput((p) => ({ ...p, roomWidthM: Number(e.target.value) }))
                    }
                    className="atelier-range"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="daylight-depth-slider" className="text-[var(--ink-muted)]">
                      {t.daylightLab.roomDepthLabel}
                    </label>
                    <span className="font-mono-tech font-semibold text-[var(--ink)]">
                      {daylight.roomDepthM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="daylight-depth-slider"
                    type="range"
                    min={MIN_ROOM_DIM_M}
                    max={MAX_ROOM_DIM_M}
                    step={0.2}
                    value={daylightInput.roomDepthM}
                    onChange={(e) =>
                      setDaylightInput((p) => ({ ...p, roomDepthM: Number(e.target.value) }))
                    }
                    className="atelier-range"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="daylight-ceiling-slider" className="text-[var(--ink-muted)]">
                      {t.daylightLab.ceilingHeightLabel}
                    </label>
                    <span className="font-mono-tech font-semibold text-[var(--ink)]">
                      {daylight.ceilingHeightM.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    id="daylight-ceiling-slider"
                    type="range"
                    min={MIN_CEILING_HEIGHT_M}
                    max={MAX_CEILING_HEIGHT_M}
                    step={0.1}
                    value={daylightInput.ceilingHeightM}
                    onChange={(e) =>
                      setDaylightInput((p) => ({ ...p, ceilingHeightM: Number(e.target.value) }))
                    }
                    className="atelier-range"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <label htmlFor="daylight-wwr-slider" className="text-[var(--ink-muted)]">
                      {t.daylightLab.wwrLabel}
                    </label>
                    <span
                      className="font-mono-tech font-bold text-[var(--walnut)]"
                      data-testid="daylight-wwr-readout"
                    >
                      {daylight.windowToWallRatioPct.toFixed(0)}%
                    </span>
                  </div>
                  <input
                    id="daylight-wwr-slider"
                    type="range"
                    min={MIN_WWR_PCT}
                    max={MAX_WWR_PCT}
                    step={1}
                    value={daylightInput.windowToWallRatioPct}
                    onChange={(e) =>
                      setDaylightInput((p) => ({ ...p, windowToWallRatioPct: Number(e.target.value) }))
                    }
                    data-testid="daylight-wwr-slider"
                    className="atelier-range"
                  />
                </div>
              </div>
            </div>

            {/* RIGHT 7 COLS: Animated SVG Daylight Floorplan & Compass + Telemetry */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-7">
              {/* Crisp Animated Architectural SVG */}
              <div
                className="overflow-hidden rounded-xl border"
                style={{ backgroundColor: 'var(--canvas-bg)', borderColor: 'var(--border)' }}
              >
                <svg
                  viewBox="0 0 580 316"
                  className="block w-full"
                  role="img"
                  aria-label="Architectural Daylight Lux Contour Floorplan and Solar Compass"
                  data-testid="daylight-compass-svg"
                >
                  <defs>
                    <pattern id="daylightDraftGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                      <path
                        d="M 20 0 L 0 0 0 20"
                        fill="none"
                        stroke="var(--canvas-grid-minor)"
                        strokeWidth="0.7"
                      />
                    </pattern>
                    <linearGradient id="sunWashGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#d99a44" stopOpacity="0.46" />
                      <stop offset="48%" stopColor="#d99a44" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#d99a44" stopOpacity="0.03" />
                    </linearGradient>
                  </defs>

                  <rect x="0" y="0" width="580" height="316" fill="url(#daylightDraftGrid)" />

                  {/* Floorplan Header Metadata */}
                  <text
                    x="24"
                    y="24"
                    fill="var(--ink-faint)"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    letterSpacing="1.2"
                  >
                    DAYLIGHT LUX PLAN · {daylight.roomWidthM.toFixed(1)}M × {daylight.roomDepthM.toFixed(1)}M · {daylight.orientation} FACADE
                  </text>

                  {/* Incoming Sun Rays Above Glazing */}
                  {[-0.36, -0.12, 0.12, 0.36].map((frac, idx) => {
                    const gx = glazingX + glazingPxW * (0.5 + frac);
                    const startX = gx - rayTiltDx * 0.28;
                    const startY = Math.max(30, roomY - 24);
                    const endX = Math.max(roomX + 6, Math.min(roomX + roomPxW - 6, gx + rayTiltDx));
                    const endY = roomY + penetrationPx;
                    return (
                      <g key={idx}>
                        <line
                          x1={startX}
                          y1={startY}
                          x2={gx}
                          y2={roomY}
                          stroke="#c88a36"
                          strokeWidth="1.5"
                          strokeOpacity="0.85"
                          className="solar-ray-animated"
                        />
                        <line
                          x1={gx}
                          y1={roomY}
                          x2={endX}
                          y2={endY}
                          stroke="#c88a36"
                          strokeWidth="1.4"
                          strokeOpacity="0.65"
                          className="solar-ray-animated"
                        />
                      </g>
                    );
                  })}

                  {/* Room Shell Background */}
                  <rect
                    x={roomX}
                    y={roomY}
                    width={roomPxW}
                    height={roomPxH}
                    fill="var(--surface)"
                  />

                  {/* 4 Daylight Depth Lux Contours */}
                  {daylight.depthContours.map((contour, idx) => {
                    const bandH = roomPxH / 4;
                    const by = roomY + idx * bandH;
                    const opacities = [0.42, 0.25, 0.13, 0.05];
                    const fillColor =
                      daylight.glareVerdict === 'Disturbing' ? '#c96f3b' : '#d69d49';
                    return (
                      <g key={contour.zoneIndex}>
                        <rect
                          x={roomX}
                          y={by}
                          width={roomPxW}
                          height={bandH}
                          fill={fillColor}
                          fillOpacity={opacities[idx]}
                        />
                        {idx > 0 && (
                          <line
                            x1={roomX}
                            y1={by}
                            x2={roomX + roomPxW}
                            y2={by}
                            stroke="var(--walnut)"
                            strokeWidth="0.8"
                            strokeDasharray="4 4"
                            strokeOpacity="0.45"
                          />
                        )}
                        <text
                          x={roomX + 8}
                          y={by + bandH / 2 + 3.5}
                          fill="var(--ink)"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {contour.estimatedLux} lux
                        </text>
                        <text
                          x={roomX + roomPxW - 8}
                          y={by + bandH / 2 + 3.5}
                          textAnchor="end"
                          fill="var(--ink-muted)"
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {contour.depthEndM.toFixed(1)}m · DF {contour.daylightFactorPct.toFixed(1)}%
                        </text>
                      </g>
                    );
                  })}

                  {/* Direct Sun Penetration Depth Horizon Line */}
                  <line
                    x1={roomX + 4}
                    y1={roomY + penetrationPx}
                    x2={roomX + roomPxW - 4}
                    y2={roomY + penetrationPx}
                    stroke="#b4532a"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />

                  {/* Architectural Perimeter Walls */}
                  <rect
                    x={roomX}
                    y={roomY}
                    width={roomPxW}
                    height={roomPxH}
                    fill="none"
                    stroke="var(--canvas-wall)"
                    strokeWidth="3.2"
                  />

                  {/* Highlighted Glazing Aperture Along Top Facade */}
                  <rect
                    x={glazingX}
                    y={roomY - 3}
                    width={glazingPxW}
                    height={6}
                    fill="#7fb4c9"
                    stroke="var(--canvas-wall)"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={glazingX}
                    y1={roomY}
                    x2={glazingX + glazingPxW}
                    y2={roomY}
                    stroke="#ffffff"
                    strokeWidth="1"
                  />

                  {/* Dimension Callout Bottom */}
                  <text
                    x={roomX + roomPxW / 2}
                    y={roomY + roomPxH + 18}
                    textAnchor="middle"
                    fill="var(--ink-muted)"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    SUN REACH {daylight.sunPenetrationDepthM.toFixed(2)}m · WWR {daylight.windowToWallRatioPct.toFixed(0)}%
                  </text>

                  {/* Vertical Divider */}
                  <line
                    x1="354"
                    y1="26"
                    x2="354"
                    y2="294"
                    stroke="var(--border)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {/* RIGHT SIDE: Solar Azimuth Compass Rose */}
                  <text
                    x={compassCx}
                    y="24"
                    textAnchor="middle"
                    fill="var(--ink-faint)"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                    letterSpacing="1.2"
                  >
                    SOLAR COMPASS ({daylight.latitudeDeg.toFixed(1)}°N)
                  </text>

                  <circle
                    cx={compassCx}
                    cy={compassCy}
                    r={compassR}
                    fill="var(--surface)"
                    stroke="var(--border-strong)"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={compassCx}
                    cy={compassCy}
                    r={compassR * 0.66}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={compassCx}
                    cy={compassCy}
                    r={compassR * 0.32}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="0.8"
                  />

                  {/* Facade Orientation Wedge */}
                  <path d={facadeWedgePath} fill="var(--walnut)" fillOpacity="0.22" stroke="var(--walnut)" strokeWidth="1.2" />

                  {/* Compass Crosshairs */}
                  <line x1={compassCx} y1={compassCy - compassR} x2={compassCx} y2={compassCy + compassR} stroke="var(--border)" strokeWidth="0.9" />
                  <line x1={compassCx - compassR} y1={compassCy} x2={compassCx + compassR} y2={compassCy} stroke="var(--border)" strokeWidth="0.9" />

                  {/* Cardinal Labels */}
                  <text x={compassCx} y={compassCy - compassR - 6} textAnchor="middle" fill="var(--ink)" fontSize="10" fontFamily="JetBrains Mono, monospace" fontWeight="700">N</text>
                  <text x={compassCx + compassR + 10} y={compassCy + 3.5} textAnchor="middle" fill="var(--ink-muted)" fontSize="9.5" fontFamily="JetBrains Mono, monospace">E</text>
                  <text x={compassCx} y={compassCy + compassR + 13} textAnchor="middle" fill="var(--ink-muted)" fontSize="9.5" fontFamily="JetBrains Mono, monospace">S</text>
                  <text x={compassCx - compassR - 10} y={compassCy + 3.5} textAnchor="middle" fill="var(--ink-muted)" fontSize="9.5" fontFamily="JetBrains Mono, monospace">W</text>

                  {/* Live Solar Beam & Sun Orb */}
                  <line
                    x1={sunOrb.x}
                    y1={sunOrb.y}
                    x2={sunInner.x}
                    y2={sunInner.y}
                    stroke="#d9922e"
                    strokeWidth="2"
                    className="solar-ray-animated"
                  />
                  <circle cx={sunOrb.x} cy={sunOrb.y} r="9" fill="#d9922e" fillOpacity="0.25" />
                  <circle cx={sunOrb.x} cy={sunOrb.y} r="5.5" fill="#d9922e" stroke="#fffdf9" strokeWidth="1.4" />
                  <circle cx={compassCx} cy={compassCy} r="3.5" fill="var(--ink)" />

                  {/* Compass Readout Footer */}
                  <rect x="376" y="256" width="184" height="40" rx="8" fill="var(--bg)" stroke="var(--border)" />
                  <text
                    x={compassCx}
                    y="273"
                    textAnchor="middle"
                    fill="var(--ink)"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                  >
                    ALT {daylight.peakSolarAltitudeDeg.toFixed(1)}° · AZ {daylight.peakSolarAzimuthDeg.toFixed(0)}°
                  </text>
                  <text
                    x={compassCx}
                    y="288"
                    textAnchor="middle"
                    fill="var(--ink-muted)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    DECL {daylight.solarDeclinationDeg >= 0 ? '+' : ''}
                    {daylight.solarDeclinationDeg.toFixed(1)}° · {daylight.glazingType.toUpperCase()}
                  </text>
                </svg>
              </div>

              {/* 4 Physics Telemetry Readout Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.metricDf}
                  </p>
                  <p
                    className="font-mono-tech mt-1 text-xl font-bold text-[var(--ink)]"
                    data-testid="daylight-df-value"
                  >
                    {daylight.daylightFactorPct.toFixed(2)}%
                  </p>
                  <p className="font-mono-tech mt-0.5 text-[10px] text-[var(--sage)]">EN 17037 &gt;= 2.0%</p>
                </div>

                <div
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.metricLux}
                  </p>
                  <p
                    className="font-mono-tech mt-1 text-xl font-bold text-[var(--walnut)]"
                    data-testid="daylight-lux-value"
                  >
                    {daylight.annualIlluminanceLux.toLocaleString('en-US')}
                  </p>
                  <p className="font-mono-tech mt-0.5 text-[10px] text-[var(--ink-muted)]">lux interior avg</p>
                </div>

                <div
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.metricDgp}
                  </p>
                  <p
                    className="font-mono-tech mt-1 text-xl font-bold text-[var(--ink)]"
                    data-testid="daylight-dgp-value"
                  >
                    {daylight.daylightGlareProbability.toFixed(3)}
                  </p>
                  <span
                    className="font-mono-tech mt-1 inline-block rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase"
                    style={glareBadgeStyle}
                    data-testid="daylight-glare-verdict"
                  >
                    {daylight.glareVerdict}
                  </span>
                </div>

                <div
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                >
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.metricCooling}
                  </p>
                  <p
                    className="font-mono-tech mt-1 text-xl font-bold text-[var(--ink)]"
                    data-testid="daylight-cooling-wm2"
                  >
                    {daylight.solarHeatGainWm2.toFixed(1)} <span className="text-xs font-normal">W/m²</span>
                  </p>
                  <p
                    className="font-mono-tech mt-0.5 text-[10px] text-[var(--ink-muted)]"
                    data-testid="daylight-cooling-btu"
                  >
                    {daylight.solarCoolingLoadBtuM2.toFixed(1)} BTU/m²
                  </p>
                </div>
              </div>

              {/* Architectural Recommendation Banner */}
              <div
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <span
                  className="font-mono-tech mt-0.5 shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase"
                  style={
                    daylight.performanceGrade === 'Optimal'
                      ? { backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage)', color: 'var(--sage)' }
                      : daylight.performanceGrade === 'Advisory'
                        ? { backgroundColor: 'var(--walnut-soft)', borderColor: 'var(--walnut)', color: 'var(--walnut)' }
                        : {
                            backgroundColor: 'var(--terracotta-soft)',
                            borderColor: 'var(--terracotta)',
                            color: 'var(--terracotta)',
                          }
                  }
                >
                  {daylight.performanceGrade}
                </span>
                <div>
                  <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.daylightLab.recommendationTitle}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink)]">
                    {lang === 'vi' ? daylight.recommendationVi : daylight.recommendationEn}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM SPLIT 12-COL BENTO: 02 NKBA Kitchen Triangle (6) + 03 Sabine RT60 Acoustics (6) */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* MODULE 02: NKBA Kitchen Work-Triangle Ergonomics Validator */}
          <div
            className="flex flex-col justify-between rounded-2xl border p-5 sm:p-6 lg:col-span-6"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[var(--walnut)]">
                    <TriangleRulerIcon className="h-4 w-4" />
                    <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase">
                      02 · {t.daylightLab.moduleNkbaTitle}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.daylightLab.moduleNkbaSub}</p>
                </div>

                <span
                  className="font-mono-tech shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                  data-testid="nkba-verdict"
                  style={
                    kitchen.isPass
                      ? { backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage)', color: 'var(--sage)' }
                      : {
                          backgroundColor: 'var(--terracotta-soft)',
                          borderColor: 'var(--terracotta)',
                          color: 'var(--terracotta)',
                        }
                  }
                >
                  {kitchen.verdict}
                </span>
              </div>

              {/* 4 NKBA Architectural Presets */}
              <div className="mt-4">
                <p className="font-mono-tech mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                  {t.daylightLab.nkbaPresetsLabel}
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {NKBA_KITCHEN_PRESETS.map((preset) => {
                    const active = activeNkbaPreset === preset.id;
                    const isViolationPreset = preset.id === 'broken-corridor-violation';
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectNkbaPreset(preset.id)}
                        data-nkba-preset={preset.id}
                        aria-pressed={active}
                        className="rounded-xl border px-3 py-2 text-left transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: isViolationPreset ? 'var(--terracotta-soft)' : 'var(--walnut-soft)',
                                borderColor: isViolationPreset ? 'var(--terracotta)' : 'var(--walnut)',
                                color: 'var(--ink)',
                              }
                            : {
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border)',
                                color: 'var(--ink-muted)',
                              }
                        }
                      >
                        <span className="block text-[11px] font-semibold text-[var(--ink)]">
                          {lang === 'vi' ? preset.nameVi : preset.nameEn}
                        </span>
                        <span className="mt-0.5 block text-[10px] leading-snug text-[var(--ink-muted)]">
                          {lang === 'vi' ? preset.descriptionVi : preset.descriptionEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive SVG Work-Triangle Diagram */}
              <div
                className="mt-4 overflow-hidden rounded-xl border"
                style={{ backgroundColor: 'var(--canvas-bg)', borderColor: 'var(--border)' }}
              >
                <svg
                  viewBox="0 0 380 196"
                  className="block w-full"
                  role="img"
                  aria-label="NKBA Kitchen Work-Triangle Geometric Diagram"
                  data-testid="nkba-triangle-svg"
                >
                  {/* Subtle Fill */}
                  <polygon
                    points={`${triGeometry.sink.x},${triGeometry.sink.y} ${triGeometry.cooktop.x},${triGeometry.cooktop.y} ${triGeometry.fridge.x},${triGeometry.fridge.y}`}
                    fill={kitchen.isPass ? 'var(--sage)' : 'var(--terracotta)'}
                    fillOpacity="0.09"
                  />

                  {/* Island Obstruction Block when toggled */}
                  {kitchen.islandObstruction && (
                    <g>
                      <rect
                        x={triGeometry.centroid.x - 42}
                        y={triGeometry.centroid.y - 16}
                        width="84"
                        height="32"
                        rx="4"
                        fill="var(--terracotta)"
                        fillOpacity="0.22"
                        stroke="var(--terracotta)"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      <text
                        x={triGeometry.centroid.x}
                        y={triGeometry.centroid.y + 3}
                        textAnchor="middle"
                        fill="var(--terracotta)"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        ISLAND +{kitchen.islandEncroachmentCm}CM
                      </text>
                    </g>
                  )}

                  {/* 3 Legs */}
                  {[
                    { p1: triGeometry.sink, p2: triGeometry.cooktop, leg: kitchen.legs[0]!, dy: 14, dx: 0 },
                    { p1: triGeometry.cooktop, p2: triGeometry.fridge, leg: kitchen.legs[1]!, dy: -4, dx: 18 },
                    { p1: triGeometry.fridge, p2: triGeometry.sink, leg: kitchen.legs[2]!, dy: -4, dx: -18 },
                  ].map((edge) => {
                    const mx = (edge.p1.x + edge.p2.x) / 2 + edge.dx;
                    const my = (edge.p1.y + edge.p2.y) / 2 + edge.dy;
                    const strokeColor = edge.leg.pass ? 'var(--sage)' : 'var(--terracotta)';
                    return (
                      <g key={edge.leg.id}>
                        <line
                          x1={edge.p1.x}
                          y1={edge.p1.y}
                          x2={edge.p2.x}
                          y2={edge.p2.y}
                          stroke={strokeColor}
                          strokeWidth="2.4"
                          strokeDasharray={edge.leg.pass ? undefined : '6 4'}
                        />
                        <rect
                          x={mx - 26}
                          y={my - 9}
                          width="52"
                          height="16"
                          rx="8"
                          fill="var(--surface)"
                          stroke={strokeColor}
                          strokeWidth="1"
                        />
                        <text
                          x={mx}
                          y={my + 2}
                          textAnchor="middle"
                          fill={strokeColor}
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="700"
                        >
                          {edge.leg.lengthM.toFixed(2)}m
                        </text>
                      </g>
                    );
                  })}

                  {/* Appliance Nodes */}
                  {[
                    { pt: triGeometry.sink, code: 'SINK', labelY: 22 },
                    { pt: triGeometry.cooktop, code: 'COOKTOP', labelY: 22 },
                    { pt: triGeometry.fridge, code: 'FRIDGE', labelY: -14 },
                  ].map((node) => (
                    <g key={node.code}>
                      <circle
                        cx={node.pt.x}
                        cy={node.pt.y}
                        r="8"
                        fill="var(--surface)"
                        stroke="var(--ink)"
                        strokeWidth="2"
                      />
                      <circle cx={node.pt.x} cy={node.pt.y} r="3" fill="var(--walnut)" />
                      <text
                        x={node.pt.x}
                        y={node.pt.y + node.labelY}
                        textAnchor="middle"
                        fill="var(--ink)"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {node.code}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              {/* 3 Leg Sliders with Exact Delta Badges */}
              <div className="mt-4 space-y-3">
                {[
                  {
                    key: 'sinkToCooktopM' as const,
                    audit: kitchen.legs[0]!,
                    val: kitchenInput.sinkToCooktopM,
                  },
                  {
                    key: 'cooktopToFridgeM' as const,
                    audit: kitchen.legs[1]!,
                    val: kitchenInput.cooktopToFridgeM,
                  },
                  {
                    key: 'fridgeToSinkM' as const,
                    audit: kitchen.legs[2]!,
                    val: kitchenInput.fridgeToSinkM,
                  },
                ].map(({ key, audit, val }) => (
                  <div key={key}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                      <label htmlFor={`nkba-${key}`} className="font-medium text-[var(--ink)]">
                        {lang === 'vi' ? audit.labelVi : audit.labelEn}
                      </label>
                      <div className="flex items-center gap-2 font-mono-tech text-[11px]">
                        <span className="font-semibold text-[var(--ink)]">
                          {audit.lengthM.toFixed(2)}m{' '}
                          <span className="text-[10px] font-normal text-[var(--ink-faint)]">
                            ({audit.lengthFt.toFixed(1)}ft)
                          </span>
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={
                            audit.pass
                              ? { backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }
                              : { backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }
                          }
                        >
                          {audit.pass
                            ? 'PASS'
                            : `${audit.deltaM > 0 ? '+' : ''}${audit.deltaM.toFixed(2)}m`}
                        </span>
                      </div>
                    </div>
                    <input
                      id={`nkba-${key}`}
                      type="range"
                      min={0.7}
                      max={4.2}
                      step={0.05}
                      value={val}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        setKitchenInput((prev) => ({ ...prev, [key]: nextVal }));
                        setActiveNkbaPreset('custom');
                        setOptimizedFlash(false);
                      }}
                      className="atelier-range"
                    />
                  </div>
                ))}
              </div>

              {/* Perimeter Band Bar + Island Obstruction Toggle */}
              <div
                className="mt-4 space-y-3 rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--ink-muted)]">{t.daylightLab.nkbaPerimeterLabel}</span>
                    <span
                      className="font-mono-tech font-bold"
                      data-testid="nkba-perimeter-value"
                      style={{ color: kitchen.perimeterPass ? 'var(--sage)' : 'var(--terracotta)' }}
                    >
                      {kitchen.perimeterM.toFixed(2)}m ({kitchen.perimeterFt.toFixed(1)} ft)
                      {!kitchen.perimeterPass &&
                        ` [${kitchen.perimeterDeltaM > 0 ? '+' : ''}${kitchen.perimeterDeltaM.toFixed(2)}m]`}
                    </span>
                  </div>
                  <div className="relative mt-2 h-2.5 w-full overflow-hidden rounded-full bg-black/10">
                    <div
                      className="absolute inset-y-0 rounded-full"
                      style={{
                        left: `${perimeterSafeStartPct}%`,
                        width: `${perimeterSafeWidthPct}%`,
                        backgroundColor: 'var(--sage-soft)',
                        border: '1px solid var(--sage)',
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-2 -translate-x-1/2 rounded-full"
                      style={{
                        left: `${perimeterBarPct}%`,
                        backgroundColor: kitchen.perimeterPass ? 'var(--sage)' : 'var(--terracotta)',
                      }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-mono-tech text-[9.5px] text-[var(--ink-faint)]">
                    <span>MIN {NKBA_MIN_PERIMETER_M.toFixed(1)}m (13ft)</span>
                    <span>MAX {NKBA_MAX_PERIMETER_M.toFixed(1)}m (26ft)</span>
                  </div>
                </div>

                {/* Island Obstruction Toggle */}
                <div
                  className="flex items-center justify-between gap-3 border-t pt-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div>
                    <p className="text-xs font-semibold text-[var(--ink)]">{t.daylightLab.nkbaIslandLabel}</p>
                    <p className="text-[10px] text-[var(--ink-muted)]">{t.daylightLab.nkbaIslandHint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={kitchen.islandObstruction}
                    data-testid="nkba-island-toggle"
                    onClick={() => {
                      setKitchenInput((prev) => {
                        const nextBlocked = !kitchen.islandObstruction;
                        return {
                          ...prev,
                          islandObstruction: nextBlocked,
                          islandEncroachmentCm: nextBlocked ? 48 : 0,
                        };
                      });
                      setActiveNkbaPreset('custom');
                      setOptimizedFlash(false);
                    }}
                    className="font-mono-tech shrink-0 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider transition-all"
                    style={
                      kitchen.islandObstruction
                        ? {
                            backgroundColor: 'var(--terracotta-soft)',
                            borderColor: 'var(--terracotta)',
                            color: 'var(--terracotta)',
                          }
                        : {
                            backgroundColor: 'var(--sage-soft)',
                            borderColor: 'var(--sage)',
                            color: 'var(--sage)',
                          }
                    }
                  >
                    {kitchen.islandObstruction
                      ? `BLOCKED (${kitchen.islandEncroachmentCm}cm > ${NKBA_MAX_ENCROACHMENT_CM}cm)`
                      : 'CLEAR (0cm)'}
                  </button>
                </div>
              </div>
            </div>

            {/* 1-Click Auto-Optimize Button */}
            <div className="mt-4">
              <p className="mb-2.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                {lang === 'vi' ? kitchen.summaryVi : kitchen.summaryEn}
              </p>
              <button
                type="button"
                onClick={handleAutoOptimizeNkba}
                data-testid="nkba-auto-optimize-btn"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-ink)',
                }}
              >
                <SparkOptimizeIcon className="h-4 w-4" />
                <span>{t.daylightLab.nkbaAutoOptimizeBtn}</span>
              </button>
              {optimizedFlash && (
                <p
                  className="mt-2 rounded-xl px-3 py-1.5 text-center text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  data-testid="nkba-optimized-notice"
                >
                  {t.daylightLab.nkbaOptimizedNotice}
                </p>
              )}
              <p className="font-mono-tech mt-2 text-center text-[10px] text-[var(--ink-faint)]">
                {t.daylightLab.nkbaRuleLegend} ({NKBA_MIN_LEG_M}–{NKBA_MAX_LEG_M}m)
              </p>
            </div>
          </div>

          {/* MODULE 03: Sabine Acoustic Comfort (RT60) */}
          <div
            className="flex flex-col justify-between rounded-2xl border p-5 sm:p-6 lg:col-span-6"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[var(--walnut)]">
                    <SoundWaveIcon className="h-4 w-4" />
                    <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase">
                      03 · {t.daylightLab.moduleSabineTitle}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.daylightLab.moduleSabineSub}</p>
                </div>

                <span
                  className="font-mono-tech shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
                  style={sabineBadgeStyle}
                  data-testid="sabine-verdict"
                >
                  {acoustics.verdict}
                </span>
              </div>

              {/* Big Tabular RT60 Hero Readout Strip */}
              <div
                className="mt-4 grid grid-cols-3 gap-2 rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div>
                  <p className="font-mono-tech text-[10px] uppercase text-[var(--ink-faint)]">RT60 Decay</p>
                  <p
                    className="font-mono-tech mt-0.5 whitespace-nowrap text-xl font-bold text-[var(--ink)] sm:text-2xl"
                    data-testid="sabine-rt60-value"
                  >
                    {acoustics.rt60Seconds.toFixed(2)}s
                  </p>
                </div>
                <div className="border-l pl-2.5 sm:pl-3" style={{ borderColor: 'var(--border)' }}>
                  <p className="font-mono-tech text-[10px] uppercase text-[var(--ink-faint)]">Volume (V)</p>
                  <p className="font-mono-tech mt-0.5 whitespace-nowrap text-sm font-semibold text-[var(--ink)] sm:text-lg">
                    {acoustics.roomVolumeM3.toFixed(1)} m³
                  </p>
                </div>
                <div className="border-l pl-2.5 sm:pl-3" style={{ borderColor: 'var(--border)' }}>
                  <p className="font-mono-tech text-[10px] uppercase text-[var(--ink-faint)]">Absorption</p>
                  <p className="font-mono-tech mt-0.5 whitespace-nowrap text-sm font-semibold text-[var(--walnut)] sm:text-lg">
                    {acoustics.totalAbsorptionSabins.toFixed(1)} m²
                  </p>
                </div>
              </div>

              {/* Sabine RT60 Logarithmic Decay Curve SVG */}
              <div
                className="mt-4 overflow-hidden rounded-xl border"
                style={{ backgroundColor: 'var(--canvas-bg)', borderColor: 'var(--border)' }}
              >
                <svg
                  viewBox="0 0 380 134"
                  className="block w-full"
                  role="img"
                  aria-label="Sabine RT60 Reverberation Decay Curve"
                  data-testid="sabine-decay-svg"
                >
                  {/* Shaded Scandinavian Calm Band (0.35s - 0.55s) */}
                  <rect
                    x={calmX1}
                    y={chartT}
                    width={calmX2 - calmX1}
                    height={chartH}
                    fill="var(--sage)"
                    fillOpacity="0.16"
                  />
                  <line x1={calmX1} y1={chartT} x2={calmX1} y2={chartB} stroke="var(--sage)" strokeWidth="1" strokeDasharray="3 3" />
                  <line x1={calmX2} y1={chartT} x2={calmX2} y2={chartB} stroke="var(--sage)" strokeWidth="1" strokeDasharray="3 3" />

                  {/* Target Band Label */}
                  <text
                    x={(calmX1 + calmX2) / 2}
                    y={chartT + 12}
                    textAnchor="middle"
                    fill="var(--sage)"
                    fontSize="8"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    CALM BAND
                  </text>

                  {/* Axes */}
                  <line x1={chartL} y1={chartT} x2={chartL} y2={chartB} stroke="var(--border-strong)" strokeWidth="1.2" />
                  <line x1={chartL} y1={chartB} x2={chartR} y2={chartB} stroke="var(--border-strong)" strokeWidth="1.2" />

                  {/* Y-axis dB labels */}
                  <text x={chartL - 6} y={chartT + 4} textAnchor="end" fill="var(--ink-faint)" fontSize="8.5" fontFamily="JetBrains Mono, monospace">0dB</text>
                  <text x={chartL - 6} y={(chartT + chartB) / 2 + 3} textAnchor="end" fill="var(--ink-faint)" fontSize="8.5" fontFamily="JetBrains Mono, monospace">-30</text>
                  <text x={chartL - 6} y={chartB + 3} textAnchor="end" fill="var(--ink-faint)" fontSize="8.5" fontFamily="JetBrains Mono, monospace">-60</text>

                  {/* X-axis second ticks */}
                  {[0, 0.35, 0.55, 1.0, 1.5].map((sec) => {
                    const tx = timeToX(sec);
                    return (
                      <g key={sec}>
                        <line x1={tx} y1={chartB} x2={tx} y2={chartB + 4} stroke="var(--border-strong)" strokeWidth="1" />
                        <text
                          x={tx}
                          y={chartB + 15}
                          textAnchor="middle"
                          fill={sec === 0.35 || sec === 0.55 ? 'var(--sage)' : 'var(--ink-faint)'}
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={sec === 0.35 || sec === 0.55 ? '700' : '400'}
                        >
                          {sec.toFixed(sec === 0 || sec === 1 || sec === 1.5 ? 1 : 2)}s
                        </text>
                      </g>
                    );
                  })}

                  {/* Reverberation Decay Curve Line */}
                  <line
                    x1={chartL}
                    y1={chartT}
                    x2={decayEndX}
                    y2={decayEndY}
                    stroke={acoustics.inTargetBand ? 'var(--sage)' : acoustics.verdict === 'Over-Damped' ? 'var(--walnut)' : 'var(--terracotta)'}
                    strokeWidth="2.5"
                  />
                  <circle
                    cx={decayEndX}
                    cy={decayEndY}
                    r="5"
                    fill={acoustics.inTargetBand ? 'var(--sage)' : acoustics.verdict === 'Over-Damped' ? 'var(--walnut)' : 'var(--terracotta)'}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  />

                  {/* Equation Annotation */}
                  <text
                    x={chartR - 4}
                    y={chartT + 12}
                    textAnchor="end"
                    fill="var(--ink-muted)"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {t.daylightLab.sabineFormulaLabel}
                  </text>
                </svg>
              </div>

              {/* 4 Material Absorption Mix Sliders */}
              <div className="mt-4 space-y-3">
                {[
                  {
                    key: 'oakSlatsWallPct' as const,
                    label: t.daylightLab.sabineOakSlats,
                    alpha: 'α = 0.68',
                    max: 80,
                    val: acousticsMix.oakSlatsWallPct,
                    testId: 'sabine-oak-slats-slider',
                  },
                  {
                    key: 'boucleDraperyPct' as const,
                    label: t.daylightLab.sabineBoucleDrapery,
                    alpha: 'α = 0.55',
                    max: 100,
                    val: acousticsMix.boucleDraperyPct,
                    testId: 'sabine-drapery-slider',
                  },
                  {
                    key: 'woolRugFloorPct' as const,
                    label: t.daylightLab.sabineWoolRug,
                    alpha: 'α = 0.42',
                    max: 85,
                    val: acousticsMix.woolRugFloorPct,
                    testId: 'sabine-wool-rug-slider',
                  },
                  {
                    key: 'exposedMicrocementPct' as const,
                    label: t.daylightLab.sabineMicrocement,
                    alpha: 'α = 0.03',
                    max: 100,
                    val: acousticsMix.exposedMicrocementPct,
                    testId: 'sabine-microcement-slider',
                  },
                ].map((ctrl) => (
                  <div key={ctrl.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <label htmlFor={ctrl.testId} className="font-medium text-[var(--ink)]">
                        {ctrl.label}{' '}
                        <span className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                          ({ctrl.alpha})
                        </span>
                      </label>
                      <span className="font-mono-tech font-semibold text-[var(--walnut)]">
                        {ctrl.val}%
                      </span>
                    </div>
                    <input
                      id={ctrl.testId}
                      type="range"
                      min={0}
                      max={ctrl.max}
                      step={5}
                      value={ctrl.val}
                      data-testid={ctrl.testId}
                      onChange={(e) =>
                        setAcousticsMix((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                      }
                      className="atelier-range"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Absorption Breakdown + Recommendation */}
            <div className="mt-4 space-y-3">
              <div
                className="rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="font-mono-tech mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-faint)]">
                  {t.daylightLab.sabineBreakdownTitle}
                </p>
                <div className="space-y-2">
                  {acoustics.contributions.map((item) => (
                    <div key={item.id}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--ink-muted)]">
                          {lang === 'vi' ? item.labelVi : item.labelEn}
                        </span>
                        <span className="font-mono-tech text-[10.5px] font-semibold text-[var(--ink)]">
                          {item.sabinsM2.toFixed(1)} Sabins ({item.sharePct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.min(100, item.sharePct)}%`,
                            backgroundColor:
                              item.id === 'exposedMicrocement' ? 'var(--terracotta)' : 'var(--walnut)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                {lang === 'vi' ? acoustics.recommendationVi : acoustics.recommendationEn}
              </p>
              <p className="font-mono-tech text-center text-[10px] text-[var(--ink-faint)]">
                {t.daylightLab.sabineTargetBandLabel}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
