import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { FurnitureId } from './engines/catalog';
import {
  computeCombinedLeadWeeks,
  DEFAULT_FABRIC_ID,
  DEFAULT_WOOD_ID,
  type FabricFinishId,
  type WoodFinishId,
} from './engines/materials';
import {
  calculateTurnkeyCombinedSummary,
  DEFAULT_KELVIN,
  DEFAULT_SURFACE_SELECTION,
  evaluateMaterialSpecification,
  type SurfaceTierSelection,
} from './engines/materialOptimizerEngine';
import {
  buildBomFromPlacedRoom,
  calculateBomSummary,
  makeBomEntryKey,
  type BomCartEntry,
  type CurrencyCode,
} from './engines/pricing';
import {
  analyzeRoomLayout,
  ARCHITECTURAL_PRESETS,
  clampAllItemsToRoom,
  clampRoomDimensions,
  findAutoPlacePosition,
  type ArchitecturalPreset,
  type PlacedFurniture,
  type RoomDimensions,
} from './engines/roomPlanner';
import { SECTION_ANCHORS, resolveNordicShortcut } from './engines/studioMotion';
import { TRANSLATIONS, type Language } from './i18n/translations';
import type { ClientProposalInfo } from './components/BomCheckoutSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import type { SavedRoomDesign } from './components/RoomPlannerSection';

const RoomPlannerSection = lazy(() =>
  import('./components/RoomPlannerSection').then((m) => ({ default: m.RoomPlannerSection }))
);
const DaylightErgonomicsLab = lazy(() =>
  import('./components/DaylightErgonomicsLab').then((m) => ({
    default: m.DaylightErgonomicsLab,
  }))
);
const MaterialTradeoffLab = lazy(() =>
  import('./components/MaterialTradeoffLab').then((m) => ({ default: m.MaterialTradeoffLab }))
);
const MaterialRenovationSection = lazy(() =>
  import('./components/MaterialRenovationSection').then((m) => ({
    default: m.MaterialRenovationSection,
  }))
);
const CollectionSection = lazy(() =>
  import('./components/CollectionSection').then((m) => ({ default: m.CollectionSection }))
);
const BomCheckoutSection = lazy(() =>
  import('./components/BomCheckoutSection').then((m) => ({ default: m.BomCheckoutSection }))
);
const PrintableProposal = lazy(() =>
  import('./components/PrintableProposal').then((m) => ({ default: m.PrintableProposal }))
);

function SectionSuspenseFallback({ label }: { label: string }) {
  return (
    <div
      className="no-print border-b py-16"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className="flex h-44 items-center justify-center rounded-2xl border"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
            Loading {label}
          </span>
        </div>
      </div>
    </div>
  );
}

const STORAGE_KEYS = {
  workspace: 'nordic_atelier_workspace_v1',
  savedPlans: 'nordic_atelier_saved_plans_v1',
  theme: 'nordic_atelier_theme_v1',
} as const;

interface PersistedWorkspace {
  room: RoomDimensions;
  items: PlacedFurniture[];
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  activePresetId: ArchitecturalPreset['id'] | 'custom';
}

const DEFAULT_PRESET = ARCHITECTURAL_PRESETS[0]!;

function loadInitialWorkspace(): PersistedWorkspace {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.workspace);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
      if (
        parsed &&
        parsed.room &&
        typeof parsed.room.widthM === 'number' &&
        typeof parsed.room.depthM === 'number' &&
        Array.isArray(parsed.items)
      ) {
        return {
          room: clampRoomDimensions(parsed.room),
          items: clampAllItemsToRoom(parsed.items, parsed.room),
          woodId: parsed.woodId ?? DEFAULT_WOOD_ID,
          fabricId: parsed.fabricId ?? DEFAULT_FABRIC_ID,
          activePresetId: parsed.activePresetId ?? 'custom',
        };
      }
    }
  } catch {
    // Fallback cleanly to flagship preset
  }
  return {
    room: DEFAULT_PRESET.dimensions,
    items: DEFAULT_PRESET.items.map((item) => ({ ...item })),
    woodId: DEFAULT_PRESET.defaultWoodId,
    fabricId: DEFAULT_PRESET.defaultFabricId,
    activePresetId: DEFAULT_PRESET.id,
  };
}

function loadSavedPlans(): SavedRoomDesign[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.savedPlans);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedRoomDesign[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [initialWorkspace] = useState<PersistedWorkspace>(() => loadInitialWorkspace());

  const [lang, setLang] = useState<Language>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('VND');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [room, setRoom] = useState<RoomDimensions>(initialWorkspace.room);
  const [items, setItems] = useState<PlacedFurniture[]>(initialWorkspace.items);
  const [woodId, setWoodId] = useState<WoodFinishId>(initialWorkspace.woodId);
  const [fabricId, setFabricId] = useState<FabricFinishId>(initialWorkspace.fabricId);
  const [activePresetId, setActivePresetId] = useState<ArchitecturalPreset['id'] | 'custom'>(
    initialWorkspace.activePresetId
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialWorkspace.items[1]?.instanceId ?? initialWorkspace.items[0]?.instanceId ?? null
  );
  const [savedDesigns, setSavedDesigns] = useState<SavedRoomDesign[]>(() => loadSavedPlans());

  // Lighting & Material Finish Cost/Carbon Tradeoff Optimizer state
  const [surfaceSelection, setSurfaceSelection] = useState<SurfaceTierSelection>(
    DEFAULT_SURFACE_SELECTION
  );
  const [kelvin, setKelvin] = useState<number>(DEFAULT_KELVIN);
  const [includeSurfacesInBom, setIncludeSurfacesInBom] = useState<boolean>(true);

  const [bomCart, setBomCart] = useState<BomCartEntry[]>(() =>
    buildBomFromPlacedRoom(
      initialWorkspace.items,
      initialWorkspace.woodId,
      initialWorkspace.fabricId
    )
  );
  const [paymentMode, setPaymentMode] = useState<'deposit' | 'full'>('deposit');
  const [stagePaused, setStagePaused] = useState<boolean>(false);
  const [cameraResetSignal, setCameraResetSignal] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [proposalCode] = useState<string>('NA-2026-09');
  const [clientInfo, setClientInfo] = useState<ClientProposalInfo>({
    clientName: 'Nguyen Minh Khang',
    clientContact: '+84 931 467 024 · khang@atelier-residence.vn',
    projectAddress: 'Thao Dien Riverside Penthouse, Thu Duc City, HCMC',
    handoverQuarter: 'Q2 2027',
  });

  const t = TRANSLATIONS[lang];

  // Sync data-theme attribute & persist theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme, lang]);

  // Persist active 2D floorplan workspace
  useEffect(() => {
    try {
      const payload: PersistedWorkspace = {
        room,
        items,
        woodId,
        fabricId,
        activePresetId,
      };
      window.localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [room, items, woodId, fabricId, activePresetId]);

  // Persist saved design slots
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.savedPlans, JSON.stringify(savedDesigns));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedDesigns]);

  const metrics = useMemo(() => analyzeRoomLayout(room, items), [room, items]);
  const bomSummary = useMemo(() => calculateBomSummary(bomCart), [bomCart]);
  const surfaceEval = useMemo(
    () => evaluateMaterialSpecification(surfaceSelection, metrics.areaM2),
    [surfaceSelection, metrics.areaM2]
  );
  const furnitureLeadWeeks = useMemo(
    () => computeCombinedLeadWeeks(woodId, fabricId),
    [woodId, fabricId]
  );
  const activeSurfaceForBoq = includeSurfacesInBom ? surfaceEval : null;
  const turnkeySummary = useMemo(
    () => calculateTurnkeyCombinedSummary(bomSummary, activeSurfaceForBoq, furnitureLeadWeeks),
    [bomSummary, activeSurfaceForBoq, furnitureLeadWeeks]
  );

  const activeProjectTitle = useMemo(() => {
    if (activePresetId === 'custom') {
      return lang === 'vi' ? 'Phương Án Nội Thất May Đo' : 'Custom Bespoke Residence';
    }
    const found = ARCHITECTURAL_PRESETS.find((p) => p.id === activePresetId);
    if (!found) return 'Nordic Atelier Residence';
    return lang === 'vi' ? found.nameVi : found.nameEn;
  }, [activePresetId, lang]);

  const handleChangeRoom = (nextDims: RoomDimensions) => {
    const safe = clampRoomDimensions(nextDims);
    setRoom(safe);
    setItems((prev) => clampAllItemsToRoom(prev, safe));
    setActivePresetId('custom');
  };

  const handleChangeItems = (nextItems: PlacedFurniture[]) => {
    setItems(nextItems);
    setActivePresetId('custom');
  };

  const handleLoadPreset = (preset: ArchitecturalPreset) => {
    const clonedItems = preset.items.map((item) => ({ ...item }));
    setRoom(preset.dimensions);
    setItems(clonedItems);
    setWoodId(preset.defaultWoodId);
    setFabricId(preset.defaultFabricId);
    setActivePresetId(preset.id);
    setSelectedId(clonedItems[1]?.instanceId ?? clonedItems[0]?.instanceId ?? null);
    setBomCart(buildBomFromPlacedRoom(clonedItems, preset.defaultWoodId, preset.defaultFabricId));
  };

  const handlePlaceFurniture = (catalogId: FurnitureId) => {
    const pos = findAutoPlacePosition(catalogId, room, items);
    const created: PlacedFurniture = {
      instanceId: `${catalogId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      catalogId,
      xM: pos.xM,
      yM: pos.yM,
      rotation: 0,
    };
    setItems((prev) => [...prev, created]);
    setSelectedId(created.instanceId);
    setActivePresetId('custom');
  };

  const handlePlaceFromCollection = (catalogId: FurnitureId) => {
    handlePlaceFurniture(catalogId);
    document.getElementById('planner')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveDesign = (name: string) => {
    const entry: SavedRoomDesign = {
      id: `plan-${Date.now().toString(36)}`,
      name,
      savedAt: new Date().toISOString(),
      dimensions: { ...room },
      woodId,
      fabricId,
      items: items.map((it) => ({ ...it })),
    };
    setSavedDesigns((prev) => [entry, ...prev].slice(0, 6));
  };

  const handleLoadSavedDesign = (design: SavedRoomDesign) => {
    const safeDims = clampRoomDimensions(design.dimensions);
    const safeItems = clampAllItemsToRoom(design.items, safeDims);
    setRoom(safeDims);
    setItems(safeItems);
    setWoodId(design.woodId);
    setFabricId(design.fabricId);
    setActivePresetId('custom');
    setSelectedId(safeItems[0]?.instanceId ?? null);
  };

  const handleDeleteSavedDesign = (id: string) => {
    setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSyncRoomToBom = () => {
    setBomCart(buildBomFromPlacedRoom(items, woodId, fabricId));
  };

  const handleAddToBom = (catalogId: FurnitureId) => {
    const key = makeBomEntryKey(catalogId, woodId, fabricId);
    setBomCart((prev) => {
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
      }
      return [...prev, { key, catalogId, woodId, fabricId, quantity: 1 }];
    });
  };

  const handleUpdateBomQty = (key: string, delta: number) => {
    setBomCart((prev) =>
      prev
        .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
        .filter((e) => e.quantity > 0)
    );
  };

  const handleRemoveBomLine = (key: string) => {
    setBomCart((prev) => prev.filter((e) => e.key !== key));
  };

  const handlePrintProposal = () => {
    window.print();
  };

  // Wave 9 VIP Pro Studio Keyboard Shortcuts (1-6 sections, Space play/pause, R/Shift+R reset camera, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveNordicShortcut(e, Boolean(selectedId));
      if (!action) return;

      switch (action.type) {
        case 'jump_section': {
          const anchor = SECTION_ANCHORS[action.index];
          if (anchor) {
            e.preventDefault();
            const targetEl = document.getElementById(anchor);
            const reduced =
              typeof window !== 'undefined' &&
              window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
            targetEl?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          }
          break;
        }
        case 'toggle_play_pause':
          e.preventDefault();
          setStagePaused((p) => !p);
          break;
        case 'reset_camera':
          e.preventDefault();
          setCameraResetSignal((n) => n + 1);
          break;
        case 'toggle_locale':
          e.preventDefault();
          setLang((prev) => (prev === 'en' ? 'vi' : 'en'));
          break;
        case 'toggle_help':
          e.preventDefault();
          setShortcutsOpen((v) => !v);
          break;
        case 'close_overlays':
          setShortcutsOpen(false);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  return (
    <div className="min-h-screen">
      <Navbar
        t={t}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'vi' : 'en'))}
        currency={currency}
        onToggleCurrency={() => setCurrency((prev) => (prev === 'VND' ? 'USD' : 'VND'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        bomUnits={bomSummary.totalUnits}
        onPrintProposal={handlePrintProposal}
        onToggleShortcutsHelp={() => setShortcutsOpen((v) => !v)}
        shortcutsOpen={shortcutsOpen}
      />

      <main>
        <HeroSection
          t={t}
          lang={lang}
          woodId={woodId}
          fabricId={fabricId}
          metrics={metrics}
        />

        <Suspense fallback={<SectionSuspenseFallback label="3D Penthouse Studio & 2D CAD" />}>
          <RoomPlannerSection
            t={t}
            lang={lang}
            currency={currency}
            room={room}
            onChangeRoom={handleChangeRoom}
            items={items}
            onChangeItems={handleChangeItems}
            selectedId={selectedId}
            onSelectId={setSelectedId}
            activePresetId={activePresetId}
            onLoadPreset={handleLoadPreset}
            onPlaceFurniture={handlePlaceFurniture}
            woodId={woodId}
            onSelectWood={setWoodId}
            fabricId={fabricId}
            metrics={metrics}
            savedDesigns={savedDesigns}
            onSaveDesign={handleSaveDesign}
            onLoadSavedDesign={handleLoadSavedDesign}
            onDeleteSavedDesign={handleDeleteSavedDesign}
            onSyncRoomToBom={handleSyncRoomToBom}
            stagePaused={stagePaused}
            onToggleStagePause={() => setStagePaused((p) => !p)}
            cameraResetSignal={cameraResetSignal}
          />
        </Suspense>

        <div className="studio-cv-auto">
        <Suspense fallback={<SectionSuspenseFallback label="Daylight, NKBA & Sabine Acoustics Studio" />}>
          <DaylightErgonomicsLab t={t} lang={lang} activeRoom={room} />
        </Suspense>
        </div>

        <div className="studio-cv-auto">
        <Suspense fallback={<SectionSuspenseFallback label="Cost & Carbon Tradeoff Lab" />}>
          <MaterialTradeoffLab
            t={t}
            lang={lang}
            currency={currency}
            roomAreaM2={metrics.areaM2}
            selection={surfaceSelection}
            onChangeSelection={setSurfaceSelection}
            evaluation={surfaceEval}
            kelvin={kelvin}
            onChangeKelvin={setKelvin}
            includeInBoq={includeSurfacesInBom}
            onToggleIncludeInBoq={() => setIncludeSurfacesInBom((prev) => !prev)}
          />
        </Suspense>
        </div>

        <div className="studio-cv-auto">
        <Suspense fallback={<SectionSuspenseFallback label="Material Swatch & Renovation Studio" />}>
          <MaterialRenovationSection
            t={t}
            lang={lang}
            currency={currency}
            woodId={woodId}
            onSelectWood={setWoodId}
            fabricId={fabricId}
            onSelectFabric={setFabricId}
          />
        </Suspense>
        </div>

        <div className="studio-cv-auto">
        <Suspense fallback={<SectionSuspenseFallback label="Bespoke Furniture Collection" />}>
          <CollectionSection
            t={t}
            lang={lang}
            currency={currency}
            woodId={woodId}
            fabricId={fabricId}
            onPlaceOnPlan={handlePlaceFromCollection}
            onAddToBom={handleAddToBom}
          />
        </Suspense>
        </div>

        <div className="studio-cv-auto">
        <Suspense fallback={<SectionSuspenseFallback label="Turnkey BOQ & VietQR Settlement" />}>
          <BomCheckoutSection
            t={t}
            lang={lang}
            currency={currency}
            proposalCode={proposalCode}
            projectTitle={activeProjectTitle}
            bomSummary={bomSummary}
            turnkeySummary={turnkeySummary}
            surfaceEval={activeSurfaceForBoq}
            onUpdateQty={handleUpdateBomQty}
            onRemoveLine={handleRemoveBomLine}
            onSyncFromRoom={handleSyncRoomToBom}
            onPrintProposal={handlePrintProposal}
            clientInfo={clientInfo}
            onChangeClientInfo={setClientInfo}
            paymentMode={paymentMode}
            onChangePaymentMode={setPaymentMode}
          />
        </Suspense>
        </div>
      </main>

      <Footer t={t} />

      {shortcutsOpen && (
        <aside
          role="dialog"
          aria-label={lang === 'vi' ? 'Phím tắt Nordic Atelier' : 'Nordic Atelier Studio Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="no-print fixed bottom-4 right-4 z-50 w-[308px] max-w-[calc(100vw-2rem)] rounded-2xl border p-4 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink)',
          }}
        >
          <div
            className="mb-2.5 flex items-center justify-between gap-2 border-b pb-2"
            style={{ borderColor: 'var(--border)' }}
          >
            <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--walnut)]">
              {lang === 'vi' ? 'Phím tắt Studio' : 'Studio Shortcuts'}
            </span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              aria-label="Close shortcuts legend"
              className="font-mono-tech rounded px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              ESC
            </button>
          </div>
          <div className="space-y-1.5 text-xs">
            {[
              ['1 - 6', lang === 'vi' ? 'Cuộn nhanh tới từng phân khu' : 'Jump to Studio Sections'],
              ['Space', lang === 'vi' ? 'Tạm dừng / Chạy 3D Penthouse' : 'Pause / Resume 3D Stage'],
              ['R / Shift+R', lang === 'vi' ? 'Xoay nội thất / Đặt lại camera 3D' : 'Rotate Item / Reset 3D Camera'],
              ['WASD', lang === 'vi' ? 'Di chuyển góc nhìn POV 3D' : 'Walkthrough POV Movement'],
              ['L', lang === 'vi' ? 'Đổi ngôn ngữ EN / VI' : 'Toggle EN / VI Language'],
              ['?', lang === 'vi' ? 'Hiện / Ẩn bảng phím tắt' : 'Toggle Shortcut Legend'],
            ].map(([k, desc]) => (
              <div key={k} className="flex items-center justify-between gap-2">
                <span className="text-[var(--ink-muted)]">{desc}</span>
                <kbd
                  className="font-mono-tech shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-elevated)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--walnut)',
                  }}
                >
                  {k}
                </kbd>
              </div>
            ))}
          </div>
        </aside>
      )}

      <Suspense fallback={null}>
        <PrintableProposal
          t={t}
          lang={lang}
          currency={currency}
          proposalCode={proposalCode}
          projectTitle={activeProjectTitle}
          room={room}
          items={items}
          metrics={metrics}
          woodId={woodId}
          fabricId={fabricId}
          bomSummary={bomSummary}
          turnkeySummary={turnkeySummary}
          surfaceEval={activeSurfaceForBoq}
          clientInfo={clientInfo}
          paymentMode={paymentMode}
        />
      </Suspense>
    </div>
  );
}

export default App;
