import { useMemo, useState } from 'react';
import type {
  MaterialSpecEvaluation,
  TurnkeyCombinedBoqSummary,
} from '../engines/materialOptimizerEngine';
import {
  exportBomToUtf8Csv,
  formatCurrency,
  type BomSummary,
  type CurrencyCode,
} from '../engines/pricing';
import { buildQrSvgDocument } from '../engines/qrSvg';
import {
  buildVietQrEmvPayload,
  formatTransferMemo,
  VIETQR_BANK_INFO,
} from '../engines/vietqr';
import type { Language, Translations } from '../i18n/translations';
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  GridIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
  TrashIcon,
} from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

export interface ClientProposalInfo {
  clientName: string;
  clientContact: string;
  projectAddress: string;
  handoverQuarter: string;
}

interface BomCheckoutSectionProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  proposalCode: string;
  projectTitle: string;
  bomSummary: BomSummary;
  turnkeySummary: TurnkeyCombinedBoqSummary;
  surfaceEval: MaterialSpecEvaluation | null;
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveLine: (key: string) => void;
  onSyncFromRoom: () => void;
  onPrintProposal: () => void;
  clientInfo: ClientProposalInfo;
  onChangeClientInfo: (info: ClientProposalInfo) => void;
  paymentMode: 'deposit' | 'full';
  onChangePaymentMode: (mode: 'deposit' | 'full') => void;
}

export function BomCheckoutSection({
  t,
  lang,
  currency,
  proposalCode,
  projectTitle,
  bomSummary,
  turnkeySummary,
  surfaceEval,
  onUpdateQty,
  onRemoveLine,
  onSyncFromRoom,
  onPrintProposal,
  clientInfo,
  onChangeClientInfo,
  paymentMode,
  onChangePaymentMode,
}: BomCheckoutSectionProps) {
  const [copiedField, setCopiedField] = useState<'account' | 'memo' | null>(null);
  const [proposalConfirmed, setProposalConfirmed] = useState(false);

  const amountDueVnd =
    paymentMode === 'deposit' ? turnkeySummary.depositVnd : turnkeySummary.grandTotalVnd;

  const transferMemo = useMemo(() => formatTransferMemo(proposalCode), [proposalCode]);

  const vietQrPayload = useMemo(
    () => buildVietQrEmvPayload(amountDueVnd, proposalCode),
    [amountDueVnd, proposalCode]
  );

  const handleCopy = async (text: string, field: 'account' | 'memo') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored cleanly in restricted environments
    }
    setCopiedField(field);
    window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
  };

  const handleExportCsv = () => {
    const csvContent = exportBomToUtf8Csv({
      proposalCode,
      projectTitle,
      summary: bomSummary,
      lang,
    });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nordic-atelier-bom-${proposalCode.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadQrSvg = () => {
    const svgDoc = buildQrSvgDocument(vietQrPayload, { pixelSize: 360 });
    const blob = new Blob([svgDoc], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nordic-atelier-vietqr-${proposalCode.toLowerCase()}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmProposal = (e: React.FormEvent) => {
    e.preventDefault();
    setProposalConfirmed(true);
  };

  return (
    <section
      id="bom"
      className="no-print border-b py-16 sm:py-20"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading + Export Toolbar */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
              {t.bom.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-medium sm:text-4xl lg:text-[42px]">
              {t.bom.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              {t.bom.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onSyncFromRoom}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--surface)' }}
            >
              <GridIcon className="h-3.5 w-3.5" />
              <span>{t.bom.syncFromRoom}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={bomSummary.lines.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] disabled:opacity-45"
              style={{ backgroundColor: 'var(--surface)' }}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>{t.bom.exportCsv}</span>
            </button>
            <button
              type="button"
              onClick={onPrintProposal}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
            >
              <PrinterIcon className="h-3.5 w-3.5" />
              <span>{t.bom.printPdf}</span>
            </button>
          </div>
        </div>

        {/* 12-Col BOM & VietQR Grid */}
        <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT 7 COLS: Itemized BOM Table + Client Specification Form */}
          <div className="space-y-6 lg:col-span-7">
            <div
              className="overflow-hidden rounded-2xl border"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {bomSummary.lines.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="font-display text-2xl font-medium">{t.bom.emptyTitle}</p>
                  <p className="mx-auto mt-2 max-w-md text-xs text-[var(--ink-muted)]">
                    {t.bom.emptyDesc}
                  </p>
                  <button
                    type="button"
                    onClick={onSyncFromRoom}
                    className="mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#fffdf9]"
                    style={{ backgroundColor: 'var(--walnut)' }}
                  >
                    <GridIcon className="h-3.5 w-3.5" />
                    <span>{t.bom.syncFromRoom}</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                      <thead>
                        <tr
                          className="border-b font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]"
                          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                        >
                          <th className="px-4 py-3 font-medium">{t.bom.colItem}</th>
                          <th className="px-3 py-3 font-medium">{t.bom.colFinish}</th>
                          <th className="px-3 py-3 text-center font-medium">{t.bom.colQty}</th>
                          <th className="px-3 py-3 text-right font-medium">{t.bom.colUnit}</th>
                          <th className="px-4 py-3 text-right font-medium">{t.bom.colTotal}</th>
                          <th className="w-10 px-2 py-3" aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {bomSummary.lines.map((line) => (
                          <tr
                            key={line.key}
                            className="border-b last:border-b-0"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-[var(--ink)]">
                                {lang === 'vi' ? line.nameVi : line.nameEn}
                              </p>
                              <p className="font-mono-tech mt-0.5 text-[10px] text-[var(--ink-faint)]">
                                {line.sku} · {line.dimensionsLabel}
                              </p>
                            </td>
                            <td className="px-3 py-3.5 text-[11px] text-[var(--ink-muted)]">
                              <span className="block">
                                {lang === 'vi' ? line.woodNameVi : line.woodNameEn}
                              </span>
                              <span className="block text-[10px] text-[var(--ink-faint)]">
                                {lang === 'vi' ? line.fabricNameVi : line.fabricNameEn}
                              </span>
                            </td>
                            <td className="px-3 py-3.5">
                              <div
                                className="mx-auto inline-flex items-center gap-1 rounded-full border p-0.5"
                                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                              >
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(line.key, -1)}
                                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                                  aria-label={`Decrease quantity for ${line.nameEn}`}
                                >
                                  <MinusIcon className="h-3 w-3" />
                                </button>
                                <span className="font-mono-tech min-w-5 text-center text-xs font-semibold">
                                  {line.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onUpdateQty(line.key, 1)}
                                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                                  aria-label={`Increase quantity for ${line.nameEn}`}
                                >
                                  <PlusIcon className="h-3 w-3" />
                                </button>
                              </div>
                            </td>
                            <td className="font-mono-tech px-3 py-3.5 text-right text-[var(--ink-muted)]">
                              {formatCurrency(line.unitPriceVnd, currency, lang)}
                            </td>
                            <td className="font-mono-tech px-4 py-3.5 text-right font-semibold">
                              {formatCurrency(line.lineTotalVnd, currency, lang)}
                            </td>
                            <td className="px-2 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => onRemoveLine(line.key)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-faint)] transition-colors hover:bg-[var(--terracotta-soft)] hover:text-[var(--terracotta)]"
                                aria-label={`Remove ${line.nameEn}`}
                              >
                                <TrashIcon className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Cost Totals Breakdown */}
                  <div
                    className="space-y-2 border-t p-5 text-xs"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                  >
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>{t.bom.subtotal}</span>
                      <span className="font-mono-tech font-medium text-[var(--ink)]">
                        {formatCurrency(turnkeySummary.furnitureSubtotalVnd, currency, lang)}
                      </span>
                    </div>
                    {surfaceEval && turnkeySummary.surfacesPackageVnd > 0 && (
                      <div className="flex items-center justify-between text-[var(--walnut)]">
                        <span>
                          {t.bom.surfacesPackage} ({surfaceEval.roomAreaM2.toFixed(1)} m²)
                        </span>
                        <span
                          className="font-mono-tech font-semibold"
                          data-testid="boq-surfaces-line"
                        >
                          {formatCurrency(turnkeySummary.surfacesPackageVnd, currency, lang)}
                        </span>
                      </div>
                    )}
                    {surfaceEval && turnkeySummary.surfacesPackageVnd > 0 && (
                      <div className="flex items-center justify-between text-[var(--ink-muted)]">
                        <span>{t.bom.combinedSubtotal}</span>
                        <span className="font-mono-tech font-medium text-[var(--ink)]">
                          {formatCurrency(turnkeySummary.combinedSubtotalVnd, currency, lang)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>{t.bom.installation}</span>
                      <span className="font-mono-tech font-medium text-[var(--ink)]">
                        {formatCurrency(turnkeySummary.installationFeeVnd, currency, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>{t.bom.vat}</span>
                      <span className="font-mono-tech font-medium text-[var(--ink)]">
                        {formatCurrency(turnkeySummary.vatVnd, currency, lang)}
                      </span>
                    </div>
                    <div
                      className="flex items-baseline justify-between border-t pt-3"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span className="text-sm font-semibold">{t.bom.grandTotal}</span>
                      <span
                        className="font-mono-tech text-lg font-semibold text-[var(--ink)]"
                        data-testid="boq-grand-total"
                      >
                        {formatCurrency(turnkeySummary.grandTotalVnd, currency, lang)}
                      </span>
                    </div>
                    <div
                      className="flex items-center justify-between rounded-xl px-3.5 py-2.5"
                      style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                    >
                      <span className="font-semibold">{t.bom.depositLabel}</span>
                      <span
                        className="font-mono-tech text-sm font-bold"
                        data-testid="boq-deposit-total"
                      >
                        {formatCurrency(turnkeySummary.depositVnd, currency, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 font-mono-tech text-[10px] text-[var(--ink-faint)]">
                      <span>{t.bom.carbonLeadNote}</span>
                      <span>
                        {turnkeySummary.totalEmbodiedCarbonKgCo2e.toLocaleString('en-US')} kg CO₂e ·{' '}
                        {turnkeySummary.criticalPathWeeks}w
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Client & Project Details Form (Feeds A4 Proposal PDF) */}
            <form
              onSubmit={handleConfirmProposal}
              className="rounded-2xl border p-5"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                  {t.bom.clientSectionTitle}
                </h3>
                <span className="font-mono-tech text-[11px] font-semibold text-[var(--walnut)]">
                  {proposalCode}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="client-name" className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                    {t.bom.clientName}
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    value={clientInfo.clientName}
                    onChange={(e) =>
                      onChangeClientInfo({ ...clientInfo, clientName: e.target.value })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs outline-none focus:border-[var(--walnut)]"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div>
                  <label htmlFor="client-contact" className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                    {t.bom.clientContact}
                  </label>
                  <input
                    id="client-contact"
                    type="text"
                    value={clientInfo.clientContact}
                    onChange={(e) =>
                      onChangeClientInfo({ ...clientInfo, clientContact: e.target.value })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs outline-none focus:border-[var(--walnut)]"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div>
                  <label htmlFor="project-address" className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                    {t.bom.projectAddress}
                  </label>
                  <input
                    id="project-address"
                    type="text"
                    value={clientInfo.projectAddress}
                    onChange={(e) =>
                      onChangeClientInfo({ ...clientInfo, projectAddress: e.target.value })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs outline-none focus:border-[var(--walnut)]"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
                <div>
                  <label htmlFor="handover-quarter" className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                    {t.bom.handoverQuarter}
                  </label>
                  <input
                    id="handover-quarter"
                    type="text"
                    value={clientInfo.handoverQuarter}
                    onChange={(e) =>
                      onChangeClientInfo({ ...clientInfo, handoverQuarter: e.target.value })
                    }
                    className="h-10 w-full rounded-xl border px-3 text-xs outline-none focus:border-[var(--walnut)]"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  disabled={bomSummary.lines.length === 0}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase text-[#fffdf9] transition-opacity hover:opacity-90 disabled:opacity-45"
                  style={{ backgroundColor: 'var(--sage)' }}
                >
                  <CheckIcon className="h-4 w-4" />
                  <span>{t.bom.reserveSlotBtn}</span>
                </button>
              </div>

              {proposalConfirmed && (
                <div
                  className="mt-4 rounded-xl border p-3.5 text-xs"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage)',
                    color: 'var(--sage)',
                  }}
                >
                  <p className="font-semibold">{t.bom.reservedTitle}</p>
                  <p className="mt-1 opacity-90">{t.bom.reservedDesc}</p>
                </div>
              )}
            </form>
          </div>

          {/* RIGHT 5 COLS: Techcombank VietQR Settlement Card */}
          <div className="lg:col-span-5">
            <div
              className="rounded-2xl border p-5 sm:p-6"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[var(--walnut)]">
                    NAPAS 247 · BIN {VIETQR_BANK_INFO.bankBin}
                  </p>
                  <h3 className="font-display mt-1 text-2xl font-semibold">{t.bom.vietqrTitle}</h3>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{t.bom.vietqrSubtitle}</p>
                </div>
              </div>

              {/* Deposit vs Full Settlement Toggle */}
              <div
                className="mt-4 grid grid-cols-2 gap-1 rounded-full border p-1"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => onChangePaymentMode('deposit')}
                  className="rounded-full py-1.5 text-xs font-semibold transition-all"
                  style={
                    paymentMode === 'deposit'
                      ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  {t.bom.modeDeposit}
                </button>
                <button
                  type="button"
                  onClick={() => onChangePaymentMode('full')}
                  className="rounded-full py-1.5 text-xs font-semibold transition-all"
                  style={
                    paymentMode === 'full'
                      ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  {t.bom.modeFull}
                </button>
              </div>

              {/* Crisp Offline Vector QR Frame */}
              <div className="mt-5 flex flex-col items-center rounded-2xl border bg-[#ffffff] p-5 text-[#1c1917]" style={{ borderColor: 'var(--border)' }}>
                <QrCodeSvg value={vietQrPayload} size={196} />
                <p className="font-mono-tech mt-3 text-[11px] font-semibold tracking-wider text-[#7c5335]">
                  TECHCOMBANK · {VIETQR_BANK_INFO.accountNumber}
                </p>
                <p className="font-mono-tech text-[10px] uppercase tracking-widest text-[#5d544a]">
                  {VIETQR_BANK_INFO.accountName}
                </p>
              </div>

              {/* Bank Ledger Details */}
              <div className="mt-5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[var(--ink-muted)]">{t.bom.bankLabel}</span>
                  <span className="font-semibold">
                    {VIETQR_BANK_INFO.bankName} ({VIETQR_BANK_INFO.bankBin})
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[var(--ink-muted)]">{t.bom.accountLabel}</span>
                  <span className="font-mono-tech font-semibold">{VIETQR_BANK_INFO.accountNumber}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[var(--ink-muted)]">{t.bom.holderLabel}</span>
                  <span className="font-mono-tech font-semibold">{VIETQR_BANK_INFO.accountName}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--border)' }}>
                  <span className="text-[var(--ink-muted)]">{t.bom.memoLabel}</span>
                  <span className="font-mono-tech font-semibold text-[var(--walnut)]">{transferMemo}</span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-medium text-[var(--ink-muted)]">{t.bom.amountDueLabel}</span>
                  <span className="font-mono-tech text-base font-bold text-[var(--ink)]">
                    {formatCurrency(amountDueVnd, currency, lang)}
                  </span>
                </div>
              </div>

              {/* Quick Copy & Download Actions */}
              <div className="mt-5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(VIETQR_BANK_INFO.accountNumber, 'account')}
                  className="inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-2 text-[11px] font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                  style={{ backgroundColor: 'var(--bg)' }}
                >
                  {copiedField === 'account' ? (
                    <CheckIcon className="h-3.5 w-3.5 text-[var(--sage)]" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )}
                  <span className="truncate">
                    {copiedField === 'account' ? t.bom.copied : t.bom.copyAccount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(transferMemo, 'memo')}
                  className="inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-2 text-[11px] font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                  style={{ backgroundColor: 'var(--bg)' }}
                >
                  {copiedField === 'memo' ? (
                    <CheckIcon className="h-3.5 w-3.5 text-[var(--sage)]" />
                  ) : (
                    <CopyIcon className="h-3.5 w-3.5" />
                  )}
                  <span className="truncate">
                    {copiedField === 'memo' ? t.bom.copied : t.bom.copyMemo}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQrSvg}
                  className="inline-flex items-center justify-center gap-1 rounded-full border px-2.5 py-2 text-[11px] font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                  style={{ backgroundColor: 'var(--bg)' }}
                >
                  <DownloadIcon className="h-3.5 w-3.5" />
                  <span className="truncate">{t.bom.downloadQr}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
