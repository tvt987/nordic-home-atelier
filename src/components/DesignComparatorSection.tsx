import { useMemo } from 'react';
import {
  buildPackageDeltaTable,
  evaluateConfigurationSnapshot,
  NORDIC_DESIGN_PACKAGES,
  type ConfigurationSnapshot,
  type NordicPackageId,
} from '../engines/designPackages';
import { getFabricFinish, getWoodFinish } from '../engines/materials';
import { formatCurrency, type CurrencyCode } from '../engines/pricing';
import type { PlacedFurniture } from '../engines/roomPlanner';
import type { Language } from '../i18n/translations';
import { CheckIcon } from './Icons';

export interface DesignComparatorSectionProps {
  lang: Language;
  currency: CurrencyCode;
  roomAreaM2: number;
  items: readonly PlacedFurniture[];
  activePackageId: NordicPackageId | 'custom';
  onApplyPackage: (pkgId: NordicPackageId) => void;
  comparisonSlots: readonly ConfigurationSnapshot[];
  onPinCurrentToSlot: (slotIndex: number) => void;
  onApplyComparisonSlot: (slot: ConfigurationSnapshot) => void;
}

export function DesignComparatorSection({
  lang,
  currency,
  roomAreaM2,
  items,
  activePackageId,
  onApplyPackage,
  comparisonSlots,
  onPinCurrentToSlot,
  onApplyComparisonSlot,
}: DesignComparatorSectionProps) {
  const packageRows = useMemo(
    () => buildPackageDeltaTable(items, roomAreaM2),
    [items, roomAreaM2]
  );

  const evaluatedSlots = useMemo(() => {
    const base = comparisonSlots[0] ? evaluateConfigurationSnapshot(comparisonSlots[0]) : null;
    return comparisonSlots.map((slot) =>
      evaluateConfigurationSnapshot(
        slot,
        base?.turnkey.grandTotalVnd,
        base?.turnkey.totalEmbodiedCarbonKgCo2e
      )
    );
  }, [comparisonSlots]);

  return (
    <section
      id="compare-matrix"
      className="no-print border-b py-14 sm:py-16"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Curated 4 Nordic Design Packages */}
        <div>
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
            <div>
              <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
                {lang === 'vi'
                  ? '03 · GÓI THIẾT KẾ KIẾN TRÚC BẮC ÂU TUYỂN CHỌN'
                  : '03 · CURATED NORDIC ARCHITECTURAL PACKAGES'}
              </p>
              <h2 className="font-display mt-1.5 text-3xl font-medium sm:text-4xl">
                {lang === 'vi'
                  ? 'Đồng Bộ Toàn Bộ Vật Liệu 3D & Chênh Lệch Fit-Out BOM'
                  : 'Full 3D Materiality Switcher & Itemized Fit-Out BOM Delta'}
              </h2>
            </div>
            <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-faint)]">
              {roomAreaM2.toFixed(1)} m² · {items.length}{' '}
              {lang === 'vi' ? 'món nội thất' : 'bespoke pieces'}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {NORDIC_DESIGN_PACKAGES.map((pkg, idx) => {
              const ev = packageRows[idx]!;
              const isActive = activePackageId === pkg.id;
              return (
                <article
                  key={pkg.id}
                  className="flex flex-col justify-between rounded-2xl border p-4 transition-all"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: isActive ? 'var(--walnut)' : 'var(--border)',
                    boxShadow: isActive ? 'var(--shadow-soft)' : undefined,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[var(--walnut)]">
                        {pkg.code}
                      </span>
                      {isActive && (
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase"
                          style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                        >
                          <CheckIcon className="h-3 w-3" />
                          Active in 3D
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-2 text-2xl font-semibold">
                      {lang === 'vi' ? pkg.nameVi : pkg.nameEn}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {lang === 'vi' ? pkg.taglineVi : pkg.taglineEn}
                    </p>

                    <div className="mt-3 flex items-center gap-1.5">
                      {pkg.swatchStrip.map((hex, sIdx) => (
                        <span
                          key={`${pkg.id}-sw-${sIdx}`}
                          className="h-5 flex-1 rounded-md border"
                          style={{ backgroundColor: hex, borderColor: 'var(--border-strong)' }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 border-t pt-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        {lang === 'vi' ? 'Tổng Trọn Gói' : 'Turnkey Total'}
                      </span>
                      <span className="font-mono-tech text-sm font-bold text-[var(--ink)]">
                        {formatCurrency(ev.turnkey.grandTotalVnd, currency, lang)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--ink-faint)]">
                      <span>
                        {ev.deltaVsBaselineVnd === 0
                          ? lang === 'vi'
                            ? 'Chuẩn gốc'
                            : 'Baseline'
                          : `${ev.deltaVsBaselineVnd > 0 ? '+' : ''}${formatCurrency(ev.deltaVsBaselineVnd, currency, lang)}`}
                      </span>
                      <span>
                        {ev.turnkey.criticalPathWeeks}w · {ev.turnkey.totalEmbodiedCarbonKgCo2e} kgCO2e
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyPackage(pkg.id)}
                      className="mt-1 w-full rounded-full py-2 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.12em] transition-opacity hover:opacity-90 cursor-pointer"
                      style={
                        isActive
                          ? { backgroundColor: 'var(--sage)', color: '#fffdf9' }
                          : { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                      }
                    >
                      {isActive
                        ? lang === 'vi'
                          ? 'Đang Hiển Thị Trong 3D'
                          : 'Active in 3D Loft'
                        : lang === 'vi'
                          ? 'Áp Dụng Vào 3D Loft'
                          : 'Apply to 3D Loft'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* 3-Configuration Side-by-Side Comparator */}
        <div>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
                {lang === 'vi'
                  ? '05 · SO SÁNH SONG SONG 3 PHƯƠNG ÁN'
                  : '05 · 3-CONFIGURATION SIDE-BY-SIDE COMPARATOR'}
              </p>
              <h2 className="font-display mt-1.5 text-3xl font-medium sm:text-4xl">
                {lang === 'vi'
                  ? 'Chi Phí, Tiến Độ, Carbon & Độ Bền Vật Liệu'
                  : 'Investment, Lead-Time, Embodied Carbon & Durability'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {[0, 1, 2].map((slotIdx) => (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => onPinCurrentToSlot(slotIdx)}
                  className="font-mono-tech rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] cursor-pointer"
                  style={{ backgroundColor: 'var(--surface)' }}
                >
                  {lang === 'vi' ? `Lưu hiện tại -> Cột #${slotIdx + 1}` : `Pin Current -> Slot #${slotIdx + 1}`}
                </button>
              ))}
            </div>
          </div>

          <div
            className="mt-6 overflow-x-auto rounded-2xl border"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className="border-b font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-faint)]"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
                >
                  <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Chỉ Số Đánh Giá' : 'Specification Metric'}</th>
                  {evaluatedSlots.map((ev, idx) => (
                    <th key={ev.snapshot.id} className="px-4 py-3 font-semibold text-[var(--ink)]">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          #{idx + 1} · {lang === 'vi' ? ev.snapshot.labelVi : ev.snapshot.labelEn}
                        </span>
                        <button
                          type="button"
                          onClick={() => onApplyComparisonSlot(ev.snapshot)}
                          className="rounded-full px-2.5 py-0.5 text-[9px] font-semibold uppercase cursor-pointer"
                          style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
                        >
                          {lang === 'vi' ? 'Nạp 3D' : 'Load 3D'}
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <td className="px-4 py-3 font-medium text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Gỗ & Vải Chủ Đạo' : 'Primary Timber & Textile'}
                  </td>
                  {evaluatedSlots.map((ev) => (
                    <td key={`${ev.snapshot.id}-mat`} className="px-4 py-3">
                      <span className="block font-medium">
                        {lang === 'vi' ? getWoodFinish(ev.snapshot.woodId).nameVi : getWoodFinish(ev.snapshot.woodId).nameEn}
                      </span>
                      <span className="block text-[11px] text-[var(--ink-faint)]">
                        {lang === 'vi' ? getFabricFinish(ev.snapshot.fabricId).nameVi : getFabricFinish(ev.snapshot.fabricId).nameEn}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <td className="px-4 py-3 font-medium text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Tổng Dự Toán Trọn Gói' : 'Turnkey Grand Total'}
                  </td>
                  {evaluatedSlots.map((ev) => (
                    <td key={`${ev.snapshot.id}-tot`} className="font-mono-tech px-4 py-3 text-sm font-bold text-[var(--ink)]">
                      {formatCurrency(ev.turnkey.grandTotalVnd, currency, lang)}
                      <span className="block text-[10px] font-normal text-[var(--ink-faint)]">
                        {formatCurrency(ev.pricePerM2Vnd, currency, lang)} / m²
                      </span>
                    </td>
                  ))}
                </tr>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <td className="px-4 py-3 font-medium text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Tiến Độ Hoàn Thiện' : 'Critical-Path Lead Time'}
                  </td>
                  {evaluatedSlots.map((ev) => (
                    <td key={`${ev.snapshot.id}-lead`} className="font-mono-tech px-4 py-3 font-semibold">
                      {ev.turnkey.criticalPathWeeks} {lang === 'vi' ? 'tuần' : 'weeks'}
                    </td>
                  ))}
                </tr>
                <tr className="border-b" style={{ borderColor: 'var(--border)' }}>
                  <td className="px-4 py-3 font-medium text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Dấu Chân Carbon Vật Liệu' : 'Embodied Carbon Footprint'}
                  </td>
                  {evaluatedSlots.map((ev) => (
                    <td key={`${ev.snapshot.id}-carb`} className="font-mono-tech px-4 py-3 font-semibold">
                      {ev.turnkey.totalEmbodiedCarbonKgCo2e.toLocaleString('en-US')} kgCO2e
                      <span className="block text-[10px] font-normal text-[var(--ink-faint)]">
                        {ev.carbonPerM2Kg.toFixed(1)} kgCO2e / m²
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[var(--ink-muted)]">
                    {lang === 'vi' ? 'Độ Bền & Điểm Thẩm Mỹ' : 'Durability & Aesthetic Index'}
                  </td>
                  {evaluatedSlots.map((ev) => (
                    <td key={`${ev.snapshot.id}-dur`} className="font-mono-tech px-4 py-3 font-semibold text-[var(--sage)]">
                      {ev.durabilityRating.toFixed(1)} / 10 Dur · {ev.aestheticRating.toFixed(1)} / 10 Aes
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
