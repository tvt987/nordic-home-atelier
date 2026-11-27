import { useEffect, useMemo, useState } from 'react';
import {
  applyKelvinTintToHex,
  computeCircadianKelvinProfile,
  getSurfaceOptionsByCategory,
  getTierBenchmarks,
  MATERIAL_TIERS,
  MAX_KELVIN,
  MIN_KELVIN,
  solveTargetBudgetAutoFit,
  SURFACE_CATEGORIES,
  type MaterialSpecEvaluation,
  type MaterialTierId,
  type SurfaceCategoryId,
  type SurfaceTierSelection,
} from '../engines/materialOptimizerEngine';
import { formatCurrency, type CurrencyCode } from '../engines/pricing';
import type { Language, Translations } from '../i18n/translations';
import {
  CheckIcon,
  ClockLeadIcon,
  LampBulbIcon,
  LeafIcon,
  TargetSolverIcon,
} from './Icons';

export interface MaterialTradeoffLabProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  roomAreaM2: number;
  selection: SurfaceTierSelection;
  onChangeSelection: (next: SurfaceTierSelection) => void;
  evaluation: MaterialSpecEvaluation;
  kelvin: number;
  onChangeKelvin: (nextKelvin: number) => void;
  includeInBoq: boolean;
  onToggleIncludeInBoq: () => void;
}

const SURFACE_BAR_COLORS: Record<SurfaceCategoryId, string> = {
  flooring: '#7c5335',
  millwork: '#5e3d26',
  countertop: '#a98e68',
  acousticWall: '#4d6b53',
};

export function MaterialTradeoffLab({
  t,
  lang,
  currency,
  roomAreaM2,
  selection,
  onChangeSelection,
  evaluation,
  kelvin,
  onChangeKelvin,
  includeInBoq,
  onToggleIncludeInBoq,
}: MaterialTradeoffLabProps) {
  const benchmarks = useMemo(() => getTierBenchmarks(roomAreaM2), [roomAreaM2]);

  const sliderMinVnd = Math.max(
    40_000_000,
    Math.floor((benchmarks.essential.totalCostVnd * 0.85) / 5_000_000) * 5_000_000
  );
  const sliderMaxVnd =
    Math.ceil((benchmarks.collector.totalCostVnd * 1.08) / 5_000_000) * 5_000_000;
  const defaultMidBudgetVnd =
    Math.round(((benchmarks.essential.totalCostVnd + benchmarks.atelier.totalCostVnd) / 2) / 5_000_000) *
    5_000_000;

  const [targetBudgetVnd, setTargetBudgetVnd] = useState<number>(defaultMidBudgetVnd);
  const [appliedFlash, setAppliedFlash] = useState(false);

  // Re-clamp budget slider smoothly when active room area changes
  useEffect(() => {
    setTargetBudgetVnd((prev) => {
      if (prev < sliderMinVnd || prev > sliderMaxVnd) {
        return defaultMidBudgetVnd;
      }
      return prev;
    });
  }, [sliderMinVnd, sliderMaxVnd, defaultMidBudgetVnd]);

  const kelvinProfile = useMemo(() => computeCircadianKelvinProfile(kelvin), [kelvin]);

  const autoFitPreview = useMemo(
    () => solveTargetBudgetAutoFit(targetBudgetVnd, roomAreaM2, selection),
    [targetBudgetVnd, roomAreaM2, selection]
  );

  const handleSelectTier = (surfaceId: SurfaceCategoryId, tier: MaterialTierId) => {
    onChangeSelection({
      ...selection,
      [surfaceId]: tier,
    });
  };

  const handleApplyAutoFit = () => {
    onChangeSelection(autoFitPreview.recommendedSelection);
    if (!includeInBoq) {
      onToggleIncludeInBoq();
    }
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 3200);
  };

  // Resolve live Kelvin-tinted swatch hexes for architectural elevation preview
  const bySurface = useMemo(() => {
    const map = new Map(evaluation.lines.map((line) => [line.surfaceId, line]));
    return {
      flooring: map.get('flooring')!,
      millwork: map.get('millwork')!,
      countertop: map.get('countertop')!,
      acousticWall: map.get('acousticWall')!,
    };
  }, [evaluation.lines]);

  const tintedWallHex = applyKelvinTintToHex(bySurface.acousticWall.option.swatchHex, kelvin);
  const tintedWallAccent = applyKelvinTintToHex(bySurface.acousticWall.option.accentHex, kelvin);
  const tintedMillworkHex = applyKelvinTintToHex(bySurface.millwork.option.swatchHex, kelvin);
  const tintedMillworkAccent = applyKelvinTintToHex(bySurface.millwork.option.accentHex, kelvin);
  const tintedStoneHex = applyKelvinTintToHex(bySurface.countertop.option.swatchHex, kelvin);
  const tintedStoneAccent = applyKelvinTintToHex(bySurface.countertop.option.accentHex, kelvin);
  const tintedFloorHex = applyKelvinTintToHex(bySurface.flooring.option.swatchHex, kelvin);
  const tintedFloorAccent = applyKelvinTintToHex(bySurface.flooring.option.accentHex, kelvin);

  // Pareto SVG coordinate transforms
  const paretoMinCost = benchmarks.essential.totalCostVnd * 0.85;
  const paretoMaxCost = Math.max(benchmarks.collector.totalCostVnd * 1.08, targetBudgetVnd * 1.04);
  const paretoMinCarbon = benchmarks.essential.totalCarbonKgCo2e * 0.8;
  const paretoMaxCarbon = benchmarks.collector.totalCarbonKgCo2e * 1.12;

  const mapCostToX = (costVnd: number) => {
    const padL = 44;
    const width = 296;
    const ratio = (costVnd - paretoMinCost) / Math.max(1, paretoMaxCost - paretoMinCost);
    return padL + Math.max(0, Math.min(1, ratio)) * width;
  };

  const mapCarbonToY = (carbonKg: number) => {
    const padT = 18;
    const height = 148;
    const ratio = (carbonKg - paretoMinCarbon) / Math.max(1, paretoMaxCarbon - paretoMinCarbon);
    return padT + height - Math.max(0, Math.min(1, ratio)) * height;
  };

  const pEssential = {
    x: mapCostToX(benchmarks.essential.totalCostVnd),
    y: mapCarbonToY(benchmarks.essential.totalCarbonKgCo2e),
  };
  const pAtelier = {
    x: mapCostToX(benchmarks.atelier.totalCostVnd),
    y: mapCarbonToY(benchmarks.atelier.totalCarbonKgCo2e),
  };
  const pCollector = {
    x: mapCostToX(benchmarks.collector.totalCostVnd),
    y: mapCarbonToY(benchmarks.collector.totalCarbonKgCo2e),
  };
  const pCurrent = {
    x: mapCostToX(evaluation.totalCostVnd),
    y: mapCarbonToY(evaluation.totalCarbonKgCo2e),
  };
  const budgetLineX = mapCostToX(targetBudgetVnd);

  return (
    <section
      id="tradeoff"
      className="no-print border-b py-16 sm:py-20"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header + Room Scale & BOQ Sync Toggle */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
              {t.tradeoff.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.01em] sm:text-4xl lg:text-[42px]">
              {t.tradeoff.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              {t.tradeoff.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] uppercase tracking-wider"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--walnut)' }} />
              <span>
                {t.tradeoff.areaBadgePrefix}: {evaluation.roomAreaM2.toFixed(1)} m²
              </span>
            </span>

            <button
              type="button"
              onClick={onToggleIncludeInBoq}
              data-testid="toggle-include-surfaces"
              className="font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider transition-all"
              style={
                includeInBoq
                  ? {
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage)',
                      color: 'var(--sage)',
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink-muted)',
                    }
              }
            >
              <CheckIcon className="h-3.5 w-3.5" />
              <span>{includeInBoq ? t.tradeoff.includedStatus : t.tradeoff.excludedStatus}</span>
            </button>
          </div>
        </div>

        {/* 5-Metric Turnkey Specification Telemetry Strip */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
              {t.tradeoff.metricSurfaceTotal}
            </p>
            <p
              className="font-mono-tech mt-1.5 text-base font-bold text-[var(--ink)] sm:text-lg"
              data-testid="tradeoff-surface-total"
            >
              {formatCurrency(evaluation.totalCostVnd, currency, lang)}
            </p>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
              {t.tradeoff.metricCostPerM2}
            </p>
            <p
              className="font-mono-tech mt-1.5 text-base font-bold text-[var(--walnut)] sm:text-lg"
              data-testid="tradeoff-cost-per-m2"
            >
              {formatCurrency(evaluation.costPerM2Vnd, currency, lang)}/m²
            </p>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-[var(--sage)]">
              <LeafIcon className="h-3.5 w-3.5" />
              <p className="font-mono-tech text-[10px] uppercase tracking-wider">
                {t.tradeoff.metricEmbodiedCarbon}
              </p>
            </div>
            <p
              className="font-mono-tech mt-1.5 text-base font-bold text-[var(--sage)] sm:text-lg"
              data-testid="tradeoff-total-carbon"
            >
              {evaluation.totalCarbonKgCo2e.toLocaleString('en-US')} kg CO₂e
            </p>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-1.5 text-[var(--ink-faint)]">
              <ClockLeadIcon className="h-3.5 w-3.5" />
              <p className="font-mono-tech text-[10px] uppercase tracking-wider">
                {t.tradeoff.metricLeadTime}
              </p>
            </div>
            <p
              className="font-mono-tech mt-1.5 text-base font-bold text-[var(--ink)] sm:text-lg"
              data-testid="tradeoff-lead-weeks"
            >
              {evaluation.leadTimeCriticalPathWeeks} {t.tradeoff.weeksUnit}
            </p>
          </div>

          <div
            className="col-span-2 rounded-2xl border p-4 sm:col-span-1"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
              {t.tradeoff.metricDurability}
            </p>
            <p
              className="font-mono-tech mt-1.5 text-base font-bold text-[var(--ink)] sm:text-lg"
              data-testid="tradeoff-durability"
            >
              {evaluation.durabilityRating.toFixed(1)} / 10
            </p>
          </div>
        </div>

        {/* Main 12-Col Workbench: 4 Surface Tier Selectors (Left 7) + Kelvin Tuner & Budget Auto-Fit Solver (Right 5) */}
        <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT 7 COLS: 4 Interior Surfaces x 3 Scandinavian Tiers */}
          <div className="space-y-4 lg:col-span-7">
            <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
              01 · {t.tradeoff.tierHeading}
            </h3>

            {SURFACE_CATEGORIES.map((category) => {
              const options = getSurfaceOptionsByCategory(category.id);
              const activeLine = evaluation.lines.find((l) => l.surfaceId === category.id)!;
              const activeTinted = applyKelvinTintToHex(activeLine.option.swatchHex, kelvin);

              return (
                <div
                  key={category.id}
                  className="rounded-2xl border p-4"
                  style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="h-10 w-10 shrink-0 rounded-xl border transition-colors duration-200"
                        style={{
                          backgroundColor: activeTinted,
                          borderColor: 'var(--border-strong)',
                        }}
                        aria-hidden="true"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tech text-[10px] font-semibold text-[var(--walnut)]">
                            {category.code}
                          </span>
                          <h4 className="text-sm font-semibold">
                            {lang === 'vi' ? category.nameVi : category.nameEn}
                          </h4>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {activeLine.effectiveAreaM2.toFixed(1)} m² ·{' '}
                          {lang === 'vi' ? category.scopeNoteVi : category.scopeNoteEn}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-mono-tech text-sm font-semibold text-[var(--ink)]">
                        {formatCurrency(activeLine.costVnd, currency, lang)}
                      </p>
                      <p className="font-mono-tech text-[10px] text-[var(--sage)]">
                        {activeLine.embodiedCarbonKgCo2e} kg CO₂e · {activeLine.leadTimeWeeks}w
                      </p>
                    </div>
                  </div>

                  {/* 3 Material Tier Buttons */}
                  <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {MATERIAL_TIERS.map((tierMeta) => {
                      const opt = options.find((o) => o.tier === tierMeta.id)!;
                      const selected = selection[category.id] === tierMeta.id;
                      const swatchUnderKelvin = applyKelvinTintToHex(opt.swatchHex, kelvin);

                      return (
                        <button
                          key={tierMeta.id}
                          type="button"
                          onClick={() => handleSelectTier(category.id, tierMeta.id)}
                          data-surface-tier={`${category.id}:${tierMeta.id}`}
                          aria-pressed={selected}
                          className="flex flex-col justify-between rounded-xl border p-2.5 text-left transition-all"
                          style={{
                            backgroundColor: selected ? 'var(--walnut-soft)' : 'var(--bg)',
                            borderColor: selected ? 'var(--walnut)' : 'var(--border)',
                            boxShadow: selected ? '0 0 0 1px var(--walnut)' : 'none',
                          }}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--walnut)]">
                              {lang === 'vi' ? tierMeta.badgeVi : tierMeta.badgeEn}
                            </span>
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border transition-colors duration-200"
                              style={{
                                backgroundColor: swatchUnderKelvin,
                                borderColor: 'var(--border-strong)',
                              }}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1.5 text-xs font-semibold leading-snug text-[var(--ink)]">
                            {lang === 'vi' ? opt.nameVi : opt.nameEn}
                          </p>
                          <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--ink-muted)]">
                            {lang === 'vi' ? opt.specNoteVi : opt.specNoteEn}
                          </p>
                          <div className="mt-2 flex items-center justify-between border-t pt-1.5 font-mono-tech text-[10px]" style={{ borderColor: 'var(--border)' }}>
                            <span className="font-semibold text-[var(--ink)]">
                              {formatCurrency(opt.costPerM2Vnd, currency, lang)}/m²
                            </span>
                            <span className="text-[var(--ink-faint)]">
                              {opt.durabilityRating.toFixed(1)}/10
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* RIGHT 5 COLS: Circadian Kelvin Tuner + Target Budget Auto-Fit Solver */}
          <div className="space-y-5 lg:col-span-5">
            {/* 02 · Circadian Lighting Kelvin Tuner */}
            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[var(--walnut)]">
                    <LampBulbIcon className="h-4 w-4" />
                    <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase">
                      02 · {t.tradeoff.kelvinTitle}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.tradeoff.kelvinSubtitle}</p>
                </div>
                <span
                  className="font-mono-tech shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold"
                  style={{
                    backgroundColor: kelvinProfile.tintHex,
                    borderColor: 'var(--border-strong)',
                    color: '#1c1917',
                  }}
                  data-testid="kelvin-readout"
                >
                  {kelvinProfile.kelvin}K
                </span>
              </div>

              {/* Real-Time Architectural Elevation Swatch Preview under Active Kelvin */}
              <div className="mt-4 overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                <svg
                  viewBox="0 0 360 176"
                  className="block w-full"
                  role="img"
                  aria-label={`${t.tradeoff.swatchPreviewTitle} at ${kelvinProfile.kelvin}K`}
                  data-testid="kelvin-room-preview"
                >
                  <defs>
                    <radialGradient id="atelierPendantCone" cx="50%" cy="10%" r="72%">
                      <stop offset="0%" stopColor={kelvinProfile.tintHex} stopOpacity="0.62" />
                      <stop offset="55%" stopColor={kelvinProfile.tintHex} stopOpacity="0.22" />
                      <stop offset="100%" stopColor={kelvinProfile.tintHex} stopOpacity="0.02" />
                    </radialGradient>
                  </defs>

                  {/* Acoustic Wall Finish */}
                  <rect x="0" y="0" width="360" height="122" fill={tintedWallHex} />
                  {selection.acousticWall === 'collector' && (
                    <g stroke={tintedWallAccent} strokeWidth="2" strokeOpacity="0.55">
                      {Array.from({ length: 24 }, (_, idx) => (
                        <line key={idx} x1={12 + idx * 14.5} y1="0" x2={12 + idx * 14.5} y2="122" />
                      ))}
                    </g>
                  )}

                  {/* Architectural Flooring Plane */}
                  <rect x="0" y="122" width="360" height="54" fill={tintedFloorHex} />
                  <line x1="0" y1="122" x2="360" y2="122" stroke="#1c1917" strokeOpacity="0.22" strokeWidth="1" />
                  <g stroke={tintedFloorAccent} strokeWidth="1" strokeOpacity="0.55">
                    <line x1="0" y1="138" x2="360" y2="138" />
                    <line x1="0" y1="156" x2="360" y2="156" />
                    <line x1="72" y1="122" x2="54" y2="176" />
                    <line x1="168" y1="122" x2="162" y2="176" />
                    <line x1="264" y1="122" x2="274" y2="176" />
                  </g>

                  {/* Millwork / Cabinetry Elevation */}
                  <rect
                    x="32"
                    y="62"
                    width="196"
                    height="60"
                    rx="2"
                    fill={tintedMillworkHex}
                    stroke={tintedMillworkAccent}
                    strokeWidth="1.2"
                  />
                  <line x1="97" y1="62" x2="97" y2="122" stroke={tintedMillworkAccent} strokeWidth="1" />
                  <line x1="162" y1="62" x2="162" y2="122" stroke={tintedMillworkAccent} strokeWidth="1" />
                  {selection.millwork === 'collector' && (
                    <g stroke={tintedMillworkAccent} strokeWidth="1.2" strokeOpacity="0.65">
                      {Array.from({ length: 18 }, (_, i) => (
                        <line key={i} x1={40 + i * 10} y1="66" x2={40 + i * 10} y2="118" />
                      ))}
                    </g>
                  )}

                  {/* Stone Countertop Monolith Slab */}
                  <rect
                    x="28"
                    y="54"
                    width="204"
                    height="10"
                    rx="1.5"
                    fill={tintedStoneHex}
                    stroke={tintedStoneAccent}
                    strokeWidth="1.1"
                  />
                  <path
                    d="M36 59 Q92 56 146 60 T224 58"
                    fill="none"
                    stroke={tintedStoneAccent}
                    strokeWidth="0.9"
                    strokeOpacity="0.7"
                  />

                  {/* Pendant Luminaire Silhouette */}
                  <line x1="286" y1="0" x2="286" y2="26" stroke="#2a2521" strokeWidth="1.2" />
                  <path d="M266 36 C268 25, 304 25, 306 36 Z" fill="#2a2521" />
                  <ellipse cx="286" cy="37" rx="16" ry="3.2" fill={kelvinProfile.tintHex} />

                  {/* Circadian Kelvin Light Wash Overlay */}
                  <rect x="0" y="0" width="360" height="176" fill="url(#atelierPendantCone)" />

                  {/* Embedded Spec Legend Pill */}
                  <rect x="10" y="10" width="166" height="22" rx="11" fill="#14120f" fillOpacity="0.72" />
                  <text
                    x="20"
                    y="24"
                    fill="#f6f3ee"
                    fontSize="9.5"
                    fontFamily="monospace"
                    fontWeight="600"
                  >
                    {kelvinProfile.kelvin}K · {lang === 'vi' ? kelvinProfile.labelVi : kelvinProfile.labelEn}
                  </text>
                </svg>
              </div>

              {/* Kelvin Continuous Slider */}
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-mono-tech text-[var(--ink-faint)]">2400K</span>
                  <span className="font-medium text-[var(--ink)]">
                    {lang === 'vi' ? kelvinProfile.labelVi : kelvinProfile.labelEn}
                  </span>
                  <span className="font-mono-tech text-[var(--ink-faint)]">4000K</span>
                </div>
                <input
                  type="range"
                  min={MIN_KELVIN}
                  max={MAX_KELVIN}
                  step={100}
                  value={kelvin}
                  onChange={(e) => onChangeKelvin(Number(e.target.value))}
                  aria-label="Circadian Lighting Kelvin Temperature"
                  data-testid="kelvin-slider"
                  className="atelier-range"
                />
              </div>

              {/* 3 Circadian Presets */}
              <div className="mt-3.5 grid grid-cols-3 gap-1.5">
                {[
                  { k: 2400, label: t.tradeoff.kelvinCandlelight },
                  { k: 3000, label: t.tradeoff.kelvinAtelier },
                  { k: 4000, label: t.tradeoff.kelvinDaylight },
                ].map((preset) => {
                  const active = Math.abs(kelvin - preset.k) <= 50;
                  return (
                    <button
                      key={preset.k}
                      type="button"
                      onClick={() => onChangeKelvin(preset.k)}
                      data-kelvin-preset={String(preset.k)}
                      className="rounded-full border px-2 py-1.5 text-[10px] font-semibold transition-all"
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
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                {lang === 'vi' ? kelvinProfile.moodNoteVi : kelvinProfile.moodNoteEn}
              </p>

              <div
                className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 font-mono-tech text-[11px]"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[var(--ink-faint)]">{t.tradeoff.criLabel}</span>
                  <span className="font-semibold text-[var(--ink)]">CRI {kelvinProfile.criRating}</span>
                </div>
                <div className="flex items-center justify-between border-l pl-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[var(--ink-faint)]">{t.tradeoff.melanopicLabel}</span>
                  <span className="font-semibold text-[var(--walnut)]">
                    {kelvinProfile.melanopicRatio.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* 03 · Target Budget Auto-Fit Solver */}
            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div className="flex items-center gap-1.5 text-[var(--walnut)]">
                <TargetSolverIcon className="h-4 w-4" />
                <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase">
                  03 · {t.tradeoff.solverTitle}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.tradeoff.solverSubtitle}</p>

              <div className="mt-4">
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs">
                  <label htmlFor="target-budget-range" className="text-[var(--ink-muted)]">
                    {t.tradeoff.targetBudgetLabel}
                  </label>
                  <span
                    className="font-mono-tech text-sm font-bold text-[var(--walnut)]"
                    data-testid="target-budget-display"
                  >
                    {formatCurrency(targetBudgetVnd, currency, lang)}
                  </span>
                </div>
                <input
                  id="target-budget-range"
                  type="range"
                  min={sliderMinVnd}
                  max={sliderMaxVnd}
                  step={5_000_000}
                  value={targetBudgetVnd}
                  onChange={(e) => setTargetBudgetVnd(Number(e.target.value))}
                  data-testid="target-budget-slider"
                  className="atelier-range"
                />
                <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-[var(--ink-faint)]">
                  <span>{formatCurrency(sliderMinVnd, currency, lang)}</span>
                  <span>{formatCurrency(sliderMaxVnd, currency, lang)}</span>
                </div>
              </div>

              {/* Solver Recommended Combination Preview */}
              <div
                className="mt-4 rounded-xl border p-3.5 text-xs"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ink)]">
                    {formatCurrency(autoFitPreview.evaluation.totalCostVnd, currency, lang)}
                  </span>
                  <span
                    className="font-mono-tech rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                    data-testid="autofit-delta-badge"
                    style={
                      autoFitPreview.feasible
                        ? { backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }
                        : { backgroundColor: 'var(--terracotta-soft)', color: 'var(--terracotta)' }
                    }
                  >
                    {autoFitPreview.feasible
                      ? `${t.tradeoff.underBudgetPrefix} ${formatCurrency(autoFitPreview.budgetDeltaVnd, currency, lang)}`
                      : `${t.tradeoff.shortfallPrefix} ${formatCurrency(Math.abs(autoFitPreview.budgetDeltaVnd), currency, lang)}`}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-1.5 font-mono-tech text-[10px]">
                  {SURFACE_CATEGORIES.map((surf) => {
                    const recTier = autoFitPreview.recommendedSelection[surf.id];
                    const recLabel =
                      recTier === 'collector'
                        ? 'T3 Collector'
                        : recTier === 'atelier'
                          ? 'T2 Atelier'
                          : 'T1 Essential';
                    return (
                      <div
                        key={surf.id}
                        className="flex items-center justify-between rounded-lg border px-2 py-1"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <span className="truncate text-[var(--ink-muted)]">
                          {lang === 'vi' ? surf.nameVi : surf.nameEn}
                        </span>
                        <span className="ml-1 shrink-0 font-semibold text-[var(--walnut)]">
                          {recLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleApplyAutoFit}
                data-testid="budget-autofit-btn"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--btn-primary-bg)',
                  color: 'var(--btn-primary-ink)',
                }}
              >
                <TargetSolverIcon className="h-4 w-4" />
                <span>{t.tradeoff.autoFitBtn}</span>
              </button>

              {appliedFlash && (
                <p
                  className="mt-2.5 rounded-xl px-3 py-2 text-center text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  data-testid="autofit-applied-notice"
                >
                  {t.tradeoff.appliedNotice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM FULL-WIDTH: Interactive SVG Cost vs Embodied-Carbon Tradeoff Breakdown */}
        <div
          className="mt-7 rounded-2xl border p-5 sm:p-6"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
                04 · {t.tradeoff.chartTitle}
              </p>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.tradeoff.chartSubtitle}</p>
            </div>
            <div className="flex items-center gap-4 font-mono-tech text-[10px] uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5 text-[var(--walnut)]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'var(--walnut)' }} />
                {t.tradeoff.chartCostShare}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--sage)]">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: 'var(--sage)' }} />
                {t.tradeoff.chartCarbonShare}
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Dual-Track Cost vs Carbon Horizontal SVG Breakdown */}
            <div className="space-y-3.5 lg:col-span-7">
              {evaluation.lines.map((line) => {
                const costPct =
                  evaluation.totalCostVnd > 0
                    ? Math.round((line.costVnd / evaluation.totalCostVnd) * 1000) / 10
                    : 0;
                const carbonPct =
                  evaluation.totalCarbonKgCo2e > 0
                    ? Math.round((line.embodiedCarbonKgCo2e / evaluation.totalCarbonKgCo2e) * 1000) /
                      10
                    : 0;

                return (
                  <div
                    key={line.surfaceId}
                    className="rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--ink)]">
                        {lang === 'vi' ? line.surfaceNameVi : line.surfaceNameEn} ·{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          {lang === 'vi' ? line.option.nameVi : line.option.nameEn}
                        </span>
                      </span>
                      <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                        {formatCurrency(line.costVnd, currency, lang)} ({costPct}%) ·{' '}
                        {line.embodiedCarbonKgCo2e} kg ({carbonPct}%)
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 400 22"
                      className="mt-2 block h-5 w-full"
                      role="img"
                      aria-label={`${line.surfaceNameEn} cost share ${costPct}% vs carbon share ${carbonPct}%`}
                    >
                      {/* Cost Track */}
                      <rect x="0" y="2" width="400" height="7" rx="3.5" fill="var(--border)" fillOpacity="0.45" />
                      <rect
                        x="0"
                        y="2"
                        width={Math.max(4, (costPct / 100) * 400)}
                        height="7"
                        rx="3.5"
                        fill={SURFACE_BAR_COLORS[line.surfaceId]}
                      />
                      {/* Embodied Carbon Track */}
                      <rect x="0" y="13" width="400" height="7" rx="3.5" fill="var(--border)" fillOpacity="0.45" />
                      <rect
                        x="0"
                        y="13"
                        width={Math.max(4, (carbonPct / 100) * 400)}
                        height="7"
                        rx="3.5"
                        fill="var(--sage)"
                      />
                    </svg>
                  </div>
                );
              })}
            </div>

            {/* Pure SVG Cost vs Embodied Carbon Pareto Envelope */}
            <div className="lg:col-span-5">
              <div
                className="flex h-full flex-col justify-between rounded-xl border p-4"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  {t.tradeoff.chartParetoTitle}
                </p>

                <svg
                  viewBox="0 0 360 202"
                  className="mt-2 block w-full"
                  role="img"
                  aria-label="Cost versus Embodied Carbon Pareto Chart"
                  data-testid="tradeoff-pareto-svg"
                >
                  {/* Axes */}
                  <line x1="44" y1="18" x2="44" y2="166" stroke="var(--border-strong)" strokeWidth="1" />
                  <line x1="44" y1="166" x2="340" y2="166" stroke="var(--border-strong)" strokeWidth="1" />

                  {/* Horizontal gridlines */}
                  <line x1="44" y1="54" x2="340" y2="54" stroke="var(--border)" strokeDasharray="3 3" strokeWidth="0.8" />
                  <line x1="44" y1="110" x2="340" y2="110" stroke="var(--border)" strokeDasharray="3 3" strokeWidth="0.8" />

                  {/* Target Budget Ceiling Line */}
                  <line
                    x1={budgetLineX}
                    y1="18"
                    x2={budgetLineX}
                    y2="166"
                    stroke="var(--terracotta)"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={Math.min(334, Math.max(52, budgetLineX))}
                    y="13"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fill="var(--terracotta)"
                  >
                    BUDGET
                  </text>

                  {/* Tier Envelope Polyline */}
                  <polyline
                    points={`${pEssential.x},${pEssential.y} ${pAtelier.x},${pAtelier.y} ${pCollector.x},${pCollector.y}`}
                    fill="none"
                    stroke="var(--walnut)"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    strokeOpacity="0.65"
                  />

                  {/* Benchmark Nodes */}
                  {[
                    { pt: pEssential, label: 'T1 Essential' },
                    { pt: pAtelier, label: 'T2 Atelier' },
                    { pt: pCollector, label: 'T3 Collector' },
                  ].map((node) => (
                    <g key={node.label}>
                      <circle
                        cx={node.pt.x}
                        cy={node.pt.y}
                        r="4.5"
                        fill="var(--surface)"
                        stroke="var(--walnut)"
                        strokeWidth="1.6"
                      />
                      <text
                        x={node.pt.x}
                        y={node.pt.y + 15}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fill="var(--ink-faint)"
                      >
                        {node.label}
                      </text>
                    </g>
                  ))}

                  {/* Active Spec Dot */}
                  <circle cx={pCurrent.x} cy={pCurrent.y} r="10" fill="var(--sage)" fillOpacity="0.18" />
                  <circle
                    cx={pCurrent.x}
                    cy={pCurrent.y}
                    r="5.5"
                    fill="var(--sage)"
                    stroke="var(--surface)"
                    strokeWidth="1.8"
                  />
                  <text
                    x={pCurrent.x}
                    y={Math.max(28, pCurrent.y - 12)}
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fontWeight="700"
                    fill="var(--sage)"
                  >
                    ACTIVE ({evaluation.compositeScore.toFixed(1)})
                  </text>

                  {/* Axis Labels */}
                  <text
                    x="192"
                    y="194"
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fill="var(--ink-faint)"
                  >
                    TURNKEY COST ({currency}) →
                  </text>
                  <text
                    x="14"
                    y="96"
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fill="var(--ink-faint)"
                    transform="rotate(-90 14 96)"
                  >
                    kg CO₂e ↑
                  </text>
                </svg>

                <div
                  className="mt-2 flex items-center justify-between border-t pt-2 font-mono-tech text-[10px] text-[var(--ink-muted)]"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span>
                    {t.tradeoff.metricEmbodiedCarbon}: {evaluation.carbonPerM2KgCo2e} kg/m²
                  </span>
                  <span>SCORE: {evaluation.compositeScore.toFixed(2)}/10</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default MaterialTradeoffLab;
