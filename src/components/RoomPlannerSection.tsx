import { useEffect, useMemo, useRef, useState } from 'react';
import { FURNITURE_CATALOG, getFurnitureById, type FurnitureId } from '../engines/catalog';
import {
  computeFloorplanSunPolygon,
  computeRulerMeasurement,
  formatRulerLength,
  type MeasurementUnit,
  type RulerMeasurement,
  type RulerPoint2D,
} from '../engines/designPackages';
import {
  getFabricFinish,
  getWoodFinish,
  type FabricFinishId,
  type WoodFinishId,
} from '../engines/materials';
import {
  buildBomFromPlacedRoom,
  calculateBomSummary,
  computeUnitPriceVnd,
  formatCurrency,
  type CurrencyCode,
} from '../engines/pricing';
import {
  ARCHITECTURAL_PRESETS,
  clampItemToRoom,
  exportFloorplanSvg,
  getItemBoundingBox,
  nudgeItem,
  ROOM_LIMITS,
  rotateItem90,
  snapToGrid,
  type ArchitecturalPreset,
  type PlacedFurniture,
  type RoomDimensions,
  type RoomMetrics,
} from '../engines/roomPlanner';
import type { Language, Translations } from '../i18n/translations';
import { FurnitureThumbnailSvg, PlacedFurnitureCad } from './FurnitureCadSvg';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDirectionIcon,
  CopyIcon,
  DownloadIcon,
  PlusIcon,
  RotateCwIcon,
  SaveIcon,
  TrashIcon,
  TriangleRulerIcon,
} from './Icons';

export interface SavedRoomDesign {
  id: string;
  name: string;
  savedAt: string;
  dimensions: RoomDimensions;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  items: PlacedFurniture[];
}

interface RoomPlannerSectionProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  room: RoomDimensions;
  onChangeRoom: (dims: RoomDimensions) => void;
  items: PlacedFurniture[];
  onChangeItems: (items: PlacedFurniture[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  activePresetId: ArchitecturalPreset['id'] | 'custom';
  onLoadPreset: (preset: ArchitecturalPreset) => void;
  onPlaceFurniture: (catalogId: FurnitureId) => void;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  metrics: RoomMetrics;
  savedDesigns: SavedRoomDesign[];
  onSaveDesign: (name: string) => void;
  onLoadSavedDesign: (design: SavedRoomDesign) => void;
  onDeleteSavedDesign: (id: string) => void;
  onSyncRoomToBom: () => void;
  solarHour: number;
  rulerMode: boolean;
  onToggleRulerMode: () => void;
  measurementUnit: MeasurementUnit;
  onChangeMeasurementUnit: (u: MeasurementUnit) => void;
  measurements: readonly RulerMeasurement[];
  onAddMeasurement: (m: RulerMeasurement) => void;
  onClearMeasurements: () => void;
}

const SCALE = 100; // 100 SVG units = 1.0 meter
const PAD_LEFT = 58;
const PAD_TOP = 54;
const PAD_RIGHT = 40;
const PAD_BOTTOM = 44;

export function RoomPlannerSection({
  t,
  lang,
  currency,
  room,
  onChangeRoom,
  items,
  onChangeItems,
  selectedId,
  onSelectId,
  activePresetId,
  onLoadPreset,
  onPlaceFurniture,
  woodId,
  fabricId,
  metrics,
  savedDesigns,
  onSaveDesign,
  onLoadSavedDesign,
  onDeleteSavedDesign,
  onSyncRoomToBom,
  solarHour,
  rulerMode,
  onToggleRulerMode,
  measurementUnit,
  onChangeMeasurementUnit,
  measurements,
  onAddMeasurement,
  onClearMeasurements,
}: RoomPlannerSectionProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pendingRulerStart, setPendingRulerStart] = useState<RulerPoint2D | null>(null);
  const [dragState, setDragState] = useState<{
    instanceId: string;
    offsetXM: number;
    offsetYM: number;
  } | null>(null);
  const [saveName, setSaveName] = useState('');
  const [syncFlash, setSyncFlash] = useState(false);

  const sunPoly = useMemo(() => computeFloorplanSunPolygon(room, solarHour), [room, solarHour]);

  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);

  const roomPxW = room.widthM * SCALE;
  const roomPxH = room.depthM * SCALE;
  const viewBoxW = PAD_LEFT + roomPxW + PAD_RIGHT;
  const viewBoxH = PAD_TOP + roomPxH + PAD_BOTTOM;

  const selectedItem = useMemo(
    () => items.find((it) => it.instanceId === selectedId) ?? null,
    [items, selectedId]
  );

  const orderedItems = useMemo(() => {
    return [...items].sort((a, b) => {
      const aRug = getFurnitureById(a.catalogId).isRug ? 0 : 1;
      const bRug = getFurnitureById(b.catalogId).isRug ? 0 : 1;
      return aRug - bRug;
    });
  }, [items]);

  const roomBomSummary = useMemo(() => {
    const entries = buildBomFromPlacedRoom(items, woodId, fabricId);
    return calculateBomSummary(entries);
  }, [items, woodId, fabricId]);

  const collidingSet = useMemo(() => new Set(metrics.collidingInstanceIds), [metrics.collidingInstanceIds]);
  const tightSet = useMemo(() => new Set(metrics.tightInstanceIds), [metrics.tightInstanceIds]);

  const clientToRoomMeters = (clientX: number, clientY: number): { xM: number; yM: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // Account for preserveAspectRatio="xMidYMid meet" letterboxing
    const scaleX = rect.width / viewBoxW;
    const scaleY = rect.height / viewBoxH;
    const uniformScale = Math.min(scaleX, scaleY);
    const renderedW = viewBoxW * uniformScale;
    const renderedH = viewBoxH * uniformScale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const svgX = (clientX - rect.left - offsetX) / uniformScale;
    const svgY = (clientY - rect.top - offsetY) / uniformScale;

    return {
      xM: (svgX - PAD_LEFT) / SCALE,
      yM: (svgY - PAD_TOP) / SCALE,
    };
  };

  const handlePiecePointerDown = (e: React.PointerEvent<SVGGElement>, item: PlacedFurniture) => {
    e.stopPropagation();
    onSelectId(item.instanceId);
    const pt = clientToRoomMeters(e.clientX, e.clientY);
    if (!pt) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    setDragState({
      instanceId: item.instanceId,
      offsetXM: pt.xM - item.xM,
      offsetYM: pt.yM - item.yM,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const pt = clientToRoomMeters(e.clientX, e.clientY);
    if (!pt) return;

    const nextItems = items.map((item) => {
      if (item.instanceId !== dragState.instanceId) return item;
      const targetX = snapToGrid(pt.xM - dragState.offsetXM);
      const targetY = snapToGrid(pt.yM - dragState.offsetYM);
      return clampItemToRoom({ ...item, xM: targetX, yM: targetY }, room);
    });
    onChangeItems(nextItems);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    setDragState(null);
  };

  const handleRotateSelected = () => {
    if (!selectedId) return;
    onChangeItems(
      items.map((item) => (item.instanceId === selectedId ? rotateItem90(item, room) : item))
    );
  };

  const handleNudgeSelected = (dxM: number, dyM: number) => {
    if (!selectedId) return;
    onChangeItems(
      items.map((item) => (item.instanceId === selectedId ? nudgeItem(item, dxM, dyM, room) : item))
    );
  };

  const handleDuplicateSelected = () => {
    if (!selectedItem) return;
    const copy: PlacedFurniture = clampItemToRoom(
      {
        ...selectedItem,
        instanceId: `${selectedItem.catalogId}-${Date.now().toString(36)}`,
        xM: snapToGrid(selectedItem.xM + 0.35),
        yM: snapToGrid(selectedItem.yM + 0.35),
      },
      room
    );
    onChangeItems([...items, copy]);
    onSelectId(copy.instanceId);
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onChangeItems(items.filter((item) => item.instanceId !== selectedId));
    onSelectId(null);
  };

  // Keyboard precision controls for selected furniture
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onChangeItems(
          items.map((item) => (item.instanceId === selectedId ? rotateItem90(item, room) : item))
        );
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onChangeItems(items.filter((item) => item.instanceId !== selectedId));
        onSelectId(null);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeItems(
          items.map((item) => (item.instanceId === selectedId ? nudgeItem(item, -0.05, 0, room) : item))
        );
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeItems(
          items.map((item) => (item.instanceId === selectedId ? nudgeItem(item, 0.05, 0, room) : item))
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onChangeItems(
          items.map((item) => (item.instanceId === selectedId ? nudgeItem(item, 0, -0.05, room) : item))
        );
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onChangeItems(
          items.map((item) => (item.instanceId === selectedId ? nudgeItem(item, 0, 0.05, room) : item))
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, items, room, onChangeItems, onSelectId]);

  const handleExportSvg = () => {
    const presetName =
      activePresetId === 'custom'
        ? 'Custom Architectural Layout'
        : ARCHITECTURAL_PRESETS.find((p) => p.id === activePresetId)?.nameEn ?? 'Floorplan';
    const svgString = exportFloorplanSvg({
      title: presetName,
      room,
      items,
      woodId,
      fabricId,
      metrics,
    });
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nordic-atelier-${activePresetId}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = saveName.trim() || `${room.widthM.toFixed(1)}x${room.depthM.toFixed(1)}m Plan`;
    onSaveDesign(cleaned);
    setSaveName('');
  };

  const handleSyncClick = () => {
    onSyncRoomToBom();
    setSyncFlash(true);
    window.setTimeout(() => setSyncFlash(false), 2600);
  };

  const statusBadgeStyle =
    metrics.circulationStatus === 'optimal'
      ? { color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }
      : metrics.circulationStatus === 'balanced'
        ? { color: 'var(--walnut)', backgroundColor: 'var(--walnut-soft)' }
        : { color: 'var(--terracotta)', backgroundColor: 'var(--terracotta-soft)' };

  const statusLabel =
    metrics.circulationStatus === 'optimal'
      ? t.planner.statusOptimal
      : metrics.circulationStatus === 'balanced'
        ? t.planner.statusBalanced
        : t.planner.statusCongested;

  // Grid line arrays
  const verticalGridSteps: number[] = [];
  for (let x = 0; x <= room.widthM + 0.001; x = Math.round((x + 0.5) * 100) / 100) {
    verticalGridSteps.push(x);
  }
  const horizontalGridSteps: number[] = [];
  for (let y = 0; y <= room.depthM + 0.001; y = Math.round((y + 0.5) * 100) / 100) {
    horizontalGridSteps.push(y);
  }

  return (
    <section
      id="planner"
      className="no-print border-b py-14 sm:py-18"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
              {t.planner.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-medium tracking-[-0.01em] sm:text-4xl lg:text-[42px]">
              {t.planner.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              {t.planner.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportSvg}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--surface)' }}
            >
              <DownloadIcon className="h-3.5 w-3.5" />
              <span>{t.planner.exportSvg}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeItems([]);
                onSelectId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium tracking-wider uppercase text-[var(--ink-muted)] transition-colors hover:border-[var(--terracotta)] hover:text-[var(--terracotta)]"
              style={{ backgroundColor: 'var(--surface)' }}
            >
              <TrashIcon className="h-3.5 w-3.5" />
              <span>{t.planner.clearRoomBtn}</span>
            </button>
          </div>
        </div>

        {/* Presets & Saved Designs Bar */}
        <div
          className="mt-7 flex flex-col gap-3 rounded-2xl border p-4 lg:flex-row lg:items-center lg:justify-between"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-faint)] shrink-0">
              {t.planner.presetsLabel}:
            </span>
            <div className="flex flex-wrap gap-2">
              {ARCHITECTURAL_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onLoadPreset(preset)}
                    className="rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--btn-primary-bg)',
                            borderColor: 'var(--btn-primary-bg)',
                            color: 'var(--btn-primary-ink)',
                          }
                        : {
                            backgroundColor: 'var(--bg)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink)',
                          }
                    }
                  >
                    {lang === 'vi' ? preset.nameVi : preset.nameEn}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSaveSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder={t.planner.savePlaceholder}
              className="h-8 min-w-0 flex-1 rounded-full border px-3 text-xs outline-none focus:border-[var(--walnut)] sm:w-48"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            />
            <button
              type="submit"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium tracking-wider uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--surface-elevated)' }}
            >
              <SaveIcon className="h-3.5 w-3.5" />
              <span>{t.planner.saveCurrent}</span>
            </button>
          </form>
        </div>

        {savedDesigns.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono-tech text-[10px] tracking-[0.16em] uppercase text-[var(--ink-faint)]">
              {t.planner.savedDesignsLabel}:
            </span>
            {savedDesigns.map((design) => (
              <div
                key={design.id}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <button
                  type="button"
                  onClick={() => onLoadSavedDesign(design)}
                  className="font-medium hover:text-[var(--walnut)]"
                >
                  {design.name}{' '}
                  <span className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                    ({design.dimensions.widthM.toFixed(1)}×{design.dimensions.depthM.toFixed(1)}m)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSavedDesign(design.id)}
                  className="text-[var(--ink-faint)] hover:text-[var(--terracotta)]"
                  aria-label={`Delete ${design.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 2D CAD Toolbar: 2-Point Meter/Feet Ruler + Live Hourly Sun Projection Badge */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingRulerStart(null);
                onToggleRulerMode();
              }}
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[10px] font-semibold tracking-[0.1em] uppercase transition-all cursor-pointer"
              style={
                rulerMode
                  ? {
                      backgroundColor: 'var(--btn-primary-bg)',
                      borderColor: 'var(--btn-primary-bg)',
                      color: 'var(--btn-primary-ink)',
                    }
                  : { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
              }
            >
              <TriangleRulerIcon className="h-3.5 w-3.5" />
              <span>
                {rulerMode
                  ? lang === 'vi'
                    ? 'Đang Bật Thước Đo 2 Điểm'
                    : '2-Point Ruler Active'
                  : lang === 'vi'
                    ? 'Thước Đo Khoảng Cách 2 Điểm'
                    : '2-Point Measurement Ruler'}
              </span>
            </button>

            <div
              className="inline-flex rounded-full border p-0.5"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onChangeMeasurementUnit(u)}
                  className="font-mono-tech rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase cursor-pointer"
                  style={
                    measurementUnit === u
                      ? { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  {u === 'metric' ? 'Meters (m)' : 'Feet (ft)'}
                </button>
              ))}
            </div>

            {measurements.length > 0 && (
              <button
                type="button"
                onClick={onClearMeasurements}
                className="font-mono-tech rounded-full border px-3 py-1 text-[10px] uppercase text-[var(--terracotta)] hover:border-[var(--terracotta)] cursor-pointer"
              >
                {lang === 'vi' ? `Xóa ${measurements.length} Đường Đo` : `Clear ${measurements.length} Lines`}
              </button>
            )}
          </div>

          <div className="font-mono-tech flex flex-wrap items-center gap-2 text-[10px] tracking-[0.12em] uppercase text-[var(--ink-faint)]">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--sage)' }} />
              {lang === 'vi' ? 'ĐỒNG BỘ 1:1 VỚI 3D LOFT TRÊN CÙNG' : 'SYNCED 1:1 WITH LIVE 3D LOFT ABOVE'}
            </span>
            <span
              className="inline-flex items-center rounded-full border px-2.5 py-1 text-[var(--ink-muted)]"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {sunPoly.visible
                ? `SUN SHAFT ${sunPoly.depthM.toFixed(2)}m`
                : 'EVENING HYGGE'} · {metrics.areaM2.toFixed(1)} m²
            </span>
          </div>
        </div>

        {/* Main 3-Column 2D Architectural CAD Blueprint Workbench */}
        <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-[276px_minmax(0,1fr)_304px]">
          {/* LEFT RAIL: Room Envelope + 10-Piece Furniture Palette */}
          <div className="flex flex-col gap-4">
            {/* Room Dimensions Sliders */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                  {t.planner.roomDimensions}
                </h3>
                <span className="font-mono-tech text-xs font-semibold text-[var(--walnut)]">
                  {metrics.areaM2.toFixed(2)} m²
                </span>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="room-width-range" className="text-[var(--ink-muted)]">
                      {t.planner.widthLabel}
                    </label>
                    <span className="font-mono-tech font-medium">
                      {room.widthM.toFixed(1)} m{' '}
                      <span className="text-[10px] text-[var(--ink-faint)]">
                        ({Math.round(room.widthM * 1000)} mm)
                      </span>
                    </span>
                  </div>
                  <input
                    id="room-width-range"
                    type="range"
                    min={ROOM_LIMITS.minWidth}
                    max={ROOM_LIMITS.maxWidth}
                    step={0.1}
                    value={room.widthM}
                    onChange={(e) =>
                      onChangeRoom({ widthM: Number(e.target.value), depthM: room.depthM })
                    }
                    className="atelier-range"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label htmlFor="room-depth-range" className="text-[var(--ink-muted)]">
                      {t.planner.depthLabel}
                    </label>
                    <span className="font-mono-tech font-medium">
                      {room.depthM.toFixed(1)} m{' '}
                      <span className="text-[10px] text-[var(--ink-faint)]">
                        ({Math.round(room.depthM * 1000)} mm)
                      </span>
                    </span>
                  </div>
                  <input
                    id="room-depth-range"
                    type="range"
                    min={ROOM_LIMITS.minDepth}
                    max={ROOM_LIMITS.maxDepth}
                    step={0.1}
                    value={room.depthM}
                    onChange={(e) =>
                      onChangeRoom({ widthM: room.widthM, depthM: Number(e.target.value) })
                    }
                    className="atelier-range"
                  />
                </div>
              </div>

              {/* Circulation Ratio Readout */}
              <div
                className="mt-4 grid grid-cols-2 gap-2 border-t pt-3.5 text-xs"
                style={{ borderColor: 'var(--border)' }}
              >
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.planner.footprintLabel}
                  </span>
                  <span className="font-mono-tech font-semibold">{metrics.solidFootprintM2.toFixed(2)} m²</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-faint)]">
                    {t.planner.circulationLabel}
                  </span>
                  <span className="font-mono-tech font-semibold">{metrics.circulationRatioPct.toFixed(1)}%</span>
                </div>
              </div>
              <div
                className="mt-3 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
                style={statusBadgeStyle}
              >
                <span>{statusLabel}</span>
                <span className="font-mono-tech">
                  {items.length} {t.planner.itemsPlaced}
                </span>
              </div>
            </div>

            {/* 10-Piece Furniture Palette */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                {t.planner.paletteTitle}
              </h3>

              <div className="mt-3 grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-1">
                {FURNITURE_CATALOG.map((item) => {
                  const unitVnd = computeUnitPriceVnd(item.id, woodId, fabricId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPlaceFurniture(item.id)}
                      className="group flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all hover:border-[var(--walnut)]"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <div
                        className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg border p-1"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <FurnitureThumbnailSvg
                          catalogId={item.id}
                          woodId={woodId}
                          fabricId={fabricId}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[var(--ink)]">
                          {lang === 'vi' ? item.nameVi : item.nameEn}
                        </p>
                        <p className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                          {item.widthM.toFixed(2)}×{item.depthM.toFixed(2)}m ·{' '}
                          {formatCurrency(unitVnd, currency, lang)}
                        </p>
                      </div>
                      <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[var(--walnut)] transition-colors group-hover:bg-[var(--walnut)] group-hover:text-[#fffdf9]"
                        style={{ borderColor: 'var(--border-strong)' }}
                        aria-hidden="true"
                      >
                        <PlusIcon className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* CENTER STAGE: 2D Millimeter CAD Floorplan + Live Hourly Sun Projection + 2-Pt Ruler */}
          <div className="flex flex-col gap-3">
            <div
              className="relative overflow-hidden rounded-2xl border p-3 sm:p-4"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-soft)',
              }}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono-tech tracking-wider uppercase text-[var(--ink-faint)]">
                  SCALE 1:100 · GRID 500mm · SNAP 50mm
                </span>
                <span className="text-[var(--ink-muted)]">{t.planner.dragHint}</span>
              </div>

              <div
                className="w-full overflow-hidden rounded-xl border"
                style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              >
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
                  className="block aspect-[4/3] w-full select-none touch-none sm:aspect-[16/11]"
                  preserveAspectRatio="xMidYMid meet"
                  onPointerMove={handleSvgPointerMove}
                  onPointerUp={handleSvgPointerUp}
                  onPointerCancel={handleSvgPointerUp}
                  onPointerDown={(e) => {
                    if (rulerMode) {
                      const pt = clientToRoomMeters(e.clientX, e.clientY);
                      if (pt) {
                        const clamped: RulerPoint2D = {
                          xM: Math.round(Math.max(0, Math.min(room.widthM, pt.xM)) * 100) / 100,
                          yM: Math.round(Math.max(0, Math.min(room.depthM, pt.yM)) * 100) / 100,
                        };
                        if (!pendingRulerStart) {
                          setPendingRulerStart(clamped);
                        } else {
                          const m = computeRulerMeasurement(
                            `CAD-${measurements.length + 1}`,
                            pendingRulerStart,
                            clamped
                          );
                          if (m.lengthM >= 0.05) onAddMeasurement(m);
                          setPendingRulerStart(null);
                        }
                      }
                      return;
                    }
                    onSelectId(null);
                  }}
                  role="application"
                  aria-label="Interactive 2D Millimeter Architectural Floorplan Canvas"
                >
                  <defs>
                    <pattern
                      id="collisionHatch"
                      width="8"
                      height="8"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <line x1="0" y1="0" x2="0" y2="8" stroke="var(--terracotta)" strokeWidth="2.5" />
                    </pattern>
                  </defs>

                  {/* Top Millimeter Dimension Ruler */}
                  <g className="font-mono-tech" fill="var(--ink-muted)" fontSize="11">
                    <line
                      x1={PAD_LEFT}
                      y1={24}
                      x2={PAD_LEFT + roomPxW}
                      y2={24}
                      stroke="var(--walnut)"
                      strokeWidth="1.1"
                    />
                    <line x1={PAD_LEFT} y1={17} x2={PAD_LEFT} y2={31} stroke="var(--walnut)" strokeWidth="1.2" />
                    <line
                      x1={PAD_LEFT + roomPxW}
                      y1={17}
                      x2={PAD_LEFT + roomPxW}
                      y2={31}
                      stroke="var(--walnut)"
                      strokeWidth="1.2"
                    />
                    <text x={PAD_LEFT + roomPxW / 2} y={17} textAnchor="middle" fontWeight="600">
                      {Math.round(room.widthM * 1000)} mm ({room.widthM.toFixed(1)} m)
                    </text>
                  </g>

                  {/* Left Millimeter Dimension Ruler */}
                  <g className="font-mono-tech" fill="var(--ink-muted)" fontSize="11">
                    <line
                      x1={24}
                      y1={PAD_TOP}
                      x2={24}
                      y2={PAD_TOP + roomPxH}
                      stroke="var(--walnut)"
                      strokeWidth="1.1"
                    />
                    <line x1={17} y1={PAD_TOP} x2={31} y2={PAD_TOP} stroke="var(--walnut)" strokeWidth="1.2" />
                    <line
                      x1={17}
                      y1={PAD_TOP + roomPxH}
                      x2={31}
                      y2={PAD_TOP + roomPxH}
                      stroke="var(--walnut)"
                      strokeWidth="1.2"
                    />
                    <text
                      x={16}
                      y={PAD_TOP + roomPxH / 2}
                      textAnchor="middle"
                      fontWeight="600"
                      transform={`rotate(-90 16 ${PAD_TOP + roomPxH / 2})`}
                    >
                      {Math.round(room.depthM * 1000)} mm ({room.depthM.toFixed(1)} m)
                    </text>
                  </g>

                  {/* North Compass Symbol */}
                  <g transform={`translate(${PAD_LEFT + roomPxW + 18}, ${PAD_TOP + 16})`}>
                    <circle cx="0" cy="0" r="11" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
                    <path d="M0 -8 L3.2 4 L0 1.5 L-3.2 4 Z" fill="var(--walnut)" />
                    <text
                      x="0"
                      y="-14"
                      textAnchor="middle"
                      fontSize="9"
                      className="font-mono-tech"
                      fill="var(--ink-faint)"
                    >
                      N
                    </text>
                  </g>

                  {/* Room Interior Canvas */}
                  <rect
                    x={PAD_LEFT}
                    y={PAD_TOP}
                    width={roomPxW}
                    height={roomPxH}
                    fill="var(--canvas-bg)"
                  />

                  {/* Live Hourly West-Window Sunlight Shadow Projection Polygon */}
                  {sunPoly.visible && (
                    <polygon
                      points={sunPoly.points
                        .map((p) => `${PAD_LEFT + p.xM * SCALE},${PAD_TOP + p.yM * SCALE}`)
                        .join(' ')}
                      fill={sunPoly.tintHex}
                      fillOpacity={sunPoly.opacity}
                      stroke={sunPoly.tintHex}
                      strokeWidth="1.4"
                      strokeDasharray="6 4"
                      pointerEvents="none"
                    />
                  )}

                  {/* Millimeter Grid (500mm minor / 1000mm major) */}
                  {verticalGridSteps.map((x) => {
                    const px = PAD_LEFT + x * SCALE;
                    const isMajor = Math.abs(x - Math.round(x)) < 0.01;
                    return (
                      <g key={`vg-${x}`}>
                        <line
                          x1={px}
                          y1={PAD_TOP}
                          x2={px}
                          y2={PAD_TOP + roomPxH}
                          stroke={isMajor ? 'var(--canvas-grid-major)' : 'var(--canvas-grid-minor)'}
                          strokeWidth={isMajor ? 1 : 0.6}
                        />
                        {isMajor && x > 0 && x < room.widthM && (
                          <text
                            x={px}
                            y={PAD_TOP + roomPxH + 16}
                            textAnchor="middle"
                            fontSize="9"
                            className="font-mono-tech"
                            fill="var(--ink-faint)"
                          >
                            {x.toFixed(0)}m
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {horizontalGridSteps.map((y) => {
                    const py = PAD_TOP + y * SCALE;
                    const isMajor = Math.abs(y - Math.round(y)) < 0.01;
                    return (
                      <line
                        key={`hg-${y}`}
                        x1={PAD_LEFT}
                        y1={py}
                        x2={PAD_LEFT + roomPxW}
                        y2={py}
                        stroke={isMajor ? 'var(--canvas-grid-major)' : 'var(--canvas-grid-minor)'}
                        strokeWidth={isMajor ? 1 : 0.6}
                      />
                    );
                  })}

                  {/* Architectural Double-Line Structural Walls */}
                  <rect
                    x={PAD_LEFT - 4}
                    y={PAD_TOP - 4}
                    width={roomPxW + 8}
                    height={roomPxH + 8}
                    fill="none"
                    stroke="var(--canvas-wall)"
                    strokeWidth="2.4"
                  />
                  <rect
                    x={PAD_LEFT}
                    y={PAD_TOP}
                    width={roomPxW}
                    height={roomPxH}
                    fill="none"
                    stroke="var(--canvas-wall)"
                    strokeWidth="1.4"
                  />

                  {/* Architectural Entry Door Swing Indicator (Bottom-Left) */}
                  <g opacity="0.65">
                    <line
                      x1={PAD_LEFT + 18}
                      y1={PAD_TOP + roomPxH}
                      x2={PAD_LEFT + 92}
                      y2={PAD_TOP + roomPxH}
                      stroke="var(--canvas-bg)"
                      strokeWidth="6"
                    />
                    <line
                      x1={PAD_LEFT + 18}
                      y1={PAD_TOP + roomPxH}
                      x2={PAD_LEFT + 18}
                      y2={PAD_TOP + roomPxH - 68}
                      stroke="var(--walnut)"
                      strokeWidth="1.5"
                    />
                    <path
                      d={`M ${PAD_LEFT + 18} ${PAD_TOP + roomPxH - 68} A 68 68 0 0 1 ${PAD_LEFT + 86} ${PAD_TOP + roomPxH}`}
                      fill="none"
                      stroke="var(--walnut)"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                    />
                  </g>

                  {/* Placed Furniture CAD Shapes */}
                  {orderedItems.map((placed) => {
                    const def = getFurnitureById(placed.catalogId);
                    const box = getItemBoundingBox(placed);
                    const px = PAD_LEFT + box.x * SCALE;
                    const py = PAD_TOP + box.y * SCALE;
                    const pw = box.width * SCALE;
                    const ph = box.depth * SCALE;
                    const isSelected = placed.instanceId === selectedId;
                    const isColliding = collidingSet.has(placed.instanceId);
                    const isTight = !isColliding && tightSet.has(placed.instanceId);

                    return (
                      <g
                        key={placed.instanceId}
                        onPointerDown={(e) => handlePiecePointerDown(e, placed)}
                        className="cursor-grab active:cursor-grabbing"
                        data-furniture-id={placed.catalogId}
                        data-instance-id={placed.instanceId}
                      >
                        <PlacedFurnitureCad
                          catalogId={placed.catalogId}
                          woodId={woodId}
                          fabricId={fabricId}
                          xPx={px}
                          yPx={py}
                          boxWidthPx={pw}
                          boxDepthPx={ph}
                          rotation={placed.rotation}
                          scale={SCALE}
                        />

                        {/* Label Pill inside Piece (auto-rotates along long axis for tall narrow furniture) */}
                        {!def.isRug && (() => {
                          const isVerticalNarrow = pw < 62 && ph > 90;
                          const cx = px + pw / 2;
                          const cy = py + ph / 2;
                          const labelSpan = isVerticalNarrow ? Math.min(ph - 10, 96) : Math.min(pw - 4, 92);
                          const fontSize = Math.min(pw, ph) < 52 && !isVerticalNarrow ? 8.5 : 10;
                          return (
                            <g
                              pointerEvents="none"
                              transform={isVerticalNarrow ? `rotate(-90 ${cx} ${cy})` : undefined}
                            >
                              <rect
                                x={cx - labelSpan / 2}
                                y={cy - 9.5}
                                width={labelSpan}
                                height={19}
                                rx={4}
                                fill="var(--surface)"
                                fillOpacity={0.9}
                              />
                              <text
                                x={cx}
                                y={cy + 3.2}
                                textAnchor="middle"
                                fontSize={fontSize}
                                fontWeight="600"
                                fill="var(--ink)"
                              >
                                {lang === 'vi' ? def.shortLabelVi : def.shortLabelEn}
                              </text>
                            </g>
                          );
                        })()}

                        {/* Collision Outline */}
                        {isColliding && (
                          <rect
                            x={px - 2}
                            y={py - 2}
                            width={pw + 4}
                            height={ph + 4}
                            rx={4}
                            fill="none"
                            stroke="var(--terracotta)"
                            strokeWidth="2.5"
                            strokeDasharray="6 3"
                            pointerEvents="none"
                          />
                        )}

                        {/* Tight Clearance Outline */}
                        {isTight && (
                          <rect
                            x={px - 1.5}
                            y={py - 1.5}
                            width={pw + 3}
                            height={ph + 3}
                            rx={4}
                            fill="none"
                            stroke="#c97a2b"
                            strokeWidth="1.8"
                            strokeDasharray="4 4"
                            pointerEvents="none"
                          />
                        )}

                        {/* Active Selection Crosshair Frame */}
                        {isSelected && (
                          <g pointerEvents="none">
                            <rect
                              x={px - 4}
                              y={py - 4}
                              width={pw + 8}
                              height={ph + 8}
                              rx={5}
                              fill="none"
                              stroke="var(--walnut)"
                              strokeWidth="2"
                            />
                            <circle cx={px - 4} cy={py - 4} r="3.5" fill="var(--walnut)" />
                            <circle cx={px + pw + 4} cy={py - 4} r="3.5" fill="var(--walnut)" />
                            <circle cx={px - 4} cy={py + ph + 4} r="3.5" fill="var(--walnut)" />
                            <circle cx={px + pw + 4} cy={py + ph + 4} r="3.5" fill="var(--walnut)" />
                          </g>
                        )}
                      </g>
                    );
                  })}

                  {/* Collision Overlap Hatched Regions */}
                  {metrics.collisions.map((col) => (
                    <rect
                      key={`col-${col.aId}-${col.bId}`}
                      x={PAD_LEFT + col.overlapRect.x * SCALE}
                      y={PAD_TOP + col.overlapRect.y * SCALE}
                      width={col.overlapRect.width * SCALE}
                      height={col.overlapRect.depth * SCALE}
                      fill="url(#collisionHatch)"
                      fillOpacity={0.75}
                      stroke="var(--terracotta)"
                      strokeWidth="1.5"
                      pointerEvents="none"
                    />
                  ))}

                  {/* < 60cm Walkway Clearance Warning Measurement Lines */}
                  {metrics.clearanceWarnings.map((warn) => {
                    const x1 = PAD_LEFT + warn.line.x1 * SCALE;
                    const y1 = PAD_TOP + warn.line.y1 * SCALE;
                    const x2 = PAD_LEFT + warn.line.x2 * SCALE;
                    const y2 = PAD_TOP + warn.line.y2 * SCALE;
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const cm = Math.round(warn.gapM * 100);
                    return (
                      <g key={`clr-${warn.aId}-${warn.bId}`} pointerEvents="none">
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke="var(--terracotta)"
                          strokeWidth="2"
                          strokeDasharray="4 3"
                        />
                        <circle cx={x1} cy={y1} r="3" fill="var(--terracotta)" />
                        <circle cx={x2} cy={y2} r="3" fill="var(--terracotta)" />
                        <rect
                          x={mx - 24}
                          y={my - 10}
                          width={48}
                          height={20}
                          rx={10}
                          fill="var(--terracotta)"
                        />
                        <text
                          x={mx}
                          y={my + 3.5}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="600"
                          className="font-mono-tech"
                          fill="#fffdf9"
                        >
                          {cm} cm
                        </text>
                      </g>
                    );
                  })}
                  {/* 2-Point Meter/Feet Measurement Ruler Lines */}
                  {measurements.map((m) => {
                    const x1 = PAD_LEFT + m.start.xM * SCALE;
                    const y1 = PAD_TOP + m.start.yM * SCALE;
                    const x2 = PAD_LEFT + m.end.xM * SCALE;
                    const y2 = PAD_TOP + m.end.yM * SCALE;
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    return (
                      <g key={m.id} pointerEvents="none">
                        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--walnut)" strokeWidth="2.2" />
                        <circle cx={x1} cy={y1} r="4.5" fill="var(--walnut)" />
                        <circle cx={x2} cy={y2} r="4.5" fill="var(--walnut)" />
                        <rect x={mx - 48} y={my - 11} width={96} height={22} rx={11} fill="var(--walnut)" />
                        <text
                          x={mx}
                          y={my + 3.5}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="600"
                          className="font-mono-tech"
                          fill="#fffdf9"
                        >
                          {formatRulerLength(m.lengthM, measurementUnit)}
                        </text>
                      </g>
                    );
                  })}
                  {pendingRulerStart && (
                    <circle
                      cx={PAD_LEFT + pendingRulerStart.xM * SCALE}
                      cy={PAD_TOP + pendingRulerStart.yM * SCALE}
                      r="5.5"
                      fill="var(--walnut)"
                      pointerEvents="none"
                    />
                  )}
                </svg>
              </div>
            </div>

            {/* Selected Furniture Precision Control Bar (Synced live with both 3D & 2D CAD!) */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {selectedItem ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono-tech text-[10px] tracking-[0.16em] uppercase text-[var(--walnut)]">
                      {t.planner.selectedControls}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold">
                      {lang === 'vi'
                        ? getFurnitureById(selectedItem.catalogId).nameVi
                        : getFurnitureById(selectedItem.catalogId).nameEn}
                    </p>
                    <p className="font-mono-tech text-[11px] text-[var(--ink-faint)]">
                      X: {selectedItem.xM.toFixed(2)}m · Y: {selectedItem.yM.toFixed(2)}m · ROT:{' '}
                      {selectedItem.rotation}°
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Nudge Pad */}
                    <div
                      className="inline-flex items-center gap-1 rounded-full border p-1"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      title={t.planner.nudgeLabel}
                    >
                      <button
                        type="button"
                        onClick={() => handleNudgeSelected(-0.1, 0)}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                        aria-label="Nudge Left 10cm"
                      >
                        <ChevronDirectionIcon dir="left" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSelected(0, -0.1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                        aria-label="Nudge Up 10cm"
                      >
                        <ChevronDirectionIcon dir="up" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSelected(0, 0.1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                        aria-label="Nudge Down 10cm"
                      >
                        <ChevronDirectionIcon dir="down" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSelected(0.1, 0)}
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--surface-elevated)]"
                        aria-label="Nudge Right 10cm"
                      >
                        <ChevronDirectionIcon dir="right" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleRotateSelected}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                      style={{ backgroundColor: 'var(--bg)' }}
                    >
                      <RotateCwIcon className="h-3.5 w-3.5" />
                      <span>{t.planner.rotateBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDuplicateSelected}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                      style={{ backgroundColor: 'var(--bg)' }}
                    >
                      <CopyIcon className="h-3.5 w-3.5" />
                      <span>{t.planner.duplicateBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium text-[var(--terracotta)] transition-colors hover:bg-[var(--terracotta-soft)]"
                      style={{ borderColor: 'var(--terracotta)' }}
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      <span>{t.planner.deleteBtn}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">{t.planner.noSelectionHint}</p>
              )}
            </div>

            {/* Quick-Place Furniture Strip */}
            {false && (
              <div
                className="rounded-2xl border p-3.5"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-faint)]">
                    {lang === 'vi'
                      ? 'Đặt Nhanh Nội Thất Lên Sàn 3D'
                      : 'Quick-Place Bespoke Pieces onto 3D Floor'}
                  </span>
                  <span className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                    {items.length} {t.planner.itemsPlaced}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FURNITURE_CATALOG.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPlaceFurniture(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <PlusIcon className="h-3 w-3 text-[var(--walnut)]" />
                      <span>{lang === 'vi' ? item.shortLabelVi : item.shortLabelEn}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT RAIL: Spatial Clearance Audit + Live Floorplan BOM */}
          <div className="flex flex-col gap-4">
            {/* Active Material Summary Pill */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-faint)]">
                  {t.planner.activeFinishLabel}
                </span>
                <a
                  href="#materials"
                  className="text-[11px] font-medium text-[var(--walnut)] underline-offset-4 hover:underline"
                >
                  {t.planner.editFinishLink}
                </a>
              </div>
              <div className="mt-2.5 flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-5 w-5 rounded-full border"
                    style={{ backgroundColor: wood.swatchHex, borderColor: 'var(--border-strong)' }}
                  />
                  <span className="text-xs font-medium">
                    {lang === 'vi' ? wood.nameVi : wood.nameEn}
                  </span>
                </div>
                <span className="text-[var(--ink-faint)]">×</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-5 w-5 rounded-full border"
                    style={{ backgroundColor: fabric.swatchHex, borderColor: 'var(--border-strong)' }}
                  />
                  <span className="text-xs font-medium">
                    {lang === 'vi' ? fabric.nameVi : fabric.nameEn}
                  </span>
                </div>
              </div>
            </div>

            {/* Collision & >= 60cm Clearance Diagnostics */}
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                {t.planner.diagnosticsTitle}
              </h3>

              {metrics.collisions.length === 0 && metrics.clearanceWarnings.length === 0 ? (
                <div
                  className="mt-3 flex items-start gap-2.5 rounded-xl p-3 text-xs"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="leading-relaxed">{t.planner.allClearText}</p>
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {metrics.collisions.map((col) => {
                    const a = items.find((i) => i.instanceId === col.aId);
                    const b = items.find((i) => i.instanceId === col.bId);
                    if (!a || !b) return null;
                    const nameA =
                      lang === 'vi'
                        ? getFurnitureById(a.catalogId).shortLabelVi
                        : getFurnitureById(a.catalogId).shortLabelEn;
                    const nameB =
                      lang === 'vi'
                        ? getFurnitureById(b.catalogId).shortLabelVi
                        : getFurnitureById(b.catalogId).shortLabelEn;
                    return (
                      <button
                        key={`${col.aId}-${col.bId}`}
                        type="button"
                        onClick={() => onSelectId(col.aId)}
                        className="flex w-full items-start gap-2 rounded-xl p-2.5 text-left text-xs"
                        style={{
                          backgroundColor: 'var(--terracotta-soft)',
                          color: 'var(--terracotta)',
                        }}
                      >
                        <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">{t.planner.collisionAlert}</p>
                          <p className="opacity-90">
                            {nameA} ↔ {nameB} ({col.overlapAreaM2.toFixed(2)} m²)
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {metrics.clearanceWarnings.map((warn) => {
                    const a = items.find((i) => i.instanceId === warn.aId);
                    const b = items.find((i) => i.instanceId === warn.bId);
                    if (!a || !b) return null;
                    const nameA =
                      lang === 'vi'
                        ? getFurnitureById(a.catalogId).shortLabelVi
                        : getFurnitureById(a.catalogId).shortLabelEn;
                    const nameB =
                      lang === 'vi'
                        ? getFurnitureById(b.catalogId).shortLabelVi
                        : getFurnitureById(b.catalogId).shortLabelEn;
                    return (
                      <button
                        key={`w-${warn.aId}-${warn.bId}`}
                        type="button"
                        onClick={() => onSelectId(warn.aId)}
                        className="flex w-full items-start gap-2 rounded-xl p-2.5 text-left text-xs"
                        style={{ backgroundColor: 'var(--walnut-soft)', color: 'var(--walnut)' }}
                      >
                        <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                          <p className="font-semibold">
                            {t.planner.clearanceAlert}: {Math.round(warn.gapM * 100)} cm
                          </p>
                          <p className="opacity-90">
                            {nameA} ↔ {nameB}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Instant Room BOM Summary */}
            <div
              className="flex flex-1 flex-col justify-between rounded-2xl border p-4"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div>
                <h3 className="font-mono-tech text-[11px] font-semibold tracking-[0.16em] uppercase text-[var(--ink-muted)]">
                  {t.planner.roomBomTitle}
                </h3>

                {roomBomSummary.lines.length === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-[var(--ink-faint)]">
                    {t.planner.roomBomEmpty}
                  </p>
                ) : (
                  <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                    {roomBomSummary.lines.map((line) => (
                      <div
                        key={line.key}
                        className="flex items-center justify-between gap-2 border-b pb-2 text-xs last:border-b-0"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {line.quantity}× {lang === 'vi' ? line.nameVi : line.nameEn}
                          </p>
                          <p className="font-mono-tech text-[10px] text-[var(--ink-faint)]">
                            {line.sku} · {line.multiplier.toFixed(2)}×
                          </p>
                        </div>
                        <span className="font-mono-tech shrink-0 font-medium">
                          {formatCurrency(line.lineTotalVnd, currency, lang)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 border-t pt-3.5" style={{ borderColor: 'var(--border)' }}>
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[var(--ink-muted)]">{t.bom.subtotal}</span>
                  <span className="font-mono-tech text-base font-semibold text-[var(--ink)]">
                    {formatCurrency(roomBomSummary.subtotalVnd, currency, lang)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSyncClick}
                  disabled={items.length === 0}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                  style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }}
                >
                  <span>{t.planner.syncToBomBtn}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </button>

                {syncFlash && (
                  <p className="mt-2 text-center text-[11px] font-medium text-[var(--sage)]">
                    {t.planner.syncedNotice}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
