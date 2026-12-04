import { useRef, useState } from 'react';
import {
  computeCombinedLeadWeeks,
  computeMaterialMultiplier,
  FABRIC_FINISHES,
  getFabricFinish,
  getWoodFinish,
  WOOD_FINISHES,
  type FabricFinishId,
  type WoodFinishId,
} from '../engines/materials';
import { computeUnitPriceVnd, formatCurrency, type CurrencyCode } from '../engines/pricing';
import type { Language, Translations } from '../i18n/translations';
import { CheckIcon, CompareArrowsIcon } from './Icons';

interface MaterialRenovationSectionProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  woodId: WoodFinishId;
  onSelectWood: (id: WoodFinishId) => void;
  fabricId: FabricFinishId;
  onSelectFabric: (id: FabricFinishId) => void;
}

export function MaterialRenovationSection({
  t,
  lang,
  currency,
  woodId,
  onSelectWood,
  fabricId,
  onSelectFabric,
}: MaterialRenovationSectionProps) {
  const [sliderPct, setSliderPct] = useState(52);
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const activeWood = getWoodFinish(woodId);
  const activeFabric = getFabricFinish(fabricId);
  const combinedMultiplier = computeMaterialMultiplier(woodId, fabricId, 'wood-and-fabric');
  const leadWeeks = computeCombinedLeadWeeks(woodId, fabricId);
  const sampleSofaVnd = computeUnitPriceVnd('l-shaped-linen-sofa', woodId, fabricId);
  const sampleTableVnd = computeUnitPriceVnd('solid-oak-dining-table', woodId, fabricId);

  const updateSliderFromClientX = (clientX: number) => {
    const el = sliderBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.min(96, Math.max(4, ((clientX - rect.left) / rect.width) * 100));
    setSliderPct(Math.round(pct));
  };

  return (
    <section
      id="materials"
      className="no-print border-b py-16 sm:py-20"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Material & Wood/Fabric Swatch Studio */}
        <div className="max-w-2xl">
          <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
            {t.materials.eyebrow}
          </p>
          <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.01em] sm:text-4xl lg:text-[42px]">
            {t.materials.title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
            {t.materials.subtitle}
          </p>
        </div>

        <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 8 Cols: Wood & Fabric Interactive Swatches */}
          <div className="space-y-6 lg:col-span-8">
            {/* Wood Swatch Row */}
            <div>
              <h3 className="font-mono-tech mb-3 text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                01 · {t.materials.woodTitle}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {WOOD_FINISHES.map((wood) => {
                  const selected = wood.id === woodId;
                  return (
                    <button
                      key={wood.id}
                      type="button"
                      onClick={() => onSelectWood(wood.id)}
                      data-wood-swatch={wood.id}
                      className="group relative flex flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: selected ? 'var(--walnut)' : 'var(--border)',
                        boxShadow: selected ? '0 0 0 1px var(--walnut)' : 'none',
                      }}
                    >
                      {/* Tactile Procedural Woodgrain Swatch */}
                      <div className="relative h-20 w-full overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                        <svg viewBox="0 0 240 80" className="h-full w-full" preserveAspectRatio="none" aria-hidden="true">
                          <rect width="240" height="80" fill={wood.swatchHex} />
                          <path
                            d="M0 16 Q60 10 120 18 T240 14 M0 34 Q80 28 160 36 T240 32 M0 54 Q70 60 150 50 T240 56 M0 70 Q90 66 180 72 T240 68"
                            fill="none"
                            stroke={wood.grainHex}
                            strokeWidth="2.2"
                            strokeOpacity="0.45"
                          />
                        </svg>
                        <span className="font-mono-tech absolute top-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-[#fffdf9] backdrop-blur-sm">
                          {wood.multiplier.toFixed(2)}×
                        </span>
                        {selected && (
                          <span
                            className="absolute top-2 left-2 flex h-5 w-5 items-center justify-center rounded-full text-[#fffdf9]"
                            style={{ backgroundColor: 'var(--walnut)' }}
                          >
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </div>

                      <div className="mt-3">
                        <p className="text-sm font-semibold">
                          {lang === 'vi' ? wood.nameVi : wood.nameEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {lang === 'vi' ? wood.originVi : wood.originEn}
                        </p>
                        <p className="mt-1.5 font-mono-tech text-[10px] text-[var(--ink-faint)]">
                          {wood.code} · {wood.vocRating}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fabric Swatch Row */}
            <div>
              <h3 className="font-mono-tech mb-3 text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                02 · {t.materials.fabricTitle}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {FABRIC_FINISHES.map((fabric) => {
                  const selected = fabric.id === fabricId;
                  return (
                    <button
                      key={fabric.id}
                      type="button"
                      onClick={() => onSelectFabric(fabric.id)}
                      data-fabric-swatch={fabric.id}
                      className="group relative flex flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-all"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: selected ? 'var(--walnut)' : 'var(--border)',
                        boxShadow: selected ? '0 0 0 1px var(--walnut)' : 'none',
                      }}
                    >
                      {/* Tactile Procedural Weave Swatch */}
                      <div className="relative h-20 w-full overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                        <svg viewBox="0 0 240 80" className="h-full w-full" preserveAspectRatio="none" aria-hidden="true">
                          <defs>
                            <pattern
                              id={`weave-${fabric.id}`}
                              width="10"
                              height="10"
                              patternUnits="userSpaceOnUse"
                            >
                              <rect width="10" height="10" fill={fabric.swatchHex} />
                              <path
                                d="M0 5H10M5 0V10"
                                stroke={fabric.weaveHex}
                                strokeWidth="1"
                                strokeOpacity="0.55"
                              />
                            </pattern>
                          </defs>
                          <rect width="240" height="80" fill={`url(#weave-${fabric.id})`} />
                        </svg>
                        <span className="font-mono-tech absolute top-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-[#fffdf9] backdrop-blur-sm">
                          {fabric.multiplier.toFixed(2)}×
                        </span>
                        {selected && (
                          <span
                            className="absolute top-2 left-2 flex h-5 w-5 items-center justify-center rounded-full text-[#fffdf9]"
                            style={{ backgroundColor: 'var(--walnut)' }}
                          >
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </div>

                      <div className="mt-3">
                        <p className="text-sm font-semibold">
                          {lang === 'vi' ? fabric.nameVi : fabric.nameEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {lang === 'vi' ? fabric.compositionVi : fabric.compositionEn}
                        </p>
                        <p className="mt-1.5 font-mono-tech text-[10px] text-[var(--ink-faint)]">
                          {lang === 'vi' ? fabric.martindaleVi : fabric.martindaleEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Live Material Spec Board */}
          <div className="lg:col-span-4">
            <div
              className="flex h-full flex-col justify-between rounded-2xl border p-5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div>
                <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
                  {t.materials.boardTitle}
                </p>

                {/* Overlapping Swatch Duo Composition */}
                <div className="mt-4 flex items-center gap-3">
                  <div
                    className="h-24 flex-1 rounded-xl border p-3 flex flex-col justify-end"
                    style={{
                      backgroundColor: activeWood.swatchHex,
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <span className="font-mono-tech inline-block w-fit rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white">
                      {activeWood.code}
                    </span>
                  </div>
                  <div
                    className="h-24 flex-1 rounded-xl border p-3 flex flex-col justify-end"
                    style={{
                      backgroundColor: activeFabric.swatchHex,
                      borderColor: 'var(--border-strong)',
                    }}
                  >
                    <span className="font-mono-tech inline-block w-fit rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white">
                      {activeFabric.code}
                    </span>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-[var(--ink-muted)]">{t.materials.woodTitle}</span>
                    <span className="font-semibold">
                      {lang === 'vi' ? activeWood.nameVi : activeWood.nameEn}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-[var(--ink-muted)]">{t.materials.fabricTitle}</span>
                    <span className="font-semibold">
                      {lang === 'vi' ? activeFabric.nameVi : activeFabric.nameEn}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                    <span className="text-[var(--ink-muted)]">{t.materials.combinedMultiplier}</span>
                    <span className="font-mono-tech text-sm font-semibold text-[var(--walnut)]">
                      {combinedMultiplier.toFixed(2)}×
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--ink-muted)]">{t.materials.leadTimeLabel}</span>
                    <span className="font-mono-tech font-semibold text-[var(--sage)]">
                      {leadWeeks} {t.materials.weeksSuffix}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Sample Pricing Impact */}
              <div
                className="mt-5 rounded-xl border p-3.5"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-muted)]">{t.materials.sampleSofaLabel}</span>
                  <span className="font-mono-tech font-semibold" data-testid="live-sofa-price">
                    {formatCurrency(sampleSofaVnd, currency, lang)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-[var(--ink-muted)]">{t.materials.sampleTableLabel}</span>
                  <span className="font-mono-tech font-semibold">
                    {formatCurrency(sampleTableVnd, currency, lang)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Before / After Architectural Renovation Drag Slider */}
        <div className="mt-16 border-t pt-14" style={{ borderColor: 'var(--border)' }}>
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
                {t.materials.renovationEyebrow}
              </p>
              <h3 className="font-display mt-2 text-3xl font-medium sm:text-4xl">
                {t.materials.renovationTitle}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                {t.materials.renovationSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: t.materials.splitBefore, pct: 84 },
                { label: t.materials.splitHalf, pct: 50 },
                { label: t.materials.splitAfter, pct: 16 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSliderPct(preset.pct)}
                  className="font-mono-tech rounded-full border px-3.5 py-1.5 text-[11px] uppercase tracking-wider transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                  style={{ backgroundColor: 'var(--surface)' }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="mt-7 overflow-hidden rounded-2xl border p-2.5 sm:p-3"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            <div
              ref={sliderBoxRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSliderFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateSliderFromClientX(e.clientX);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="relative aspect-[16/9] w-full cursor-ew-resize select-none overflow-hidden rounded-xl touch-none"
            >
              {/* Base Layer: AFTER Completed Architectural Interior */}
              <img
                src="./images/renovation-after.webp"
                alt="Completed Nordic Atelier Japandi Apartment Renovation"
                width={1600}
                height={900}
                decoding="async"
                draggable={false}
                className="pointer-events-none h-full w-full object-cover"
              />

              {/* Clipped Top Layer: BEFORE Raw Concrete Shell */}
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
              >
                <img
                  src="./images/renovation-before.webp"
                  alt="Raw Unfinished Concrete Apartment Shell Before Renovation"
                  width={1600}
                  height={900}
                  decoding="async"
                  draggable={false}
                  className="h-full w-full object-cover"
                />
              </div>

              {/* Architectural Labels */}
              <span className="font-mono-tech pointer-events-none absolute top-3 left-3 rounded-full bg-[#11100e]/75 px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#f6f3ee] backdrop-blur-md">
                {t.materials.beforeBadge}
              </span>
              <span className="font-mono-tech pointer-events-none absolute top-3 right-3 rounded-full bg-[#4d6b53]/85 px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#fffdf9] backdrop-blur-md">
                {t.materials.afterBadge}
              </span>

              {/* Vertical Hairline Divider + Handle */}
              <div
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#fffdf9] shadow-[0_0_16px_rgba(0,0,0,0.45)]"
                style={{ left: `${sliderPct}%` }}
              >
                <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#fffdf9] bg-[#1c1917]/85 text-[#f6f3ee] shadow-lg backdrop-blur-sm">
                  <CompareArrowsIcon className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Accessible Keyboard Range Scrubber */}
            <div className="mt-3 flex items-center gap-4 px-2 pb-1">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                BEFORE
              </span>
              <input
                type="range"
                min={4}
                max={96}
                value={sliderPct}
                onChange={(e) => setSliderPct(Number(e.target.value))}
                aria-label="Before and After Renovation Split Slider"
                className="atelier-range flex-1"
              />
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--sage)]">
                AFTER ({100 - sliderPct}%)
              </span>
            </div>
          </div>

          {/* 4 Turnkey Specs */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: t.materials.spec1Title, desc: t.materials.spec1Desc, idx: '01' },
              { title: t.materials.spec2Title, desc: t.materials.spec2Desc, idx: '02' },
              { title: t.materials.spec3Title, desc: t.materials.spec3Desc, idx: '03' },
              { title: t.materials.spec4Title, desc: t.materials.spec4Desc, idx: '04' },
            ].map((spec) => (
              <div
                key={spec.idx}
                className="rounded-2xl border p-4"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <span className="font-mono-tech text-[10px] text-[var(--walnut)]">{spec.idx}</span>
                <h4 className="mt-1 text-sm font-semibold">{spec.title}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  {spec.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
