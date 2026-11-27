import { getFurnitureById } from '../engines/catalog';
import type {
  MaterialSpecEvaluation,
  TurnkeyCombinedBoqSummary,
} from '../engines/materialOptimizerEngine';
import {
  getFabricFinish,
  getWoodFinish,
  type FabricFinishId,
  type WoodFinishId,
} from '../engines/materials';
import { formatCurrency, type BomSummary, type CurrencyCode } from '../engines/pricing';
import {
  getItemBoundingBox,
  type PlacedFurniture,
  type RoomDimensions,
  type RoomMetrics,
} from '../engines/roomPlanner';
import { buildVietQrEmvPayload, formatTransferMemo, VIETQR_BANK_INFO } from '../engines/vietqr';
import type { Language, Translations } from '../i18n/translations';
import type { ClientProposalInfo } from './BomCheckoutSection';
import { PlacedFurnitureCad } from './FurnitureCadSvg';
import { BrandMarkIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

interface PrintableProposalProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  proposalCode: string;
  projectTitle: string;
  room: RoomDimensions;
  items: PlacedFurniture[];
  metrics: RoomMetrics;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  bomSummary: BomSummary;
  turnkeySummary: TurnkeyCombinedBoqSummary;
  surfaceEval: MaterialSpecEvaluation | null;
  clientInfo: ClientProposalInfo;
  paymentMode: 'deposit' | 'full';
}

export function PrintableProposal({
  t,
  lang,
  currency,
  proposalCode,
  projectTitle,
  room,
  items,
  metrics,
  woodId,
  fabricId,
  bomSummary,
  turnkeySummary,
  surfaceEval,
  clientInfo,
  paymentMode,
}: PrintableProposalProps) {
  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);
  const amountDueVnd =
    paymentMode === 'deposit' ? turnkeySummary.depositVnd : turnkeySummary.grandTotalVnd;
  const qrPayload = buildVietQrEmvPayload(amountDueVnd, proposalCode);
  const issueDate = new Date().toISOString().slice(0, 10);

  const scale = 70;
  const pad = 28;
  const roomW = room.widthM * scale;
  const roomH = room.depthM * scale;
  const ordered = [...items].sort((a, b) => {
    const aRug = getFurnitureById(a.catalogId).isRug ? 0 : 1;
    const bRug = getFurnitureById(b.catalogId).isRug ? 0 : 1;
    return aRug - bRug;
  });

  return (
    <article className="print-proposal-sheet mx-auto max-w-[190mm] bg-white text-[#1c1917]">
      {/* Architectural A4 Masthead */}
      <header className="flex items-start justify-between border-b-2 border-[#1c1917] pb-4">
        <div className="flex items-center gap-3">
          <BrandMarkIcon className="h-9 w-9 text-[#7c5335]" />
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[0.14em] uppercase">
              NORDIC ATELIER
            </h1>
            <p className="font-mono-tech text-[9px] tracking-[0.16em] uppercase text-[#5d544a]">
              {t.print.docTitle}
            </p>
          </div>
        </div>
        <div className="text-right font-mono-tech text-[10px]">
          <p className="font-bold text-[#7c5335]">
            {t.print.proposalCodeLabel}: {proposalCode}
          </p>
          <p className="text-[#5d544a]">
            {t.print.dateLabel}: {issueDate}
          </p>
        </div>
      </header>

      {/* Client Metadata Strip */}
      <section className="mt-4 grid grid-cols-3 gap-4 border-b border-[#ddd4c7] pb-3 text-[11px]">
        <div>
          <p className="font-mono-tech text-[9px] uppercase text-[#8c8276]">{t.print.clientLabel}</p>
          <p className="font-semibold">{clientInfo.clientName || 'Private Collector'}</p>
          <p className="text-[#5d544a]">{clientInfo.clientContact}</p>
        </div>
        <div>
          <p className="font-mono-tech text-[9px] uppercase text-[#8c8276]">{t.print.addressLabel}</p>
          <p className="font-semibold">{clientInfo.projectAddress || projectTitle}</p>
        </div>
        <div>
          <p className="font-mono-tech text-[9px] uppercase text-[#8c8276]">{t.print.handoverLabel}</p>
          <p className="font-semibold">{clientInfo.handoverQuarter || 'Q2 2027'}</p>
        </div>
      </section>

      {/* 01 · Spatial Floorplan + 02 · Material Schedule */}
      <section className="mt-4 grid grid-cols-12 gap-5">
        <div className="col-span-7">
          <h2 className="font-mono-tech text-[10px] font-bold tracking-[0.14em] uppercase text-[#7c5335]">
            {t.print.spatialSummary}
          </h2>
          <div className="mt-2 rounded-lg border border-[#ddd4c7] bg-[#f6f3ee] p-3">
            <svg
              viewBox={`0 0 ${roomW + pad * 2} ${roomH + pad * 2}`}
              className="mx-auto max-h-[210px] w-full"
            >
              <rect
                x={pad}
                y={pad}
                width={roomW}
                height={roomH}
                fill="#fffdf9"
                stroke="#1c1917"
                strokeWidth="2.2"
              />
              {ordered.map((placed) => {
                const box = getItemBoundingBox(placed);
                return (
                  <PlacedFurnitureCad
                    key={placed.instanceId}
                    catalogId={placed.catalogId}
                    woodId={woodId}
                    fabricId={fabricId}
                    xPx={pad + box.x * scale}
                    yPx={pad + box.y * scale}
                    boxWidthPx={box.width * scale}
                    boxDepthPx={box.depth * scale}
                    rotation={placed.rotation}
                    scale={scale}
                  />
                );
              })}
              <text
                x={pad + roomW / 2}
                y={16}
                textAnchor="middle"
                fontSize="9"
                fontFamily="monospace"
                fill="#5d544a"
              >
                {room.widthM.toFixed(1)}m × {room.depthM.toFixed(1)}m ({metrics.areaM2.toFixed(2)} m²)
              </text>
            </svg>
            <div className="mt-2 flex justify-between font-mono-tech text-[9px] text-[#5d544a]">
              <span>AREA: {metrics.areaM2.toFixed(2)} m²</span>
              <span>SOLID: {metrics.solidFootprintM2.toFixed(2)} m²</span>
              <span>FLOW: {metrics.circulationRatioPct.toFixed(1)}%</span>
              <span>COLLISIONS: {metrics.collisions.length}</span>
            </div>
          </div>
        </div>

        <div className="col-span-5">
          <h2 className="font-mono-tech text-[10px] font-bold tracking-[0.14em] uppercase text-[#7c5335]">
            {t.print.materialSchedule}
          </h2>
          <div className="mt-2 space-y-2.5 text-[11px]">
            <div className="flex items-center gap-2.5 rounded-lg border border-[#ddd4c7] p-2.5">
              <span
                className="h-9 w-9 shrink-0 rounded border border-[#bfb2a0]"
                style={{ backgroundColor: wood.swatchHex }}
              />
              <div>
                <p className="font-semibold">{lang === 'vi' ? wood.nameVi : wood.nameEn}</p>
                <p className="font-mono-tech text-[9px] text-[#5d544a]">
                  {wood.code} · {wood.multiplier.toFixed(2)}× · {wood.vocRating}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-[#ddd4c7] p-2.5">
              <span
                className="h-9 w-9 shrink-0 rounded border border-[#bfb2a0]"
                style={{ backgroundColor: fabric.swatchHex }}
              />
              <div>
                <p className="font-semibold">{lang === 'vi' ? fabric.nameVi : fabric.nameEn}</p>
                <p className="font-mono-tech text-[9px] text-[#5d544a]">
                  {fabric.code} · {fabric.multiplier.toFixed(2)}×
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03 · Itemized BOM Table */}
      <section className="mt-5">
        <h2 className="font-mono-tech text-[10px] font-bold tracking-[0.14em] uppercase text-[#7c5335]">
          {t.print.bomSchedule}
        </h2>
        <table className="mt-2 w-full border-collapse border border-[#ddd4c7] text-[10px]">
          <thead>
            <tr className="bg-[#f6f3ee] font-mono-tech text-[9px] uppercase text-[#5d544a]">
              <th className="border border-[#ddd4c7] px-2 py-1.5 text-left">SKU</th>
              <th className="border border-[#ddd4c7] px-2 py-1.5 text-left">{t.bom.colItem}</th>
              <th className="border border-[#ddd4c7] px-2 py-1.5 text-left">{t.bom.colFinish}</th>
              <th className="border border-[#ddd4c7] px-2 py-1.5 text-center">{t.bom.colQty}</th>
              <th className="border border-[#ddd4c7] px-2 py-1.5 text-right">{t.bom.colTotal}</th>
            </tr>
          </thead>
          <tbody>
            {bomSummary.lines.map((line) => (
              <tr key={line.key}>
                <td className="border border-[#ddd4c7] px-2 py-1.5 font-mono-tech">{line.sku}</td>
                <td className="border border-[#ddd4c7] px-2 py-1.5 font-medium">
                  {lang === 'vi' ? line.nameVi : line.nameEn}
                </td>
                <td className="border border-[#ddd4c7] px-2 py-1.5 text-[#5d544a]">
                  {lang === 'vi' ? line.woodNameVi : line.woodNameEn} /{' '}
                  {lang === 'vi' ? line.fabricNameVi : line.fabricNameEn}
                </td>
                <td className="border border-[#ddd4c7] px-2 py-1.5 text-center font-mono-tech">
                  {line.quantity}
                </td>
                <td className="border border-[#ddd4c7] px-2 py-1.5 text-right font-mono-tech">
                  {formatCurrency(line.lineTotalVnd, currency, lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-2.5 ml-auto w-72 space-y-1 text-[10px]">
          <div className="flex justify-between">
            <span>{t.bom.subtotal}</span>
            <span className="font-mono-tech">{formatCurrency(turnkeySummary.furnitureSubtotalVnd, currency, lang)}</span>
          </div>
          {surfaceEval && turnkeySummary.surfacesPackageVnd > 0 && (
            <div className="flex justify-between text-[#7c5335]">
              <span>{t.bom.surfacesPackage}</span>
              <span className="font-mono-tech">
                {formatCurrency(turnkeySummary.surfacesPackageVnd, currency, lang)}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span>{t.bom.installation}</span>
            <span className="font-mono-tech">
              {formatCurrency(turnkeySummary.installationFeeVnd, currency, lang)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{t.bom.vat}</span>
            <span className="font-mono-tech">{formatCurrency(turnkeySummary.vatVnd, currency, lang)}</span>
          </div>
          <div className="flex justify-between border-t border-[#1c1917] pt-1 font-bold text-xs">
            <span>{t.bom.grandTotal}</span>
            <span className="font-mono-tech">{formatCurrency(turnkeySummary.grandTotalVnd, currency, lang)}</span>
          </div>
          <div className="flex justify-between font-bold text-[#4d6b53]">
            <span>{t.bom.depositLabel}</span>
            <span className="font-mono-tech">{formatCurrency(turnkeySummary.depositVnd, currency, lang)}</span>
          </div>
        </div>
      </section>

      {/* 04 · Settlement VietQR + Sign-Off */}
      <section className="mt-5 flex items-center justify-between gap-6 border-t border-[#ddd4c7] pt-4">
        <div className="flex items-center gap-4">
          <div className="rounded-lg border border-[#ddd4c7] p-1.5">
            <QrCodeSvg value={qrPayload} size={96} />
          </div>
          <div className="text-[10px]">
            <p className="font-mono-tech font-bold uppercase text-[#7c5335]">
              {t.print.settlementTitle}
            </p>
            <p className="mt-1">
              {VIETQR_BANK_INFO.bankName} ({VIETQR_BANK_INFO.bankBin}) ·{' '}
              <strong className="font-mono-tech">{VIETQR_BANK_INFO.accountNumber}</strong>
            </p>
            <p>{VIETQR_BANK_INFO.accountName}</p>
            <p className="font-mono-tech mt-1 text-[#5d544a]">
              MEMO: {formatTransferMemo(proposalCode)} · DUE:{' '}
              {formatCurrency(amountDueVnd, currency, lang)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 text-center text-[10px]">
          <div>
            <div className="h-12 border-b border-[#8c8276] w-32" />
            <p className="mt-1 text-[#5d544a]">{t.print.signatureClient}</p>
          </div>
          <div>
            <div className="h-12 border-b border-[#8c8276] w-32" />
            <p className="mt-1 text-[#5d544a]">{t.print.signatureArchitect}</p>
          </div>
        </div>
      </section>
    </article>
  );
}
