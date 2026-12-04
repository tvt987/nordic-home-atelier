import { useState } from 'react';
import type { CurrencyCode } from '../engines/pricing';
import type { Language, Translations } from '../i18n/translations';
import { BrandMarkIcon, CloseIcon, MenuIcon, MoonIcon, PrinterIcon, SunIcon } from './Icons';

interface NavbarProps {
  t: Translations;
  lang: Language;
  onToggleLang: () => void;
  currency: CurrencyCode;
  onToggleCurrency: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  bomUnits: number;
  onPrintProposal: () => void;
  onToggleShortcutsHelp?: () => void;
  shortcutsOpen?: boolean;
}

export function Navbar({
  t,
  lang,
  onToggleLang,
  currency,
  onToggleCurrency,
  theme,
  onToggleTheme,
  bomUnits,
  onPrintProposal,
  onToggleShortcutsHelp,
  shortcutsOpen,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: '#planner', label: t.nav.planner },
    { href: '#daylight-lab', label: t.nav.daylightLab },
    { href: '#tradeoff', label: t.nav.tradeoff },
    { href: '#materials', label: t.nav.materials },
    { href: '#collection', label: t.nav.collection },
    { href: '#bom', label: t.nav.bom },
  ];

  return (
    <header
      className="no-print sticky top-0 z-40 border-b backdrop-blur-md transition-colors"
      style={{
        backgroundColor: theme === 'light' ? 'rgba(247, 245, 240, 0.92)' : 'rgba(17, 16, 14, 0.9)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-2 shrink-0">
          <BrandMarkIcon className="h-6 w-6 text-[var(--walnut)] sm:h-7 sm:w-7" />
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-display block text-base font-semibold tracking-[0.11em] uppercase sm:text-lg sm:tracking-[0.14em]">
                Nordic Atelier
              </span>
              <span
                className="font-mono-tech hidden rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--walnut)] sm:inline-block"
                style={{ backgroundColor: 'var(--walnut-soft)', borderColor: 'var(--walnut)' }}
              >
                v4.0
              </span>
            </div>
            <span className="font-mono-tech hidden text-[10px] tracking-[0.2em] uppercase text-[var(--ink-faint)] sm:block">
              Copenhagen · Kyoto
            </span>
          </div>
        </a>

        <nav className="hidden items-center gap-4 lg:flex" aria-label="Primary Navigation">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap text-[11px] font-medium tracking-[0.1em] uppercase text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onToggleShortcutsHelp && (
            <button
              type="button"
              data-testid="shortcut-legend-toggle-btn"
              onClick={onToggleShortcutsHelp}
              aria-label="Keyboard shortcuts (?)"
              title={lang === 'vi' ? 'Phím tắt Studio (?)' : 'Studio Shortcuts (?)'}
              className="font-mono-tech hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors sm:flex cursor-pointer"
              style={
                shortcutsOpen
                  ? {
                      backgroundColor: 'var(--btn-primary-bg)',
                      color: 'var(--btn-primary-ink)',
                      borderColor: 'var(--btn-primary-bg)',
                    }
                  : {
                      color: 'var(--ink-muted)',
                    }
              }
            >
              ?
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLang}
            className="font-mono-tech h-8 whitespace-nowrap rounded-full border px-2 text-[10px] font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] sm:px-2.5 sm:text-[11px]"
            aria-label="Toggle Language"
          >
            <span className="sm:hidden">{lang.toUpperCase()}</span>
            <span className="hidden sm:inline">{lang === 'en' ? 'EN / VI' : 'VI / EN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleCurrency}
            className="font-mono-tech h-8 whitespace-nowrap rounded-full border px-2 text-[10px] font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] sm:px-2.5 sm:text-[11px]"
            aria-label="Toggle Currency"
          >
            {currency === 'VND' ? 'VNĐ' : 'USD'}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[var(--ink-muted)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--ink)]"
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            {theme === 'light' ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onPrintProposal}
            className="hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[11px] font-medium tracking-wider uppercase text-[var(--ink-muted)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--ink)] xl:inline-flex"
          >
            <PrinterIcon className="h-3.5 w-3.5" />
            <span>{t.nav.printProposal}</span>
          </button>

          <a
            href="#bom"
            className="font-mono-tech hidden h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold tracking-wider uppercase transition-opacity hover:opacity-90 sm:inline-flex"
            style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
          >
            <span>{t.nav.bomCountLabel}</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-black/15 px-1 text-[10px]">
              {bomUnits}
            </span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[var(--ink)] lg:hidden"
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <CloseIcon className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className="border-t px-4 py-4 lg:hidden"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-xs font-medium tracking-[0.14em] uppercase text-[var(--ink)] py-1"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onPrintProposal();
              }}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-medium tracking-wider uppercase"
            >
              <PrinterIcon className="h-4 w-4" />
              <span>{t.nav.printProposal}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
