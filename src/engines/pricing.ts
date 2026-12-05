import { getFurnitureById, type FurnitureId } from './catalog';
import {
  computeMaterialMultiplier,
  getFabricFinish,
  getWoodFinish,
  type FabricFinishId,
  type WoodFinishId,
} from './materials';
import type { PlacedFurniture } from './roomPlanner';

export type CurrencyCode = 'VND' | 'USD' | 'EUR' | 'DKK';

export const CURRENCY_CODES: readonly CurrencyCode[] = ['USD', 'EUR', 'VND', 'DKK'] as const;

export const VND_PER_USD = 25_400;
export const VND_PER_EUR = 27_600;
export const VND_PER_DKK = 3_700;
export const INSTALLATION_RATE = 0.06; // 6% architectural white-glove installation
export const VAT_RATE = 0.08; // 8% Vietnam architectural VAT
export const DEPOSIT_RATE = 0.3; // 30% bespoke joinery deposit

export interface BomCartEntry {
  key: string;
  catalogId: FurnitureId;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  quantity: number;
}

export interface PricedBomLine {
  key: string;
  sku: string;
  catalogId: FurnitureId;
  nameEn: string;
  nameVi: string;
  dimensionsLabel: string;
  woodId: WoodFinishId;
  woodNameEn: string;
  woodNameVi: string;
  fabricId: FabricFinishId;
  fabricNameEn: string;
  fabricNameVi: string;
  multiplier: number;
  quantity: number;
  unitPriceVnd: number;
  lineTotalVnd: number;
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface BomSummary {
  lines: PricedBomLine[];
  totalUnits: number;
  subtotalVnd: number;
  installationFeeVnd: number;
  vatVnd: number;
  grandTotalVnd: number;
  depositVnd: number;
  subtotalUsd: number;
  grandTotalUsd: number;
  depositUsd: number;
}

export function roundVndTo100k(amount: number): number {
  return Math.round(amount / 100_000) * 100_000;
}

export function convertVndToUsd(amountVnd: number): number {
  return Math.round(amountVnd / VND_PER_USD);
}

export function convertVndToEur(amountVnd: number): number {
  return Math.round(amountVnd / VND_PER_EUR);
}

export function convertVndToDkk(amountVnd: number): number {
  return Math.round(amountVnd / VND_PER_DKK);
}

export function convertVndToCurrency(amountVnd: number, currency: CurrencyCode): number {
  if (currency === 'USD') return convertVndToUsd(amountVnd);
  if (currency === 'EUR') return convertVndToEur(amountVnd);
  if (currency === 'DKK') return convertVndToDkk(amountVnd);
  return Math.round(amountVnd);
}

export function computeUnitPriceVnd(
  catalogId: FurnitureId,
  woodId: WoodFinishId,
  fabricId: FabricFinishId
): number {
  const item = getFurnitureById(catalogId);
  const multiplier = computeMaterialMultiplier(woodId, fabricId, item.materialProfile);
  return roundVndTo100k(item.basePriceVnd * multiplier);
}

export function makeBomEntryKey(
  catalogId: FurnitureId,
  woodId: WoodFinishId,
  fabricId: FabricFinishId
): string {
  return `${catalogId}::${woodId}::${fabricId}`;
}

export function buildBomFromPlacedRoom(
  placedItems: readonly PlacedFurniture[],
  woodId: WoodFinishId,
  fabricId: FabricFinishId
): BomCartEntry[] {
  const counts = new Map<FurnitureId, number>();
  for (const placed of placedItems) {
    counts.set(placed.catalogId, (counts.get(placed.catalogId) ?? 0) + 1);
  }
  const entries: BomCartEntry[] = [];
  for (const [catalogId, quantity] of counts.entries()) {
    entries.push({
      key: makeBomEntryKey(catalogId, woodId, fabricId),
      catalogId,
      woodId,
      fabricId,
      quantity,
    });
  }
  return entries;
}

export function calculateBomSummary(entries: readonly BomCartEntry[]): BomSummary {
  const lines: PricedBomLine[] = [];
  let totalUnits = 0;
  let subtotalVnd = 0;

  for (const entry of entries) {
    if (entry.quantity <= 0) continue;
    const item = getFurnitureById(entry.catalogId);
    const wood = getWoodFinish(entry.woodId);
    const fabric = getFabricFinish(entry.fabricId);
    const multiplier = computeMaterialMultiplier(entry.woodId, entry.fabricId, item.materialProfile);
    const unitPriceVnd = computeUnitPriceVnd(entry.catalogId, entry.woodId, entry.fabricId);
    const lineTotalVnd = unitPriceVnd * entry.quantity;

    totalUnits += entry.quantity;
    subtotalVnd += lineTotalVnd;

    lines.push({
      key: entry.key,
      sku: item.sku,
      catalogId: entry.catalogId,
      nameEn: item.nameEn,
      nameVi: item.nameVi,
      dimensionsLabel: `${item.widthM.toFixed(2)} x ${item.depthM.toFixed(2)} x ${item.heightM.toFixed(2)} m`,
      woodId: entry.woodId,
      woodNameEn: wood.nameEn,
      woodNameVi: wood.nameVi,
      fabricId: entry.fabricId,
      fabricNameEn: fabric.nameEn,
      fabricNameVi: fabric.nameVi,
      multiplier,
      quantity: entry.quantity,
      unitPriceVnd,
      lineTotalVnd,
      unitPriceUsd: convertVndToUsd(unitPriceVnd),
      lineTotalUsd: convertVndToUsd(lineTotalVnd),
    });
  }

  const installationFeeVnd = subtotalVnd > 0 ? roundVndTo100k(subtotalVnd * INSTALLATION_RATE) : 0;
  const taxableVnd = subtotalVnd + installationFeeVnd;
  const vatVnd = taxableVnd > 0 ? roundVndTo100k(taxableVnd * VAT_RATE) : 0;
  const grandTotalVnd = subtotalVnd + installationFeeVnd + vatVnd;
  const depositVnd = grandTotalVnd > 0 ? roundVndTo100k(grandTotalVnd * DEPOSIT_RATE) : 0;

  return {
    lines,
    totalUnits,
    subtotalVnd,
    installationFeeVnd,
    vatVnd,
    grandTotalVnd,
    depositVnd,
    subtotalUsd: convertVndToUsd(subtotalVnd),
    grandTotalUsd: convertVndToUsd(grandTotalVnd),
    depositUsd: convertVndToUsd(depositVnd),
  };
}

export function formatCurrency(amountVnd: number, currency: CurrencyCode, lang: 'en' | 'vi'): string {
  const sign = amountVnd < 0 ? '-' : '';
  const absVnd = Math.abs(amountVnd);
  if (currency === 'USD') {
    const usd = convertVndToUsd(absVnd);
    return `${sign}$${usd.toLocaleString('en-US')}`;
  }
  if (currency === 'EUR') {
    const eur = convertVndToEur(absVnd);
    return `${sign}€${eur.toLocaleString('en-US')}`;
  }
  if (currency === 'DKK') {
    const dkk = convertVndToDkk(absVnd);
    return `${sign}${dkk.toLocaleString('en-US')} kr`;
  }
  const formatted = Math.round(absVnd).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  return `${sign}${formatted} VNĐ`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC 4180 compliant BOM CSV prefixed with UTF-8 BOM (\uFEFF)
 * so Vietnamese diacritics open flawlessly in Excel & Google Sheets.
 */
export function exportBomToUtf8Csv(options: {
  proposalCode: string;
  projectTitle: string;
  summary: BomSummary;
  lang: 'en' | 'vi';
}): string {
  const { proposalCode, projectTitle, summary, lang } = options;
  const headers =
    lang === 'vi'
      ? [
          'Mã Đề Xuất',
          'SKU',
          'Hạng Mục Nội Thất',
          'Kích Thước (m)',
          'Vật Liệu Gỗ',
          'Vật Liệu Vải/Da',
          'Hệ Số',
          'Số Lượng',
          'Đơn Giá (VND)',
          'Thành Tiền (VND)',
          'Thành Tiền (USD)',
        ]
      : [
          'Proposal Code',
          'SKU',
          'Furniture Piece',
          'Dimensions (m)',
          'Wood Finish',
          'Fabric Finish',
          'Multiplier',
          'Quantity',
          'Unit Price (VND)',
          'Line Total (VND)',
          'Line Total (USD)',
        ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const line of summary.lines) {
    rows.push(
      [
        proposalCode,
        line.sku,
        lang === 'vi' ? line.nameVi : line.nameEn,
        line.dimensionsLabel,
        lang === 'vi' ? line.woodNameVi : line.woodNameEn,
        lang === 'vi' ? line.fabricNameVi : line.fabricNameEn,
        line.multiplier.toFixed(2),
        line.quantity,
        line.unitPriceVnd,
        line.lineTotalVnd,
        line.lineTotalUsd,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  rows.push(
    [
      proposalCode,
      'SUMMARY',
      `${projectTitle} — ${lang === 'vi' ? 'Lắp đặt kiến trúc (6%)' : 'White-Glove Installation (6%)'}`,
      '',
      '',
      '',
      '',
      '',
      '',
      summary.installationFeeVnd,
      convertVndToUsd(summary.installationFeeVnd),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  rows.push(
    [
      proposalCode,
      'VAT-08',
      lang === 'vi' ? 'Thuế GTGT (8%)' : 'VAT (8%)',
      '',
      '',
      '',
      '',
      '',
      '',
      summary.vatVnd,
      convertVndToUsd(summary.vatVnd),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  rows.push(
    [
      proposalCode,
      'TOTAL',
      lang === 'vi' ? 'Tổng Giá Trị Dự Toán' : 'Grand Total Investment',
      '',
      '',
      '',
      '',
      summary.totalUnits,
      '',
      summary.grandTotalVnd,
      summary.grandTotalUsd,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  rows.push(
    [
      proposalCode,
      'DEPOSIT-30',
      lang === 'vi' ? 'Đặt Cọc Sản Xuất (30%)' : 'Bespoke Production Deposit (30%)',
      '',
      '',
      '',
      '',
      '',
      '',
      summary.depositVnd,
      summary.depositUsd,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return `\uFEFF${rows.join('\r\n')}`;
}
