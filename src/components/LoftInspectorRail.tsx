import { useMemo, useRef, useState } from 'react';
import {
  defaultEscrowStore,
  reserveStudioOrderSlot,
  STUDIO_CONSULTATION_SLOTS,
  type ApiRuntimeMode,
  type StudioOrderReserveResponse,
} from '../engines/apiClient';
import { getFurnitureById } from '../engines/catalog';
import type { GlazingType, LatitudePreset } from '../engines/daylightErgonomicsEngine';
import {
  ARCHITECTURAL_SURFACES,
  buildPackageDeltaTable,
  computeFloorplanSunPolygon,
  computeRulerMeasurement,
  evaluateConfigurationSnapshot,
  exportSpecificationJson,
  exportSpecificationMarkdown,
  formatRulerLength,
  getArchitecturalSurface,
  NORDIC_DESIGN_PACKAGES,
  type ArchitecturalSurfaceId,
  type CircadianEnergyResult,
  type ConfigurationSnapshot,
  type MeasurementUnit,
  type NordicPackageId,
  type RulerMeasurement,
  type RulerPoint2D,
} from '../engines/designPackages';
import {
  FABRIC_FINISHES,
  getFabricFinish,
  getWoodFinish,
  WOOD_FINISHES,
  type FabricFinishId,
  type WoodFinishId,
} from '../engines/materials';
import {
  MATERIAL_TIERS,
  MAX_KELVIN,
  MIN_KELVIN,
  type MaterialSpecEvaluation,
  type MaterialTierId,
  type SurfaceCategoryId,
  type SurfaceTierSelection,
  type TurnkeyCombinedBoqSummary,
} from '../engines/materialOptimizerEngine';
import {
  computeUnitPriceVnd,
  exportBomToUtf8Csv,
  formatCurrency,
  type BomSummary,
  type CurrencyCode,
} from '../engines/pricing';
import {
  getItemBoundingBox,
  nudgeItem,
  rotateItem90,
  type PlacedFurniture,
  type RoomDimensions,
  type RoomMetrics,
} from '../engines/roomPlanner';
import type { Language } from '../i18n/translations';
import type { ClientProposalInfo } from './BomCheckoutSection';
import { PlacedFurnitureCad } from './FurnitureCadSvg';
import {
  CheckIcon,
  DownloadIcon,
  PrinterIcon,
  RotateCwIcon,
  TrashIcon,
  TriangleRulerIcon,
} from './Icons';
import type { WorkbenchDrawerTab } from './Navbar';

export interface LoftInspectorRailProps {
  lang: Language;
  currency: CurrencyCode;
  apiMode: ApiRuntimeMode;
  activeTab: WorkbenchDrawerTab;
  onChangeTab: (tab: WorkbenchDrawerTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  room: RoomDimensions;
  items: PlacedFurniture[];
  onChangeItems: (items: PlacedFurniture[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  selectedSurface: ArchitecturalSurfaceId | null;
  onSelectSurface: (s: ArchitecturalSurfaceId | null) => void;
  woodId: WoodFinishId;
  onSelectWood: (w: WoodFinishId) => void;
  fabricId: FabricFinishId;
  onSelectFabric: (f: FabricFinishId) => void;
  surfaceSelection: SurfaceTierSelection;
  onChangeSurfaceSelection: (sel: SurfaceTierSelection) => void;
  activePackageId: NordicPackageId | 'custom';
  onApplyPackage: (pkgId: NordicPackageId) => void;
  solarHour: number;
  onChangeSolarHour: (h: number) => void;
  kelvin: number;
  onChangeKelvin: (k: number) => void;
  glazingType: GlazingType;
  onChangeGlazingType: (g: GlazingType) => void;
  latitudePreset: LatitudePreset;
  onChangeLatitudePreset: (l: LatitudePreset) => void;
  circadian: CircadianEnergyResult;
  metrics: RoomMetrics;
  bomSummary: BomSummary;
  surfaceEval: MaterialSpecEvaluation;
  turnkeySummary: TurnkeyCombinedBoqSummary;
  comparisonSlots: readonly ConfigurationSnapshot[];
  onPinCurrentToSlot: (slotIndex: number) => void;
  onApplyComparisonSlot: (slot: ConfigurationSnapshot) => void;
  rulerMode: boolean;
  onToggleRulerMode: () => void;
  measurementUnit: MeasurementUnit;
  onChangeMeasurementUnit: (u: MeasurementUnit) => void;
  measurements: readonly RulerMeasurement[];
  onAddMeasurement: (m: RulerMeasurement) => void;
  onClearMeasurements: () => void;
  proposalCode: string;
  projectTitle: string;
  clientInfo: ClientProposalInfo;
  onChangeClientInfo: (info: ClientProposalInfo) => void;
  reservationId: string | null;
  onReservationConfirmed: (id: string) => void;
  onPrintProposal: () => void;
}

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function LoftInspectorRail({
  lang,
  currency,
  apiMode,
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
  room,
  items,
  onChangeItems,
  selectedId,
  onSelectId,
  selectedSurface,
  onSelectSurface,
  woodId,
  onSelectWood,
  fabricId,
  onSelectFabric,
  surfaceSelection,
  onChangeSurfaceSelection,
  activePackageId,
  onApplyPackage,
  solarHour,
  onChangeSolarHour,
  kelvin,
  onChangeKelvin,
  glazingType,
  onChangeGlazingType,
  latitudePreset,
  onChangeLatitudePreset,
  circadian,
  metrics,
  bomSummary,
  surfaceEval,
  turnkeySummary,
  comparisonSlots,
  onPinCurrentToSlot,
  onApplyComparisonSlot,
  rulerMode,
  onToggleRulerMode,
  measurementUnit,
  onChangeMeasurementUnit,
  measurements,
  onAddMeasurement,
  onClearMeasurements,
  proposalCode,
  projectTitle,
  clientInfo,
  onChangeClientInfo,
  reservationId,
  onReservationConfirmed,
  onPrintProposal,
}: LoftInspectorRailProps) {
  const cadSvgRef = useRef<SVGSVGElement | null>(null);
  const [cadRulerA, setCadRulerA] = useState<RulerPoint2D | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(STUDIO_CONSULTATION_SLOTS[0]!.slotId);
  const [orderStatus, setOrderStatus] = useState<StudioOrderReserveResponse | null>(null);
  const [lastIdemKey, setLastIdemKey] = useState<string>(`nordic-escrow-${proposalCode.toLowerCase()}-01`);

  const selectedItem = useMemo(
    () => items.find((it) => it.instanceId === selectedId) ?? null,
    [items, selectedId]
  );

  const packageDeltas = useMemo(
    () => (activeTab === 'packages' ? buildPackageDeltaTable(items, metrics.areaM2) : []),
    [activeTab, items, metrics.areaM2]
  );

  const evaluatedSlots = useMemo(() => {
    if (activeTab !== 'compare') return [];
    const base = comparisonSlots[0]
      ? evaluateConfigurationSnapshot(comparisonSlots[0])
      : null;
    return comparisonSlots.map((slot) =>
      evaluateConfigurationSnapshot(
        slot,
        base?.turnkey.grandTotalVnd,
        base?.turnkey.totalEmbodiedCarbonKgCo2e
      )
    );
  }, [activeTab, comparisonSlots]);

  const sunPoly = useMemo(
    () =>
      activeTab === 'cad'
        ? computeFloorplanSunPolygon(room, solarHour)
        : { visible: false, points: [] as Array<{ xM: number; yM: number }>, tintHex: '#f0b865', opacity: 0, depthM: 0 },
    [activeTab, room, solarHour]
  );

  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);

  const handleSurfaceTierChange = (cat: SurfaceCategoryId, tier: MaterialTierId) => {
    onChangeSurfaceSelection({ ...surfaceSelection, [cat]: tier });
  };

  const handleCadClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = cadSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scale = 64;
    const pad = 26;
    const vbW = room.widthM * scale + pad * 2;
    const vbH = room.depthM * scale + pad * 2;
    const ux = ((e.clientX - rect.left) / Math.max(1, rect.width)) * vbW;
    const uy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * vbH;
    const xM = Math.round(Math.max(0, Math.min(room.widthM, (ux - pad) / scale)) * 100) / 100;
    const yM = Math.round(Math.max(0, Math.min(room.depthM, (uy - pad) / scale)) * 100) / 100;

    if (rulerMode) {
      if (!cadRulerA) {
        setCadRulerA({ xM, yM });
      } else {
        const m = computeRulerMeasurement(`M-${measurements.length + 1}`, cadRulerA, { xM, yM });
        if (m.lengthM >= 0.05) onAddMeasurement(m);
        setCadRulerA(null);
      }
    }
  };

  const handleSubmitOrder = async (modeAction: 'book' | 'replay' | 'contend-409') => {
    const slot =
      STUDIO_CONSULTATION_SLOTS.find((s) => s.slotId === selectedSlotId) ??
      STUDIO_CONSULTATION_SLOTS[0]!;
    const email = clientInfo.clientContact.includes('@')
      ? clientInfo.clientContact.split('·').pop()!.trim()
      : 'client@nordic-atelier.dk';

    const idemKey =
      modeAction === 'replay'
        ? lastIdemKey
        : modeAction === 'contend-409'
          ? `contender-race-${Date.now().toString(36)}`
          : `escrow-${slot.slotId.toLowerCase()}-${Date.now().toString(36)}`;

    if (modeAction === 'book') {
      setLastIdemKey(idemKey);
    }

    const resp = await reserveStudioOrderSlot(
      idemKey,
      {
        slotId: slot.slotId,
        slotStartUtc: slot.slotStartUtc,
        studioLocation: slot.studioLocation,
        clientName: modeAction === 'contend-409' ? 'Competing Collector B' : clientInfo.clientName || 'Nordic Collector',
        clientEmail: modeAction === 'contend-409' ? 'bidder-b@copenhagen.dk' : email,
        proposalCode,
        notes: `Package ${activePackageId} · ${formatCurrency(turnkeySummary.grandTotalVnd, currency, lang)}`,
      },
      apiMode,
      defaultEscrowStore
    );

    setOrderStatus(resp);
    if (resp.record) {
      onReservationConfirmed(resp.record.reservationId);
    }
  };

  const handleExportJson = () => {
    const json = exportSpecificationJson({
      proposalCode,
      projectTitle,
      lang,
      currency,
      packageId: activePackageId,
      room,
      metrics,
      woodId,
      fabricId,
      bomSummary,
      surfaceEval,
      turnkeySummary,
      circadian,
      measurements,
      clientName: clientInfo.clientName,
      clientEmail: clientInfo.clientContact,
      reservationId,
    });
    downloadTextFile(json, `nordic-atelier-spec-${proposalCode.toLowerCase()}.json`, 'application/json;charset=utf-8');
  };

  const handleExportMarkdown = () => {
    const md = exportSpecificationMarkdown({
      proposalCode,
      projectTitle,
      lang,
      currency,
      packageId: activePackageId,
      room,
      metrics,
      woodId,
      fabricId,
      bomSummary,
      surfaceEval,
      turnkeySummary,
      circadian,
      measurements,
      clientName: clientInfo.clientName,
      clientEmail: clientInfo.clientContact,
      reservationId,
    });
    downloadTextFile(md, `nordic-atelier-brief-${proposalCode.toLowerCase()}.md`, 'text/markdown;charset=utf-8');
  };

  const handleExportCsv = () => {
    const csv = exportBomToUtf8Csv({ proposalCode, projectTitle, summary: bomSummary, lang });
    downloadTextFile(csv, `nordic-atelier-bom-${proposalCode.toLowerCase()}.csv`, 'text/csv;charset=utf-8');
  };

  if (collapsed) {
    return (
      <div className="fixed right-3 top-[68px] z-30">
        <button
          type="button"
          data-testid="expand-inspector-btn"
          onClick={onToggleCollapse}
          className="font-mono-tech rounded-full border border-[#d4a962]/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f8f3ea] shadow-xl cursor-pointer"
          style={{ backgroundColor: 'rgba(18, 16, 14, 0.9)' }}
        >
          {lang === 'vi' ? 'Mở Bảng Thiết Kế' : 'Open Inspector'}
        </button>
      </div>
    );
  }

  const railTabs: readonly { id: WorkbenchDrawerTab; en: string; vi: string }[] = [
    { id: 'inspect', en: 'Inspect', vi: '3D Pick' },
    { id: 'packages', en: 'Packages', vi: 'Gói' },
    { id: 'cad', en: '2D CAD', vi: '2D CAD' },
    { id: 'circadian', en: 'Circadian', vi: 'Nắng' },
    { id: 'compare', en: 'Compare', vi: 'So Sánh' },
    { id: 'order', en: 'Order', vi: 'Đặt Cọc' },
  ];

  const cadScale = 64;
  const cadPad = 26;
  const cadW = room.widthM * cadScale + cadPad * 2;
  const cadH = room.depthM * cadScale + cadPad * 2;

  return (
    <aside
      data-testid="loft-inspector-rail"
      className="flex h-full w-full flex-col border-l border-white/12 text-[#f6f1e9] lg:w-[348px] lg:shrink-0"
      style={{ backgroundColor: 'rgba(19, 17, 15, 0.92)' }}
      aria-label="Nordic Architectural Inspector Workbench"
    >
      {/* Inspector Header + Live Multi-Currency Total Readout */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.18em] text-[#e0b872]">
            {lang === 'vi' ? 'Dự Toán Trọn Gói Trực Tiếp' : 'Live Turnkey Valuation'}
          </p>
          <p className="font-mono-tech truncate text-base font-bold text-[#fffaf2]" data-testid="rail-grand-total">
            {formatCurrency(turnkeySummary.grandTotalVnd, currency, lang)}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-tech rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[9px] text-[#dfd5c6]">
            {turnkeySummary.totalEmbodiedCarbonKgCo2e} kgCO2e
          </span>
          <button
            type="button"
            data-testid="collapse-inspector-btn"
            onClick={onToggleCollapse}
            aria-label="Collapse Inspector Rail"
            className="font-mono-tech rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-[#d6cdc0] hover:border-[#d4a962] hover:text-[#fff] cursor-pointer"
          >
            Hide
          </button>
        </div>
      </div>

      {/* 6-Module Tab Strip */}
      <div className="grid grid-cols-3 gap-1 border-b border-white/10 p-2">
        {railTabs.map((tb) => {
          const isActive = activeTab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              data-testid={`rail-tab-${tb.id}`}
              onClick={() => onChangeTab(tb.id)}
              className="font-mono-tech rounded-lg px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer"
              style={
                isActive
                  ? { backgroundColor: '#d4a962', color: '#14110c' }
                  : { backgroundColor: 'rgba(255,255,255,0.05)', color: '#ded6c9' }
              }
            >
              {lang === 'vi' ? tb.vi : tb.en}
            </button>
          );
        })}
      </div>

      {/* Scrollable Active Module Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
        {/* ==================== MODULE 1: 3D RAYCAST INSPECTOR & SWATCH SWAP ==================== */}
        {activeTab === 'inspect' && (
          <>
            {/* Quick-Pick Architectural Surface Chips */}
            <div>
              <p className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7bdb0]">
                {lang === 'vi' ? 'Chọn Bề Mặt Kiến Trúc Trong 3D' : '3D Architectural Surface Pick'}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ARCHITECTURAL_SURFACES.map((surf) => {
                  const active = selectedSurface === surf.id;
                  return (
                    <button
                      key={surf.id}
                      type="button"
                      data-testid={`pick-surface-${surf.id}`}
                      onClick={() => {
                        onSelectId(null);
                        onSelectSurface(surf.id);
                      }}
                      className="rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: '#d4a962', borderColor: '#f3d59c', color: '#15120d' }
                          : { backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.14)', color: '#e9e2d6' }
                      }
                    >
                      {lang === 'vi' ? surf.nameVi : surf.nameEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Selection Card (Furniture OR Architectural Surface) */}
            <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3">
              {selectedItem ? (() => {
                const def = getFurnitureById(selectedItem.catalogId);
                const unitVnd = computeUnitPriceVnd(selectedItem.catalogId, woodId, fabricId);
                return (
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#e0b872]">
                          {def.sku} · 3D PICKED PIECE
                        </span>
                        <h3 className="font-display text-lg font-semibold leading-tight text-[#fffaf2]">
                          {lang === 'vi' ? def.nameVi : def.nameEn}
                        </h3>
                        <p className="font-mono-tech text-[10px] text-[#c9bfb2]">
                          {def.widthM.toFixed(2)}×{def.depthM.toFixed(2)}×{def.heightM.toFixed(2)}m · Rot {selectedItem.rotation}°
                        </p>
                      </div>
                      <span className="font-mono-tech text-xs font-bold text-[#f4d799]">
                        {formatCurrency(unitVnd, currency, lang)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeItems(
                            items.map((it) =>
                              it.instanceId === selectedItem.instanceId ? rotateItem90(it, room) : it
                            )
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-semibold text-[#f6f1e9] hover:border-[#d4a962] cursor-pointer"
                      >
                        <RotateCwIcon className="h-3 w-3" />
                        <span>{lang === 'vi' ? 'Xoay 90°' : 'Rotate 90°'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeItems(
                            items.map((it) =>
                              it.instanceId === selectedItem.instanceId ? nudgeItem(it, 0.25, 0, room) : it
                            )
                          )
                        }
                        className="rounded-full border border-white/20 px-2.5 py-1 font-mono-tech text-[10px] text-[#f6f1e9] hover:border-[#d4a962] cursor-pointer"
                      >
                        +25cm X
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeItems(items.filter((it) => it.instanceId !== selectedItem.instanceId));
                          onSelectId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-red-400/40 px-2.5 py-1 text-[10px] text-red-300 hover:bg-red-500/20 cursor-pointer"
                      >
                        <TrashIcon className="h-3 w-3" />
                        <span>{lang === 'vi' ? 'Xóa' : 'Remove'}</span>
                      </button>
                    </div>
                  </div>
                );
              })() : selectedSurface ? (() => {
                const surf = getArchitecturalSurface(selectedSurface);
                const mapped = surf.mappedCategory;
                return (
                  <div className="space-y-2">
                    <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#e0b872]">
                      {surf.code} · ARCHITECTURAL SURFACE
                    </span>
                    <h3 className="font-display text-lg font-semibold text-[#fffaf2]">
                      {lang === 'vi' ? surf.nameVi : surf.nameEn}
                    </h3>
                    <p className="text-[11px] leading-relaxed text-[#d4cbc0]">
                      {lang === 'vi' ? surf.materialSpecVi : surf.materialSpecEn}
                    </p>
                    {mapped !== 'lighting' ? (
                      <div className="pt-1">
                        <span className="font-mono-tech block text-[9px] uppercase tracking-wider text-[#bfb5a8]">
                          {lang === 'vi' ? 'Đổi Cấp Vật Liệu (Tác Động BOM)' : 'Swap Architectural Grade (Live BOM)'}
                        </span>
                        <div className="mt-1.5 grid grid-cols-3 gap-1">
                          {MATERIAL_TIERS.map((tier) => {
                            const active = surfaceSelection[mapped] === tier.id;
                            return (
                              <button
                                key={tier.id}
                                type="button"
                                onClick={() => handleSurfaceTierChange(mapped, tier.id)}
                                className="rounded-lg border px-1.5 py-1.5 font-mono-tech text-[9px] font-semibold uppercase cursor-pointer"
                                style={
                                  active
                                    ? { backgroundColor: '#d4a962', borderColor: '#f3d59c', color: '#14110c' }
                                    : { borderColor: 'rgba(255,255,255,0.16)', color: '#e6ded2' }
                                }
                              >
                                {tier.id}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <div className="flex items-center justify-between font-mono-tech text-[10px]">
                          <span>Kelvin Luminance</span>
                          <span className="text-[#f4d799]">{kelvin}K</span>
                        </div>
                        <input
                          type="range"
                          min={MIN_KELVIN}
                          max={MAX_KELVIN}
                          step={50}
                          value={kelvin}
                          onChange={(e) => onChangeKelvin(Number(e.target.value))}
                          className="mt-1 w-full accent-[#d4a962] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                );
              })() : (
                <p className="text-[11px] text-[#cfc6b9]">
                  {lang === 'vi'
                    ? 'Nhấp trực tiếp vào sofa, bàn đá travertine, sàn xương cá, đảo bếp hoặc đèn đồng thau trong khung 3D để tùy chỉnh chất liệu tức thì.'
                    : 'Click any 3D furniture piece or architectural surface (sofa, travertine table, oak floor, island, brass pendant) to inspect & swap finishes live.'}
                </p>
              )}
            </div>

            {/* Live Solid Timber Swatches (Mutates 3D PBR Wood + Floor + BOM!) */}
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7bdb0]">
                  {lang === 'vi' ? 'Gỗ Kiến Trúc & Sàn Xương Cá' : 'Architectural Timber & Floor'}
                </span>
                <span className="font-mono-tech text-[10px] text-[#e0b872]">{wood.code}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {WOOD_FINISHES.map((w) => {
                  const active = w.id === woodId;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      data-testid={`swatch-wood-${w.id}`}
                      onClick={() => onSelectWood(w.id)}
                      className="flex flex-col items-start gap-1 rounded-xl border p-2 text-left transition-all cursor-pointer"
                      style={
                        active
                          ? { borderColor: '#e2b66d', backgroundColor: 'rgba(212, 169, 98, 0.16)' }
                          : { borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.03)' }
                      }
                    >
                      <span
                        className="h-5 w-full rounded-md border border-white/20"
                        style={{ backgroundColor: w.swatchHex }}
                      />
                      <span className="text-[10px] font-semibold leading-tight text-[#faf6ef]">
                        {lang === 'vi' ? w.nameVi.replace('Gỗ ', '') : w.nameEn}
                      </span>
                      <span className="font-mono-tech text-[9px] text-[#c4b9aa]">×{w.multiplier.toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Upholstery & Bouclé Swatches (Mutates 3D Sofa/Chairs + BOM!) */}
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.16em] text-[#c7bdb0]">
                  {lang === 'vi' ? 'Vải Bọc Bouclé & Da Thuộc' : 'Upholstery & Tactile Textile'}
                </span>
                <span className="font-mono-tech text-[10px] text-[#e0b872]">{fabric.code}</span>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {FABRIC_FINISHES.map((f) => {
                  const active = f.id === fabricId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`swatch-fabric-${f.id}`}
                      onClick={() => onSelectFabric(f.id)}
                      className="flex flex-col items-start gap-1 rounded-xl border p-2 text-left transition-all cursor-pointer"
                      style={
                        active
                          ? { borderColor: '#e2b66d', backgroundColor: 'rgba(212, 169, 98, 0.16)' }
                          : { borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.03)' }
                      }
                    >
                      <span
                        className="h-5 w-full rounded-md border border-white/20"
                        style={{ backgroundColor: f.swatchHex }}
                      />
                      <span className="text-[10px] font-semibold leading-tight text-[#faf6ef]">
                        {lang === 'vi' ? f.nameVi : f.nameEn}
                      </span>
                      <span className="font-mono-tech text-[9px] text-[#c4b9aa]">×{f.multiplier.toFixed(2)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ==================== MODULE 3: CURATED NORDIC DESIGN PACKAGES ==================== */}
        {activeTab === 'packages' && (
          <div className="space-y-2.5">
            <p className="text-[11px] leading-relaxed text-[#d4cbc0]">
              {lang === 'vi'
                ? 'Chuyển đổi toàn bộ vật liệu 3D (gỗ, vải bouclé, đá travertine, tường khoáng) và tính chênh lệch BOM tức thì.'
                : 'Mutates ALL 3D architectural surfaces, timber, upholstery, lighting mood, and itemized Fit-Out BOM delta in one click.'}
            </p>
            {NORDIC_DESIGN_PACKAGES.map((pkg, idx) => {
              const evalRow = packageDeltas[idx]!;
              const isActive = activePackageId === pkg.id;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  data-testid={`package-card-${pkg.id}`}
                  onClick={() => onApplyPackage(pkg.id)}
                  className="w-full rounded-xl border p-3 text-left transition-all cursor-pointer"
                  style={
                    isActive
                      ? { borderColor: '#e5bc73', backgroundColor: 'rgba(212, 169, 98, 0.16)' }
                      : { borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.03)' }
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-semibold text-[#fffaf2]">
                      {lang === 'vi' ? pkg.nameVi : pkg.nameEn}
                    </span>
                    <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#e0b872]">
                      {pkg.code}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#cfc6b9]">
                    {lang === 'vi' ? pkg.taglineVi : pkg.taglineEn}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    {pkg.swatchStrip.map((hex, sIdx) => (
                      <span
                        key={`${pkg.id}-${sIdx}`}
                        className="h-3.5 w-6 rounded-sm border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <span className="ml-auto font-mono-tech text-[10px] font-bold text-[#fffaf2]">
                      {formatCurrency(evalRow.turnkey.grandTotalVnd, currency, lang)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[9px] text-[#c2b8aa]">
                    <span>
                      {evalRow.deltaVsBaselineVnd === 0
                        ? 'Baseline'
                        : `${evalRow.deltaVsBaselineVnd > 0 ? '+' : ''}${formatCurrency(evalRow.deltaVsBaselineVnd, currency, lang)}`}
                    </span>
                    <span>
                      {evalRow.turnkey.criticalPathWeeks}w · {evalRow.turnkey.totalEmbodiedCarbonKgCo2e} kgCO2e
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* ==================== MODULE 2: 2D/3D CAD FLOORPLAN + 2-PT RULER + SUN PROJECTION ==================== */}
        {activeTab === 'cad' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="cad-ruler-toggle-btn"
                onClick={() => {
                  setCadRulerA(null);
                  onToggleRulerMode();
                }}
                className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase cursor-pointer"
                style={
                  rulerMode
                    ? { backgroundColor: '#d4a962', borderColor: '#f3d59c', color: '#14110c' }
                    : { borderColor: 'rgba(255,255,255,0.2)', color: '#f5efe6' }
                }
              >
                <TriangleRulerIcon className="h-3 w-3" />
                <span>{rulerMode ? (lang === 'vi' ? 'Đang Đo 2 Điểm' : '2-Pt Ruler ON') : lang === 'vi' ? 'Bật Thước Đo' : 'Measure 2-Pt'}</span>
              </button>

              <div className="inline-flex rounded-full border border-white/15 p-0.5">
                {(['metric', 'imperial'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    data-testid={`ruler-unit-${u}`}
                    onClick={() => onChangeMeasurementUnit(u)}
                    className="font-mono-tech rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase cursor-pointer"
                    style={
                      measurementUnit === u
                        ? { backgroundColor: '#d4a962', color: '#14110c' }
                        : { color: '#d4cbc0' }
                    }
                  >
                    {u === 'metric' ? 'm / cm' : 'ft / in'}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Synchronized 2D CAD SVG with Live West-Window Sunlight Projection */}
            <div className="overflow-hidden rounded-xl border border-white/15 bg-[#12100e] p-2">
              <svg
                ref={cadSvgRef}
                viewBox={`0 0 ${cadW} ${cadH}`}
                onClick={handleCadClick}
                className="block w-full cursor-crosshair select-none"
                role="img"
                aria-label="Synchronized 2D CAD Blueprint with Solar Projection and Ruler"
              >
                <rect
                  x={cadPad}
                  y={cadPad}
                  width={room.widthM * cadScale}
                  height={room.depthM * cadScale}
                  fill="#1c1916"
                  stroke="#d4a962"
                  strokeWidth="2"
                />
                {/* West Window Highlight */}
                <line
                  x1={cadPad}
                  y1={cadPad + 16}
                  x2={cadPad}
                  y2={cadPad + room.depthM * cadScale - 16}
                  stroke="#7ec8f2"
                  strokeWidth="4"
                />
                {/* Live Hourly Sunlight Shadow Projection Polygon */}
                {sunPoly.visible && (
                  <polygon
                    points={sunPoly.points
                      .map((p) => `${cadPad + p.xM * cadScale},${cadPad + p.yM * cadScale}`)
                      .join(' ')}
                    fill={sunPoly.tintHex}
                    fillOpacity={sunPoly.opacity}
                    stroke={sunPoly.tintHex}
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                )}
                {/* Synced 3D Furniture Footprints */}
                {items.map((item) => {
                  const box = getItemBoundingBox(item);
                  const isSel = item.instanceId === selectedId;
                  return (
                    <g
                      key={item.instanceId}
                      onClick={(ev) => {
                        if (!rulerMode) {
                          ev.stopPropagation();
                          onSelectSurface(null);
                          onSelectId(item.instanceId);
                        }
                      }}
                    >
                      <PlacedFurnitureCad
                        catalogId={item.catalogId}
                        woodId={woodId}
                        fabricId={fabricId}
                        xPx={cadPad + box.x * cadScale}
                        yPx={cadPad + box.y * cadScale}
                        boxWidthPx={box.width * cadScale}
                        boxDepthPx={box.depth * cadScale}
                        rotation={item.rotation}
                        scale={cadScale}
                      />
                      {isSel && (
                        <rect
                          x={cadPad + box.x * cadScale - 2}
                          y={cadPad + box.y * cadScale - 2}
                          width={box.width * cadScale + 4}
                          height={box.depth * cadScale + 4}
                          fill="none"
                          stroke="#f6ce7d"
                          strokeWidth="1.8"
                          pointerEvents="none"
                        />
                      )}
                    </g>
                  );
                })}
                {/* Active Ruler Lines */}
                {measurements.map((m) => (
                  <g key={m.id}>
                    <line
                      x1={cadPad + m.start.xM * cadScale}
                      y1={cadPad + m.start.yM * cadScale}
                      x2={cadPad + m.end.xM * cadScale}
                      y2={cadPad + m.end.yM * cadScale}
                      stroke="#f6ce7d"
                      strokeWidth="2"
                    />
                    <circle cx={cadPad + m.start.xM * cadScale} cy={cadPad + m.start.yM * cadScale} r="4" fill="#f6ce7d" />
                    <circle cx={cadPad + m.end.xM * cadScale} cy={cadPad + m.end.yM * cadScale} r="4" fill="#f6ce7d" />
                  </g>
                ))}
                {cadRulerA && (
                  <circle
                    cx={cadPad + cadRulerA.xM * cadScale}
                    cy={cadPad + cadRulerA.yM * cadScale}
                    r="5"
                    fill="#f6ce7d"
                  />
                )}
              </svg>
              <div className="mt-1.5 flex items-center justify-between font-mono-tech text-[9px] text-[#c7bdb0]">
                <span>
                  Sun Shaft: {sunPoly.visible ? `${sunPoly.depthM.toFixed(2)}m` : 'Night'}
                </span>
                <span>
                  {room.widthM.toFixed(1)}×{room.depthM.toFixed(1)}m · {metrics.areaM2.toFixed(1)} m²
                </span>
              </div>
            </div>

            {/* Active Measurements List */}
            <div className="rounded-xl border border-white/12 bg-white/[0.03] p-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-wider text-[#e0b872]">
                  {lang === 'vi' ? 'Danh Sách Đường Đo' : 'Synced 2D/3D Ruler Lines'} ({measurements.length})
                </span>
                {measurements.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearMeasurements}
                    className="font-mono-tech text-[9px] uppercase text-red-300 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {measurements.length === 0 ? (
                <p className="mt-1 text-[10px] text-[#bfb5a8]">
                  {lang === 'vi'
                    ? 'Bật thước đo rồi nhấp 2 điểm trên 2D CAD hoặc sàn 3D để đo khoảng cách thực.'
                    : 'Enable 2-Pt Ruler and click two points on the 2D CAD or 3D floor.'}
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1 font-mono-tech text-[10px]">
                  {measurements.map((m) => (
                    <li key={m.id} className="flex items-center justify-between text-[#f5efe6]">
                      <span className="text-[#c9bfb2]">{m.id}</span>
                      <span className="font-semibold text-[#f3d18d]">
                        {formatRulerLength(m.lengthM, measurementUnit)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <a
              href="#planner"
              className="block rounded-full border border-[#d4a962]/50 py-1.5 text-center font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#f3d18d] hover:bg-[#d4a962]/15"
            >
              {lang === 'vi' ? 'Mở Xưởng 2D CAD Toàn Màn Hình ↓' : 'Expand Full 2D CAD Studio ↓'}
            </a>
          </div>
        )}

        {/* ==================== MODULE 4: CIRCADIAN DAYLIGHT & ENERGY SIMULATOR ==================== */}
        {activeTab === 'circadian' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5">
                <span className="font-mono-tech block text-[9px] uppercase text-[#c4b9aa]">EU Energy Class</span>
                <span className="font-display text-2xl font-bold text-[#8ce0a8]">{circadian.euEnergyClass}</span>
                <span className="font-mono-tech block text-[9px] text-[#d6cdc0]">
                  {circadian.totalEuiKwhM2Yr} kWh/m²·yr
                </span>
              </div>
              <div className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5">
                <span className="font-mono-tech block text-[9px] uppercase text-[#c4b9aa]">Indoor Illuminance</span>
                <span className="font-display text-2xl font-bold text-[#f3d18d]">{circadian.totalLux} lx</span>
                <span className="font-mono-tech block text-[9px] text-[#d6cdc0]">
                  EDI {circadian.circadianMelanopicEdiLux} lx · LED {circadian.artificialDimmingPct}%
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between font-mono-tech text-[10px]">
                <span className="text-[#c7bdb0]">{lang === 'vi' ? 'Thời Điểm Mặt Trời' : 'Nordic Solar Hour'}</span>
                <span className="font-semibold text-[#f3d18d]">{circadian.formattedTime}</span>
              </div>
              <input
                type="range"
                min={6}
                max={22}
                step={0.25}
                value={solarHour}
                onChange={(e) => onChangeSolarHour(Number(e.target.value))}
                className="mt-1 w-full accent-[#d4a962] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between font-mono-tech text-[10px]">
                <span className="text-[#c7bdb0]">{lang === 'vi' ? 'Nhiệt Màu Đèn (Kelvin)' : 'Luminaire Kelvin'}</span>
                <span className="font-semibold text-[#f3d18d]">{kelvin}K</span>
              </div>
              <input
                type="range"
                min={MIN_KELVIN}
                max={MAX_KELVIN}
                step={50}
                value={kelvin}
                onChange={(e) => onChangeKelvin(Number(e.target.value))}
                className="mt-1 w-full accent-[#d4a962] cursor-pointer"
              />
            </div>

            <div>
              <span className="font-mono-tech block text-[9px] uppercase tracking-wider text-[#c7bdb0]">
                {lang === 'vi' ? 'Hệ Kính Mặt Đứng' : 'Architectural Glazing Spec'}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'single-clear', label: 'Single' },
                    { id: 'double-low-e', label: 'Low-E 2x' },
                    { id: 'triple-nordic-argon', label: 'Triple Ar' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeGlazingType(g.id)}
                    className="rounded-lg border py-1.5 font-mono-tech text-[9px] font-semibold uppercase cursor-pointer"
                    style={
                      glazingType === g.id
                        ? { backgroundColor: '#d4a962', borderColor: '#f3d59c', color: '#14110c' }
                        : { borderColor: 'rgba(255,255,255,0.16)', color: '#e5ddd0' }
                    }
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[9px] uppercase text-[#c7bdb0]">Climate Latitude</span>
              <div className="inline-flex rounded-full border border-white/15 p-0.5">
                {(['copenhagen', 'saigon'] as const).map((lat) => (
                  <button
                    key={lat}
                    type="button"
                    onClick={() => onChangeLatitudePreset(lat)}
                    className="font-mono-tech rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase cursor-pointer"
                    style={
                      latitudePreset === lat
                        ? { backgroundColor: '#d4a962', color: '#14110c' }
                        : { color: '#d4cbc0' }
                    }
                  >
                    {lat === 'copenhagen' ? 'CPH 55.7°N' : 'SGN 10.8°N'}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 font-mono-tech text-[10px] space-y-1">
              <div className="flex justify-between">
                <span className="text-[#bfb5a8]">HVAC / Thermal Load</span>
                <span>{circadian.annualHvacKwhM2} kWh/m²·yr</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#bfb5a8]">LED Lighting Load</span>
                <span>{circadian.annualLightingKwhM2} kWh/m²·yr</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-1 text-[#f3d18d]">
                <span>Est. Annual Utility</span>
                <span>{formatCurrency(circadian.annualEnergyCostVnd, currency, lang)}/yr</span>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MODULE 5: 3-CONFIG SIDE-BY-SIDE COMPARATOR ==================== */}
        {activeTab === 'compare' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#e0b872]">
                {lang === 'vi' ? 'So Sánh 3 Cấu Hình Trực Tiếp' : '3-Config Side-by-Side Matrix'}
              </span>
              <button
                type="button"
                data-testid="pin-current-config-btn"
                onClick={() => onPinCurrentToSlot(2)}
                className="font-mono-tech rounded-full border border-[#d4a962]/60 px-2.5 py-0.5 text-[9px] font-semibold uppercase text-[#f3d18d] hover:bg-[#d4a962]/15 cursor-pointer"
              >
                {lang === 'vi' ? 'Ghim Hiện Tại -> #3' : 'Pin Current -> #3'}
              </button>
            </div>

            <div className="space-y-2">
              {evaluatedSlots.map((ev, idx) => (
                <div
                  key={ev.snapshot.id}
                  className="rounded-xl border border-white/12 bg-white/[0.04] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#fffaf2]">
                      #{idx + 1} {lang === 'vi' ? ev.snapshot.labelVi : ev.snapshot.labelEn}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyComparisonSlot(ev.snapshot)}
                      className="font-mono-tech rounded-full bg-[#d4a962] px-2 py-0.5 text-[9px] font-bold uppercase text-[#14110c] cursor-pointer"
                    >
                      {lang === 'vi' ? 'Nạp 3D' : 'Apply 3D'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono-tech text-[10px]">
                    <span className="text-[#bfb5a8]">Total:</span>
                    <span className="text-right font-semibold text-[#f3d18d]">
                      {formatCurrency(ev.turnkey.grandTotalVnd, currency, lang)}
                    </span>
                    <span className="text-[#bfb5a8]">Lead Time:</span>
                    <span className="text-right">{ev.turnkey.criticalPathWeeks} wks</span>
                    <span className="text-[#bfb5a8]">Carbon:</span>
                    <span className="text-right">{ev.turnkey.totalEmbodiedCarbonKgCo2e} kgCO2e</span>
                    <span className="text-[#bfb5a8]">Durability:</span>
                    <span className="text-right">{ev.durabilityRating.toFixed(1)} / 10</span>
                  </div>
                </div>
              ))}
            </div>

            <a
              href="#compare-matrix"
              className="block rounded-full border border-white/15 py-1.5 text-center font-mono-tech text-[10px] uppercase text-[#e6ded2] hover:border-[#d4a962]"
            >
              {lang === 'vi' ? 'Xem Bảng So Sánh Đầy Đủ ↓' : 'View Full Comparison Matrix ↓'}
            </a>
          </div>
        )}

        {/* ==================== MODULE 6: MULTI-CURRENCY ESCROW ORDER (409 LOCK) & EXPORTS ==================== */}
        {activeTab === 'order' && (
          <div className="space-y-3">
            <div>
              <label htmlFor="rail-slot-select" className="font-mono-tech block text-[9px] uppercase tracking-wider text-[#c7bdb0]">
                {lang === 'vi' ? 'Khung Giờ Tư Vấn & Khóa Cọc Studio' : 'Bespoke Studio Escrow Slot'}
              </label>
              <select
                id="rail-slot-select"
                data-testid="escrow-slot-select"
                value={selectedSlotId}
                onChange={(e) => setSelectedSlotId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/20 bg-[#141210] px-2.5 py-2 text-[11px] text-[#fffaf2] outline-none focus:border-[#d4a962]"
              >
                {STUDIO_CONSULTATION_SLOTS.map((slot) => (
                  <option key={slot.slotId} value={slot.slotId}>
                    {lang === 'vi' ? slot.labelVi : slot.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={clientInfo.clientName}
                onChange={(e) => onChangeClientInfo({ ...clientInfo, clientName: e.target.value })}
                placeholder="Client Name"
                aria-label="Client Name"
                className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-[#fffaf2] outline-none focus:border-[#d4a962]"
              />
              <input
                type="text"
                value={clientInfo.clientContact}
                onChange={(e) => onChangeClientInfo({ ...clientInfo, clientContact: e.target.value })}
                placeholder="Client Email / Contact"
                aria-label="Client Contact"
                className="rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-[#fffaf2] outline-none focus:border-[#d4a962]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="escrow-reserve-btn"
                onClick={() => void handleSubmitOrder('book')}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#d4a962] px-3 py-2 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#14110c] cursor-pointer"
              >
                <CheckIcon className="h-3.5 w-3.5" />
                <span>
                  {lang === 'vi' ? 'Khóa Cọc 30% (' : 'Lock 30% Escrow ('}
                  {formatCurrency(turnkeySummary.depositVnd, currency, lang)})
                </span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="escrow-replay-btn"
                  onClick={() => void handleSubmitOrder('replay')}
                  className="rounded-full border border-white/20 px-2 py-1.5 font-mono-tech text-[9px] font-semibold uppercase text-[#ece5d9] hover:border-[#d4a962] cursor-pointer"
                >
                  Replay Key (200)
                </button>
                <button
                  type="button"
                  data-testid="escrow-conflict-409-btn"
                  onClick={() => void handleSubmitOrder('contend-409')}
                  className="rounded-full border border-amber-400/50 px-2 py-1.5 font-mono-tech text-[9px] font-semibold uppercase text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                >
                  Test Race (409)
                </button>
              </div>
            </div>

            {orderStatus && (
              <div
                data-testid="escrow-status-banner"
                className="rounded-xl border p-2.5 font-mono-tech text-[10px] leading-relaxed"
                style={
                  orderStatus.statusCode === 409
                    ? { backgroundColor: 'rgba(180, 52, 42, 0.22)', borderColor: '#f08a7e', color: '#ffd9d4' }
                    : { backgroundColor: 'rgba(46, 138, 86, 0.22)', borderColor: '#7be0a5', color: '#dcffea' }
                }
              >
                <p className="font-bold">
                  HTTP {orderStatus.statusCode} · {orderStatus.mode.toUpperCase()}
                </p>
                <p className="mt-0.5">{orderStatus.message}</p>
              </div>
            )}

            {/* 1-Click Architectural Exports: Branded A4 PDF + JSON + MD + UTF-8 BOM CSV */}
            <div className="border-t border-white/10 pt-2.5 space-y-1.5">
              <span className="font-mono-tech block text-[9px] uppercase tracking-wider text-[#c7bdb0]">
                {lang === 'vi' ? 'Xuất Hồ Sơ Thiết Kế Chuẩn Studio' : 'Architectural Specification Exports'}
              </span>
              <button
                type="button"
                data-testid="rail-export-pdf-btn"
                onClick={onPrintProposal}
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#d4a962] bg-[#d4a962]/15 py-1.5 font-mono-tech text-[10px] font-semibold uppercase text-[#fce3b0] hover:bg-[#d4a962]/25 cursor-pointer"
              >
                <PrinterIcon className="h-3.5 w-3.5" />
                <span>{lang === 'vi' ? 'Xuất Hồ Sơ A4 PDF' : '1-Click Branded A4 PDF'}</span>
              </button>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid="rail-export-json-btn"
                  onClick={handleExportJson}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 py-1.5 font-mono-tech text-[9px] font-semibold uppercase text-[#efe8dd] hover:border-[#d4a962] cursor-pointer"
                >
                  <DownloadIcon className="h-3 w-3" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  data-testid="rail-export-md-btn"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 py-1.5 font-mono-tech text-[9px] font-semibold uppercase text-[#efe8dd] hover:border-[#d4a962] cursor-pointer"
                >
                  <DownloadIcon className="h-3 w-3" />
                  <span>MD</span>
                </button>
                <button
                  type="button"
                  data-testid="rail-export-csv-btn"
                  onClick={handleExportCsv}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/15 py-1.5 font-mono-tech text-[9px] font-semibold uppercase text-[#efe8dd] hover:border-[#d4a962] cursor-pointer"
                >
                  <DownloadIcon className="h-3 w-3" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
