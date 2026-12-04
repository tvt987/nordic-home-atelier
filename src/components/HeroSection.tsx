import { getFabricFinish, getWoodFinish, type FabricFinishId, type WoodFinishId } from '../engines/materials';
import type { RoomMetrics } from '../engines/roomPlanner';
import type { Language, Translations } from '../i18n/translations';
import { ArrowRightIcon, SlidersIcon } from './Icons';

interface HeroSectionProps {
  t: Translations;
  lang: Language;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  metrics: RoomMetrics;
}

export function HeroSection({ t, lang, woodId, fabricId, metrics }: HeroSectionProps) {
  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);

  return (
    <section
      id="top"
      className="no-print relative flex items-center border-b lg:min-h-[calc(100vh-4rem)]"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Editorial Left Column */}
          <div className="lg:col-span-5">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--sage)' }} />
              <span className="font-mono-tech text-[10px] font-medium tracking-[0.18em] uppercase text-[var(--ink-muted)]">
                {t.hero.eyebrow}
              </span>
            </div>

            <h1 className="font-display text-5xl leading-[0.98] font-medium tracking-[-0.015em] sm:text-6xl lg:text-[66px]">
              <span className="block">{t.hero.titleLine1}</span>
              <span className="block italic text-[var(--walnut)]">{t.hero.titleLine2}</span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-[var(--ink-muted)] sm:text-[15px]">
              {t.hero.subtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#planner"
                className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase transition-transform hover:-translate-y-0.5"
                style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
              >
                <span>{t.hero.ctaPlanner}</span>
                <ArrowRightIcon className="h-4 w-4" />
              </a>
              <a
                href="#daylight-lab"
                className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-xs font-semibold tracking-[0.12em] uppercase text-[var(--ink)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                style={{ backgroundColor: 'var(--surface)' }}
              >
                <SlidersIcon className="h-3.5 w-3.5" />
                <span>{t.nav.daylightLab}</span>
              </a>
            </div>

            {/* Architectural Telemetry Strip */}
            <div
              className="mt-8 grid grid-cols-3 gap-3 border-t pt-5"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <p className="font-mono-tech text-base font-semibold text-[var(--ink)] sm:text-lg">
                  {t.hero.metricGridValue}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.hero.metricGridLabel}</p>
              </div>
              <div className="border-l pl-3" style={{ borderColor: 'var(--border)' }}>
                <p className="font-mono-tech text-base font-semibold text-[var(--sage)] sm:text-lg">
                  {t.hero.metricWalkwayValue}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.hero.metricWalkwayLabel}</p>
              </div>
              <div className="border-l pl-3" style={{ borderColor: 'var(--border)' }}>
                <p className="font-mono-tech text-base font-semibold text-[var(--walnut)] sm:text-lg">
                  {t.hero.metricVocValue}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{t.hero.metricVocLabel}</p>
              </div>
            </div>
          </div>

          {/* Framed Architectural Showcase Column */}
          <div className="lg:col-span-7">
            <div
              className="relative overflow-hidden rounded-2xl border p-2.5 sm:p-3"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl">
                <img
                  src="./images/hero-living.webp"
                  alt="Nordic Atelier Scandinavian-Japanese Living Room Showcase"
                  width={1600}
                  height={900}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                {/* Subtle bottom architectural vignette on desktop */}
                <div className="pointer-events-none hidden sm:block absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />

                {/* Top Drafting Telemetry Badge */}
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                  <span className="font-mono-tech rounded-full bg-[#11100e]/75 px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#f6f3ee] backdrop-blur-md">
                    {metrics.areaM2.toFixed(1)} m² · {metrics.circulationRatioPct.toFixed(0)}% FLOW
                  </span>
                </div>

                {/* Desktop Floating Material & Architectural Spec Card */}
                <div className="hidden sm:flex absolute inset-x-3 bottom-3 items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#14120f]/75 px-4 py-3 text-[#f6f3ee] backdrop-blur-md">
                  <div>
                    <p className="font-mono-tech text-[11px] font-medium tracking-[0.14em] uppercase text-[#f6f3ee]">
                      {t.hero.cardCaption}
                    </p>
                    <p className="mt-0.5 text-xs text-[#d6cec2]">
                      {lang === 'vi' ? wood.nameVi : wood.nameEn} ·{' '}
                      {lang === 'vi' ? fabric.nameVi : fabric.nameEn}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-mono-tech uppercase"
                      title={wood.nameEn}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/40"
                        style={{ backgroundColor: wood.swatchHex }}
                      />
                      <span>{wood.code}</span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-mono-tech uppercase"
                      title={fabric.nameEn}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/40"
                        style={{ backgroundColor: fabric.swatchHex }}
                      />
                      <span>{fabric.code}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Clean Mobile Spec Strip below photo so photo stays 100% unobstructed */}
              <div
                className="mt-2.5 flex flex-col gap-2 rounded-xl border px-3.5 py-3 sm:hidden"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <p className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] uppercase text-[var(--walnut)]">
                  {t.hero.cardCaption}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  {lang === 'vi' ? wood.nameVi : wood.nameEn} ·{' '}
                  {lang === 'vi' ? fabric.nameVi : fabric.nameEn}
                </p>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px]">
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{ backgroundColor: wood.swatchHex }}
                    />
                    {wood.code}
                  </span>
                  <span className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px]">
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{ backgroundColor: fabric.swatchHex }}
                    />
                    {fabric.code}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
