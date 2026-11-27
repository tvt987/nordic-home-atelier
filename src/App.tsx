import { useEffect, useMemo, useState } from 'react';
import type { FurnitureId } from './engines/catalog';
import {
  DEFAULT_FABRIC_ID,
  DEFAULT_WOOD_ID,
  type FabricFinishId,
  type WoodFinishId,
} from './engines/materials';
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
import { TRANSLATIONS, type Language } from './i18n/translations';
import { BomCheckoutSection, type ClientProposalInfo } from './components/BomCheckoutSection';
import { CollectionSection } from './components/CollectionSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MaterialRenovationSection } from './components/MaterialRenovationSection';
import { Navbar } from './components/Navbar';
import { PrintableProposal } from './components/PrintableProposal';
import { RoomPlannerSection, type SavedRoomDesign } from './components/RoomPlannerSection';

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

  const [bomCart, setBomCart] = useState<BomCartEntry[]>(() =>
    buildBomFromPlacedRoom(
      initialWorkspace.items,
      initialWorkspace.woodId,
      initialWorkspace.fabricId
    )
  );
  const [paymentMode, setPaymentMode] = useState<'deposit' | 'full'>('deposit');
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
      />

      <main>
        <HeroSection
          t={t}
          lang={lang}
          woodId={woodId}
          fabricId={fabricId}
          metrics={metrics}
        />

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
          fabricId={fabricId}
          metrics={metrics}
          savedDesigns={savedDesigns}
          onSaveDesign={handleSaveDesign}
          onLoadSavedDesign={handleLoadSavedDesign}
          onDeleteSavedDesign={handleDeleteSavedDesign}
          onSyncRoomToBom={handleSyncRoomToBom}
        />

        <MaterialRenovationSection
          t={t}
          lang={lang}
          currency={currency}
          woodId={woodId}
          onSelectWood={setWoodId}
          fabricId={fabricId}
          onSelectFabric={setFabricId}
        />

        <CollectionSection
          t={t}
          lang={lang}
          currency={currency}
          woodId={woodId}
          fabricId={fabricId}
          onPlaceOnPlan={handlePlaceFromCollection}
          onAddToBom={handleAddToBom}
        />

        <BomCheckoutSection
          t={t}
          lang={lang}
          currency={currency}
          proposalCode={proposalCode}
          projectTitle={activeProjectTitle}
          bomSummary={bomSummary}
          onUpdateQty={handleUpdateBomQty}
          onRemoveLine={handleRemoveBomLine}
          onSyncFromRoom={handleSyncRoomToBom}
          onPrintProposal={handlePrintProposal}
          clientInfo={clientInfo}
          onChangeClientInfo={setClientInfo}
          paymentMode={paymentMode}
          onChangePaymentMode={setPaymentMode}
        />
      </main>

      <Footer t={t} />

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
        clientInfo={clientInfo}
        paymentMode={paymentMode}
      />
    </div>
  );
}

export default App;
