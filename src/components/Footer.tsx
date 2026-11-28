import type { Translations } from '../i18n/translations';
import { BrandMarkIcon } from './Icons';

interface FooterProps {
  t: Translations;
}

export function Footer({ t }: FooterProps) {
  return (
    <footer className="no-print py-12" style={{ backgroundColor: 'var(--bg)' }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 border-b pb-10 md:grid-cols-12" style={{ borderColor: 'var(--border)' }}>
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <BrandMarkIcon className="h-7 w-7 text-[var(--walnut)]" />
              <div>
                <span className="font-display block text-lg font-semibold tracking-[0.14em] uppercase">
                  Nordic Atelier
                </span>
                <span className="font-mono-tech block text-[10px] tracking-[0.18em] uppercase text-[var(--ink-faint)]">
                  Bespoke Architectural Furniture
                </span>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-[var(--ink-muted)]">
              {t.footer.tagline}
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
              {t.footer.showroomLabel}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              {t.footer.showroomAddress}
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
              {t.footer.hoursLabel}
            </p>
            <p className="mt-2 text-xs text-[var(--ink-muted)]">{t.footer.hoursValue}</p>
          </div>

          <div className="md:col-span-2">
            <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
              {t.footer.contactLabel}
            </p>
            <p className="font-mono-tech mt-2 text-xs text-[var(--ink)]">tinhkun102@gmail.com</p>
            <p className="font-mono-tech mt-1 text-xs text-[var(--ink-muted)]">+84 931 467 024</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 text-[11px] text-[var(--ink-faint)] sm:flex-row sm:items-center">
          <p>{t.footer.rights}</p>
          <p className="font-mono-tech">NORDIC ATELIER v4.0 · 3D PENTHOUSE · SOLAR SHADOWS · NKBA · SABINE RT60</p>
        </div>
      </div>
    </footer>
  );
}
