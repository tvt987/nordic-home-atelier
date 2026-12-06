import { useState } from 'react';
import type { ApiRuntimeMode } from '../engines/apiClient';
import { CURRENCY_CODES, type CurrencyCode } from '../engines/pricing';
import type { Language, Translations } from '../i18n/translations';
import { BrandMarkIcon, CloseIcon, MenuIcon, MoonIcon, PrinterIcon, SunIcon } from './Icons';

export type WorkbenchDrawerTab =
  | 'inspect'
  | 'packages'
  | 'cad'
  | 'circadian'
  | 'compare'
  | 'order';

interface NavbarProps {
  t: Translations;
  lang: Language;
  onToggleLang: () => void;
  currency: CurrencyCode;
  onChangeCurrency: (next: CurrencyCode) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  bomUnits: number;
  apiMode: ApiRuntimeMode;
  activeTab: WorkbenchDrawerTab;
  onSelectTab: (tab: WorkbenchDrawerTab) => void;
  onPrintProposal: () => void;
  onToggleShortcutsHelp?: () => void;
  shortcutsOpen?: boolean;
  onOpenDocs?: () => void;
  docsOpen?: boolean;
}

function DocsButtonIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M8 7h8" />
      <path d="M8 11h6" />
    </svg>
  );
}

export function Navbar({
  t,
  lang,
  onToggleLang,
  currency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  bomUnits,
  apiMode,
  activeTab,
  onSelectTab,
  onPrintProposal,
  onToggleShortcutsHelp,
  shortcutsOpen,
  onOpenDocs,
  docsOpen,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const tabItems: readonly { id: WorkbenchDrawerTab; en: string; vi: string }[] = [
    { id: 'inspect', en: 'Inspector', vi: 'Vật Liệu 3D' },
    { id: 'packages', en: 'Packages', vi: 'Gói Thiết Kế' },
    { id: 'cad', en: '2D CAD & Ruler', vi: '2D CAD & Thước' },
    { id: 'circadian', en: 'Circadian', vi: 'Ánh Sáng' },
    { id: 'compare', en: 'Compare (3)', vi: 'So Sánh (3)' },
    { id: 'order', en: 'Order & Export', vi: 'Đặt Hàng & PDF' },
  ];

  const cycleCurrency = () => {
    const idx = CURRENCY_CODES.indexOf(currency);
    const next = CURRENCY_CODES[(idx + 1) % CURRENCY_CODES.length] ?? 'USD';
    onChangeCurrency(next);
  };

  return (
    <header
      className="no-print sticky top-0 z-40 border-b transition-colors"
      style={{
        height: '56px',
        backgroundColor: theme === 'light' ? 'rgba(247, 245, 240, 0.94)' : 'rgba(17, 16, 14, 0.94)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-4">
        {/* Brand Identity + Live/Twin Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <a href="#loft-stage" className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <BrandMarkIcon className="h-5 w-5 text-[var(--walnut)] sm:h-6 sm:w-6" />
            <div className="leading-none">
              <div className="flex items-center gap-1.5">
                <span className="font-display block text-[13px] font-semibold tracking-[0.08em] uppercase sm:text-base sm:tracking-[0.13em]">
                  Nordic Atelier
                </span>
                <span
                  className="font-mono-tech hidden rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[var(--walnut)] sm:inline-block"
                  style={{ backgroundColor: 'var(--walnut-soft)', borderColor: 'var(--walnut)' }}
                >
                  v5.0
                </span>
              </div>
              <span className="font-mono-tech hidden text-[9px] tracking-[0.16em] uppercase text-[var(--ink-faint)] md:block">
                Copenhagen Loft Spatial Twin
              </span>
            </div>
          </a>

          <span
            data-testid="api-mode-pill"
            className="font-mono-tech hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] xl:inline-flex"
            style={{
              backgroundColor: 'var(--sage-soft)',
              borderColor: 'var(--sage)',
              color: 'var(--sage)',
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--sage)' }} />
            {apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}
          </span>
        </div>

        {/* Workbench Persistent Mode Triggers (Never unmounts 3D Loft!) */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Workbench Modules">
          {tabItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-workbench-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                className="font-mono-tech whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors cursor-pointer"
                style={
                  active
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                    : { color: 'var(--ink-muted)' }
                }
              >
                {lang === 'vi' ? item.vi : item.en}
              </button>
            );
          })}
        </nav>

        {/* Right Controls: Multi-Currency (USD/EUR/VND/DKK), EN/VI, Theme, PDF, BOM */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleShortcutsHelp && (
            <button
              type="button"
              data-testid="shortcut-legend-toggle-btn"
              onClick={onToggleShortcutsHelp}
              aria-label="Keyboard shortcuts (?)"
              title={lang === 'vi' ? 'Phím tắt Studio (?)' : 'Studio Shortcuts (?)'}
              className="font-mono-tech hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-colors xl:flex cursor-pointer"
              style={
                shortcutsOpen
                  ? {
                      backgroundColor: 'var(--btn-primary-bg)',
                      color: 'var(--btn-primary-ink)',
                      borderColor: 'var(--btn-primary-bg)',
                    }
                  : { color: 'var(--ink-muted)' }
              }
            >
              ?
            </button>
          )}

          {/* Desktop 4-Currency Segmented Control */}
          <div
            className="hidden items-center rounded-full border p-0.5 md:inline-flex"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            role="group"
            aria-label="Currency Selector"
          >
            {CURRENCY_CODES.map((code) => (
              <button
                key={code}
                type="button"
                data-testid={`currency-btn-${code}`}
                onClick={() => onChangeCurrency(code)}
                className="font-mono-tech rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase transition-colors cursor-pointer"
                style={
                  currency === code
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                    : { color: 'var(--ink-muted)' }
                }
              >
                {code}
              </button>
            ))}
          </div>

          {/* Mobile Currency Cycler */}
          <button
            type="button"
            onClick={cycleCurrency}
            className="font-mono-tech h-7 whitespace-nowrap rounded-full border px-1.5 text-[10px] font-semibold uppercase md:hidden cursor-pointer"
            aria-label="Switch Currency"
          >
            {currency}
          </button>

          <button
            type="button"
            data-testid="toggle-lang-btn"
            onClick={onToggleLang}
            className="font-mono-tech h-7 whitespace-nowrap rounded-full border px-1.5 text-[10px] font-semibold tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] cursor-pointer sm:px-2"
            aria-label="Toggle Language"
          >
            {lang === 'en' ? 'EN/VI' : 'VI/EN'}
          </button>

          <button
            type="button"
            data-testid="toggle-theme-btn"
            onClick={onToggleTheme}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[var(--ink-muted)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--ink)] cursor-pointer"
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            {theme === 'light' ? <MoonIcon className="h-3.5 w-3.5" /> : <SunIcon className="h-3.5 w-3.5" />}
          </button>

          {onOpenDocs && (
            <button
              type="button"
              data-testid="project-docs-launcher"
              onClick={onOpenDocs}
              aria-expanded={docsOpen}
              title={lang === 'vi' ? 'Mở Tài Liệu & Kiến Trúc Dự Án' : 'Open Project Docs & Architecture'}
              className="font-mono-tech inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[10px] font-semibold tracking-[0.06em] uppercase transition-colors hover:border-[var(--walnut)] cursor-pointer sm:px-2.5"
              style={
                docsOpen
                  ? {
                      backgroundColor: 'var(--btn-primary-bg)',
                      color: 'var(--btn-primary-ink)',
                      borderColor: 'var(--btn-primary-bg)',
                    }
                  : {
                      backgroundColor: 'var(--walnut-soft)',
                      borderColor: 'var(--walnut)',
                      color: 'var(--walnut-deep)',
                    }
              }
            >
              <DocsButtonIcon className="h-3 w-3 shrink-0" />
              <span className="xl:hidden">{lang === 'vi' ? 'Tài Liệu' : 'Docs'}</span>
              <span className="hidden xl:inline">{lang === 'vi' ? 'Tài Liệu' : 'Docs & Tech'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="masthead-print-pdf-btn"
            onClick={onPrintProposal}
            className="hidden h-7 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--ink)] 2xl:inline-flex cursor-pointer"
          >
            <PrinterIcon className="h-3 w-3" />
            <span>{t.nav.printProposal}</span>
          </button>

          <a
            href="#bom"
            className="font-mono-tech hidden h-7 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[10px] font-semibold tracking-wider uppercase transition-opacity hover:opacity-90 sm:inline-flex"
            style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
          >
            <span>{t.nav.bomCountLabel}</span>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-black/15 px-1 text-[9px]">
              {bomUnits}
            </span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[var(--ink)] lg:hidden cursor-pointer"
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <CloseIcon className="h-3.5 w-3.5" /> : <MenuIcon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className="border-t px-4 py-3 lg:hidden"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="grid grid-cols-2 gap-2">
            {tabItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileOpen(false);
                }}
                className="font-mono-tech rounded-lg border px-2.5 py-2 text-left text-[10px] font-semibold uppercase"
                style={
                  activeTab === item.id
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                    : { backgroundColor: 'var(--bg)', color: 'var(--ink)' }
                }
              >
                {lang === 'vi' ? item.vi : item.en}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] uppercase text-[var(--sage)]">
              {apiMode === 'live' ? 'LIVE API' : 'DETERMINISTIC TWIN'}
            </span>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onPrintProposal();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase"
            >
              <PrinterIcon className="h-3.5 w-3.5" />
              <span>{t.nav.printProposal}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
