import { lazy, startTransition, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { detectApiRuntimeMode } from './engines/apiClient';
import type { FurnitureId } from './engines/catalog';
import type { GlazingType, LatitudePreset } from './engines/daylightErgonomicsEngine';
import {
  buildDefaultComparisonSlots,
  DEFAULT_NORDIC_PACKAGE_ID,
  evaluateCircadianEnergy,
  getNordicPackage,
  type ArchitecturalSurfaceId,
  type ConfigurationSnapshot,
  type MeasurementUnit,
  type NordicPackageId,
  type RulerMeasurement,
} from './engines/designPackages';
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
import type { CameraPresetId } from './engines/penthouse3DEngine';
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
import { Navbar, type WorkbenchDrawerTab } from './components/Navbar';
import type { SavedRoomDesign } from './components/RoomPlannerSection';

const Penthouse3DStage = lazy(() =>
  import('./components/Penthouse3DStage').then((m) => ({ default: m.Penthouse3DStage }))
);
const LoftInspectorRail = lazy(() =>
  import('./components/LoftInspectorRail').then((m) => ({ default: m.LoftInspectorRail }))
);
const BelowFoldStudios = lazy(() =>
  import('./components/BelowFoldStudios').then((m) => ({ default: m.BelowFoldStudios }))
);
const ProjectDocsDrawer = lazy(() =>
  import('./components/ProjectDocsDrawer').then((m) => ({ default: m.ProjectDocsDrawer }))
);

function SectionSuspenseFallback({ label }: { label: string }) {
  return (
    <div
      className="no-print min-h-[560px] border-b py-12"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-subtle)' }}
      aria-busy="true"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className="flex min-h-[460px] items-center justify-center rounded-2xl border"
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
  workspace: 'nordic_atelier_workspace_v5',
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
  const [apiMode] = useState(() => detectApiRuntimeMode());

  const [lang, setLang] = useState<Language>('en');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Persistent A1 Workbench Rail State (NEVER unmounts 3D Loft!)
  const [activeTab, setActiveTab] = useState<WorkbenchDrawerTab>('inspect');
  const [railCollapsed, setRailCollapsed] = useState<boolean>(false);

  // Spatial Twin & Interior Materiality State
  const [room, setRoom] = useState<RoomDimensions>(initialWorkspace.room);
  const [items, setItems] = useState<PlacedFurniture[]>(initialWorkspace.items);
  const [woodId, setWoodId] = useState<WoodFinishId>(initialWorkspace.woodId);
  const [fabricId, setFabricId] = useState<FabricFinishId>(initialWorkspace.fabricId);
  const [activePresetId, setActivePresetId] = useState<ArchitecturalPreset['id'] | 'custom'>(
    initialWorkspace.activePresetId
  );
  const [activePackageId, setActivePackageId] = useState<NordicPackageId | 'custom'>(
    DEFAULT_NORDIC_PACKAGE_ID
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialWorkspace.items[1]?.instanceId ?? initialWorkspace.items[0]?.instanceId ?? null
  );
  const [selectedSurface, setSelectedSurface] = useState<ArchitecturalSurfaceId | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedRoomDesign[]>(() => loadSavedPlans());

  // 3D Lighting, Camera, Cutaway & Circadian Energy State
  const [solarHour, setSolarHour] = useState<number>(16.5); // 16:30 Golden Hygge Arrival
  const [cameraMode, setCameraMode] = useState<CameraPresetId>('living-lounge');
  const [cutawayHeightM, setCutawayHeightM] = useState<number>(1.35);
  const [kelvin, setKelvin] = useState<number>(DEFAULT_KELVIN);
  const deferredSolarHour = useDeferredValue(solarHour);
  const deferredKelvin = useDeferredValue(kelvin);
  const deferredItems = useDeferredValue(items);
  const deferredWoodId = useDeferredValue(woodId);
  const deferredFabricId = useDeferredValue(fabricId);
  const deferredRoom = useDeferredValue(room);
  const [glazingType, setGlazingType] = useState<GlazingType>('triple-nordic-argon');
  const [latitudePreset, setLatitudePreset] = useState<LatitudePreset>('copenhagen');

  // 2-Point Meter/Feet Measurement Ruler State (Synced 3D <-> 2D CAD)
  const [rulerMode, setRulerMode] = useState<boolean>(false);
  const [measurementUnit, setMeasurementUnit] = useState<MeasurementUnit>('metric');
  const [measurements, setMeasurements] = useState<RulerMeasurement[]>([]);

  // Architectural Surface Tiers & BOM Cart
  const [surfaceSelection, setSurfaceSelection] = useState<SurfaceTierSelection>(
    DEFAULT_SURFACE_SELECTION
  );
  const deferredSurfaceSelection = useDeferredValue(surfaceSelection);
  const [includeSurfacesInBom, setIncludeSurfacesInBom] = useState<boolean>(true);
  const [bomCart, setBomCart] = useState<BomCartEntry[]>(() =>
    buildBomFromPlacedRoom(
      initialWorkspace.items,
      initialWorkspace.woodId,
      initialWorkspace.fabricId
    )
  );
  const [comparisonSlots, setComparisonSlots] = useState<ConfigurationSnapshot[]>(() =>
    buildDefaultComparisonSlots(
      initialWorkspace.items,
      initialWorkspace.room.widthM * initialWorkspace.room.depthM
    )
  );

  // Bespoke Order / Escrow, Below-Fold Hydration & Print State
  const [paymentMode, setPaymentMode] = useState<'deposit' | 'full'>('deposit');
  const [stagePaused, setStagePaused] = useState<boolean>(false);
  const [cameraResetSignal, setCameraResetSignal] = useState<number>(0);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const [belowFoldMounted, setBelowFoldMounted] = useState<boolean>(false);
  const belowFoldSentinelRef = useRef<HTMLDivElement | null>(null);
  const pendingPrintRef = useRef<boolean>(false);
  const pendingAnchorRef = useRef<string | null>(null);
  const [proposalCode] = useState<string>('NA-2026-09');
  const [reservationId, setReservationId] = useState<string | null>(null);
  const [clientInfo, setClientInfo] = useState<ClientProposalInfo>({
    clientName: 'Nguyen Minh Khang',
    clientContact: '+84 931 467 024 · khang@atelier-residence.vn',
    projectAddress: 'Bredgade Penthouse & Thao Dien Atelier Residence',
    handoverQuarter: 'Q2 2027',
  });

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme, lang]);

  useEffect(() => {
    try {
      const payload: PersistedWorkspace = { room, items, woodId, fabricId, activePresetId };
      window.localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [room, items, woodId, fabricId, activePresetId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.savedPlans, JSON.stringify(savedDesigns));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedDesigns]);

  // Pause background WebGL stage cleanly while modal overlays are open
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: shortcutsOpen || docsOpen } })
    );
  }, [shortcutsOpen, docsOpen]);

  // Defer BelowFoldStudios chunk loading strictly until user scrolls down, jumps via hash/keys, or prints
  useEffect(() => {
    if (belowFoldMounted) return;
    const onHash = () => {
      const h = window.location.hash.replace('#', '');
      if (h && h !== 'loft-stage') {
        pendingAnchorRef.current = h;
        setBelowFoldMounted(true);
      }
    };
    const onScroll = () => {
      if (window.scrollY > 48) {
        setBelowFoldMounted(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('scroll', onScroll, { passive: true });
    if (window.location.hash && window.location.hash !== '#loft-stage') {
      onHash();
    }

    const sentinel = belowFoldSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') {
      return () => {
        window.removeEventListener('hashchange', onHash);
        window.removeEventListener('scroll', onScroll);
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY > 24 && entries.some((entry) => entry.isIntersecting)) {
          setBelowFoldMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px', threshold: 0.01 }
    );
    observer.observe(sentinel);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [belowFoldMounted]);

  useEffect(() => {
    if (!belowFoldMounted) return;
    if (pendingPrintRef.current) {
      pendingPrintRef.current = false;
      const timer = window.setTimeout(() => window.print(), 220);
      return () => window.clearTimeout(timer);
    }
    if (pendingAnchorRef.current) {
      const targetId = pendingAnchorRef.current;
      pendingAnchorRef.current = null;
      const timer = window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [belowFoldMounted]);

  // Keep BOM cart automatically synchronized when room items, wood, or fabric mutate live in 3D!
  useEffect(() => {
    startTransition(() => {
      setBomCart(buildBomFromPlacedRoom(deferredItems, deferredWoodId, deferredFabricId));
    });
  }, [deferredItems, deferredWoodId, deferredFabricId]);

  const metrics = useMemo(() => analyzeRoomLayout(deferredRoom, deferredItems), [deferredRoom, deferredItems]);
  const bomSummary = useMemo(() => calculateBomSummary(bomCart), [bomCart]);
  const surfaceEval = useMemo(
    () => evaluateMaterialSpecification(deferredSurfaceSelection, metrics.areaM2),
    [deferredSurfaceSelection, metrics.areaM2]
  );
  const furnitureLeadWeeks = useMemo(
    () => computeCombinedLeadWeeks(deferredWoodId, deferredFabricId),
    [deferredWoodId, deferredFabricId]
  );
  const activeSurfaceForBoq = includeSurfacesInBom ? surfaceEval : null;
  const turnkeySummary = useMemo(
    () => calculateTurnkeyCombinedSummary(bomSummary, activeSurfaceForBoq, furnitureLeadWeeks),
    [bomSummary, activeSurfaceForBoq, furnitureLeadWeeks]
  );
  const circadian = useMemo(
    () =>
      evaluateCircadianEnergy({
        solarHour: deferredSolarHour,
        kelvin: deferredKelvin,
        roomAreaM2: metrics.areaM2,
        glazingType,
        windowToWallRatioPct: 58,
        latitudePreset,
      }),
    [deferredSolarHour, deferredKelvin, metrics.areaM2, glazingType, latitudePreset]
  );

  const activeProjectTitle = useMemo(() => {
    if (activePackageId !== 'custom') {
      const pkg = getNordicPackage(activePackageId);
      return lang === 'vi' ? `Copenhagen Loft · ${pkg.nameVi}` : `Copenhagen Loft · ${pkg.nameEn}`;
    }
    return lang === 'vi' ? 'Phương Án Nội Thất May Đo' : 'Custom Bespoke Residence';
  }, [activePackageId, lang]);

  const handleSelectWood = (nextWood: WoodFinishId) => {
    startTransition(() => {
      setWoodId(nextWood);
      setActivePackageId('custom');
    });
  };

  const handleSelectFabric = (nextFabric: FabricFinishId) => {
    startTransition(() => {
      setFabricId(nextFabric);
      setActivePackageId('custom');
    });
  };

  const handleChangeSurfaceSelection = (nextSel: SurfaceTierSelection) => {
    startTransition(() => {
      setSurfaceSelection(nextSel);
      setActivePackageId('custom');
    });
  };

  const handleApplyPackage = (pkgId: NordicPackageId) => {
    const pkg = getNordicPackage(pkgId);
    startTransition(() => {
      setActivePackageId(pkg.id);
      setWoodId(pkg.woodId);
      setFabricId(pkg.fabricId);
      setSurfaceSelection({ ...pkg.surfaces });
      setSolarHour(pkg.defaultSolarHour);
      setKelvin(pkg.defaultKelvin);
      setGlazingType(pkg.glazingType);
    });
  };

  const handlePinCurrentToSlot = (slotIndex: number) => {
    const labelSuffix =
      activePackageId === 'custom'
        ? `Custom ${woodId.split('-')[0]}`
        : getNordicPackage(activePackageId).nameEn;
    const snap: ConfigurationSnapshot = {
      id: `pin-${Date.now().toString(36)}`,
      labelEn: labelSuffix,
      labelVi: labelSuffix,
      packageId: activePackageId,
      roomAreaM2: metrics.areaM2,
      woodId,
      fabricId,
      surfaces: { ...surfaceSelection },
      items: items.map((it) => ({ ...it })),
    };
    startTransition(() => {
      setComparisonSlots((prev) => prev.map((s, idx) => (idx === slotIndex ? snap : s)));
    });
  };

  const handleApplyComparisonSlot = (slot: ConfigurationSnapshot) => {
    startTransition(() => {
      setWoodId(slot.woodId);
      setFabricId(slot.fabricId);
      setSurfaceSelection({ ...slot.surfaces });
      setActivePackageId(slot.packageId);
    });
  };

  const handleChangeRoom = (nextDims: RoomDimensions) => {
    const safe = clampRoomDimensions(nextDims);
    startTransition(() => {
      setRoom(safe);
      setItems((prev) => clampAllItemsToRoom(prev, safe));
      setActivePresetId('custom');
    });
  };

  const handleChangeItems = (nextItems: PlacedFurniture[]) => {
    setItems(nextItems);
    setActivePresetId('custom');
  };

  const handleLoadPreset = (preset: ArchitecturalPreset) => {
    const clonedItems = preset.items.map((item) => ({ ...item }));
    startTransition(() => {
      setRoom(preset.dimensions);
      setItems(clonedItems);
      setWoodId(preset.defaultWoodId);
      setFabricId(preset.defaultFabricId);
      setActivePresetId(preset.id);
      setSelectedId(clonedItems[1]?.instanceId ?? clonedItems[0]?.instanceId ?? null);
    });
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
    setSelectedSurface(null);
    setActivePresetId('custom');
  };

  const handlePlaceFromCollection = (catalogId: FurnitureId) => {
    handlePlaceFurniture(catalogId);
    document.getElementById('loft-stage')?.scrollIntoView({ behavior: 'smooth' });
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
    startTransition(() => {
      setSavedDesigns((prev) => [entry, ...prev].slice(0, 6));
    });
  };

  const handleLoadSavedDesign = (design: SavedRoomDesign) => {
    const safeDims = clampRoomDimensions(design.dimensions);
    const safeItems = clampAllItemsToRoom(design.items, safeDims);
    startTransition(() => {
      setRoom(safeDims);
      setItems(safeItems);
      setWoodId(design.woodId);
      setFabricId(design.fabricId);
      setActivePresetId('custom');
      setSelectedId(safeItems[0]?.instanceId ?? null);
    });
  };

  const handleDeleteSavedDesign = (id: string) => {
    startTransition(() => {
      setSavedDesigns((prev) => prev.filter((d) => d.id !== id));
    });
  };

  const handleSyncRoomToBom = () => {
    startTransition(() => {
      setBomCart(buildBomFromPlacedRoom(items, woodId, fabricId));
    });
  };

  const handleAddToBom = (catalogId: FurnitureId) => {
    const key = makeBomEntryKey(catalogId, woodId, fabricId);
    startTransition(() => {
      setBomCart((prev) => {
        const existing = prev.find((e) => e.key === key);
        if (existing) {
          return prev.map((e) => (e.key === key ? { ...e, quantity: e.quantity + 1 } : e));
        }
        return [...prev, { key, catalogId, woodId, fabricId, quantity: 1 }];
      });
    });
  };

  const handleUpdateBomQty = (key: string, delta: number) => {
    startTransition(() => {
      setBomCart((prev) =>
        prev
          .map((e) => (e.key === key ? { ...e, quantity: e.quantity + delta } : e))
          .filter((e) => e.quantity > 0)
      );
    });
  };

  const handleRemoveBomLine = (key: string) => {
    startTransition(() => {
      setBomCart((prev) => prev.filter((e) => e.key !== key));
    });
  };

  const handleChangeCurrency = (nextCurrency: CurrencyCode) => {
    startTransition(() => {
      setCurrency(nextCurrency);
    });
  };

  const handlePrintProposal = () => {
    if (!belowFoldMounted) {
      pendingPrintRef.current = true;
      setBelowFoldMounted(true);
      return;
    }
    window.print();
  };

  const handleSelectWorkbenchTab = (tab: WorkbenchDrawerTab) => {
    startTransition(() => {
      setActiveTab(tab);
      setRailCollapsed(false);
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveNordicShortcut(e, Boolean(selectedId));
      if (!action) return;
      switch (action.type) {
        case 'jump_section': {
          const anchor = SECTION_ANCHORS[action.index];
          if (anchor) {
            e.preventDefault();
            if (!belowFoldMounted) {
              pendingAnchorRef.current = anchor;
              setBelowFoldMounted(true);
            } else {
              document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
          break;
        }
        case 'toggle_play_pause':
          e.preventDefault();
          setStagePaused((p) => !p);
          break;
        case 'reset_camera':
          e.preventDefault();
          setCameraMode('living-lounge');
          setSolarHour(16.5);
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
          setDocsOpen(false);
          setRulerMode(false);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, belowFoldMounted]);

  return (
    <div className="min-h-screen">
      <Navbar
        t={t}
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'vi' : 'en'))}
        currency={currency}
        onChangeCurrency={handleChangeCurrency}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        bomUnits={bomSummary.totalUnits}
        apiMode={apiMode}
        activeTab={activeTab}
        onSelectTab={handleSelectWorkbenchTab}
        onPrintProposal={handlePrintProposal}
        onToggleShortcutsHelp={() => {
          setDocsOpen(false);
          setShortcutsOpen((v) => !v);
        }}
        shortcutsOpen={shortcutsOpen}
        onOpenDocs={() => {
          setShortcutsOpen(false);
          setDocsOpen((v) => !v);
        }}
        docsOpen={docsOpen}
      />

      <main>
        {/* PERSISTENT FULL-BLEED 3D COPENHAGEN LOFT HERO + COLLAPSIBLE FROSTED INSPECTOR RAIL */}
        <section
          id="loft-stage"
          className="no-print relative flex w-full flex-col border-b lg:h-[calc(100vh-56px)] lg:min-h-[680px] lg:max-h-[920px] lg:flex-row"
          style={{ borderColor: 'var(--border)', backgroundColor: '#141210' }}
        >
          {/* Persistent Primary 3D WebGL Spatial Twin (>= 75% width x >= 680px height at 1440x900, y = 56px, NEVER unmounts!) */}
          <div className="relative h-[500px] w-full shrink-0 sm:h-[600px] lg:h-full lg:min-w-0 lg:flex-1">
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#141210] text-[#e7dec9]">
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.2em]">
                    {lang === 'vi'
                      ? 'Đang khởi tạo Copenhagen Architectural Loft 3D...'
                      : 'Initializing Copenhagen Architectural Loft 3D...'}
                  </span>
                </div>
              }
            >
              <Penthouse3DStage
                lang={lang}
                room={room}
                items={items}
                onChangeItems={handleChangeItems}
                selectedId={selectedId}
                onSelectId={(id) => {
                  setSelectedId(id);
                  if (id) {
                    setSelectedSurface(null);
                    setActiveTab('inspect');
                  }
                }}
                selectedSurface={selectedSurface}
                onSelectSurface={(surf) => {
                  setSelectedSurface(surf);
                  if (surf) {
                    setSelectedId(null);
                    setActiveTab('inspect');
                  }
                }}
                woodId={woodId}
                fabricId={fabricId}
                activePackageId={activePackageId}
                solarHour={solarHour}
                onChangeSolarHour={setSolarHour}
                kelvin={kelvin}
                cameraMode={cameraMode}
                onChangeCameraMode={setCameraMode}
                cutawayHeightM={cutawayHeightM}
                onChangeCutawayHeightM={setCutawayHeightM}
                metrics={metrics}
                rulerMode={rulerMode}
                onToggleRulerMode={() => setRulerMode((v) => !v)}
                measurementUnit={measurementUnit}
                measurements={measurements}
                onAddMeasurement={(m) => setMeasurements((prev) => [...prev, m])}
                isPaused={stagePaused}
                resetSignal={cameraResetSignal}
              />
            </Suspense>
          </div>

          {/* Collapsible High-Contrast Frosted Workbench Inspector Rail */}
          <Suspense fallback={null}>
            <LoftInspectorRail
              lang={lang}
              currency={currency}
              apiMode={apiMode}
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              collapsed={railCollapsed}
              onToggleCollapse={() => setRailCollapsed((c) => !c)}
              room={room}
              items={items}
              onChangeItems={handleChangeItems}
              selectedId={selectedId}
              onSelectId={setSelectedId}
              selectedSurface={selectedSurface}
              onSelectSurface={setSelectedSurface}
              woodId={woodId}
              onSelectWood={handleSelectWood}
              fabricId={fabricId}
              onSelectFabric={handleSelectFabric}
              surfaceSelection={surfaceSelection}
              onChangeSurfaceSelection={handleChangeSurfaceSelection}
              activePackageId={activePackageId}
              onApplyPackage={handleApplyPackage}
              solarHour={solarHour}
              onChangeSolarHour={setSolarHour}
              kelvin={kelvin}
              onChangeKelvin={setKelvin}
              glazingType={glazingType}
              onChangeGlazingType={setGlazingType}
              latitudePreset={latitudePreset}
              onChangeLatitudePreset={setLatitudePreset}
              circadian={circadian}
              metrics={metrics}
              bomSummary={bomSummary}
              surfaceEval={surfaceEval}
              turnkeySummary={turnkeySummary}
              comparisonSlots={comparisonSlots}
              onPinCurrentToSlot={handlePinCurrentToSlot}
              onApplyComparisonSlot={handleApplyComparisonSlot}
              rulerMode={rulerMode}
              onToggleRulerMode={() => setRulerMode((v) => !v)}
              measurementUnit={measurementUnit}
              onChangeMeasurementUnit={setMeasurementUnit}
              measurements={measurements}
              onAddMeasurement={(m) => setMeasurements((prev) => [...prev, m])}
              onClearMeasurements={() => setMeasurements([])}
              proposalCode={proposalCode}
              projectTitle={activeProjectTitle}
              clientInfo={clientInfo}
              onChangeClientInfo={setClientInfo}
              reservationId={reservationId}
              onReservationConfirmed={setReservationId}
              onPrintProposal={handlePrintProposal}
            />
          </Suspense>
        </section>

        {/* STRICTLY LAZY BELOW-FOLD STUDIOS (Mounted on scroll/anchor/print — ZERO T=0 bytes!) */}
        <div ref={belowFoldSentinelRef} id={belowFoldMounted ? undefined : 'bom'}>
          {belowFoldMounted ? (
            <Suspense fallback={<SectionSuspenseFallback label="Architectural CAD, Comparator & Turnkey BOQ Studios" />}>
              <BelowFoldStudios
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
                onPlaceFromCollection={handlePlaceFromCollection}
                woodId={woodId}
                fabricId={fabricId}
                metrics={metrics}
                savedDesigns={savedDesigns}
                onSaveDesign={handleSaveDesign}
                onLoadSavedDesign={handleLoadSavedDesign}
                onDeleteSavedDesign={handleDeleteSavedDesign}
                onSyncRoomToBom={handleSyncRoomToBom}
                solarHour={solarHour}
                rulerMode={rulerMode}
                onToggleRulerMode={() => setRulerMode((v) => !v)}
                measurementUnit={measurementUnit}
                onChangeMeasurementUnit={setMeasurementUnit}
                measurements={measurements}
                onAddMeasurement={(m) => setMeasurements((prev) => [...prev, m])}
                onClearMeasurements={() => setMeasurements([])}
                activePackageId={activePackageId}
                onApplyPackage={handleApplyPackage}
                comparisonSlots={comparisonSlots}
                onPinCurrentToSlot={handlePinCurrentToSlot}
                onApplyComparisonSlot={handleApplyComparisonSlot}
                surfaceSelection={surfaceSelection}
                onChangeSurfaceSelection={handleChangeSurfaceSelection}
                surfaceEval={surfaceEval}
                activeSurfaceForBoq={activeSurfaceForBoq}
                kelvin={kelvin}
                onChangeKelvin={setKelvin}
                includeSurfacesInBom={includeSurfacesInBom}
                onToggleIncludeSurfacesInBom={() =>
                  startTransition(() => setIncludeSurfacesInBom((prev) => !prev))
                }
                onAddToBom={handleAddToBom}
                proposalCode={proposalCode}
                activeProjectTitle={activeProjectTitle}
                bomSummary={bomSummary}
                turnkeySummary={turnkeySummary}
                onUpdateBomQty={handleUpdateBomQty}
                onRemoveBomLine={handleRemoveBomLine}
                onPrintProposal={handlePrintProposal}
                clientInfo={clientInfo}
                onChangeClientInfo={setClientInfo}
                paymentMode={paymentMode}
                onChangePaymentMode={setPaymentMode}
              />
            </Suspense>
          ) : (
            <SectionSuspenseFallback label="Architectural CAD, Comparator & Turnkey BOQ Studios" />
          )}
        </div>
      </main>

      <Footer t={t} />

      <Suspense fallback={null}>
        {docsOpen && (
          <ProjectDocsDrawer
            lang={lang}
            open={docsOpen}
            onClose={() => setDocsOpen(false)}
          />
        )}
      </Suspense>

      {shortcutsOpen && (
        <aside
          role="dialog"
          aria-label={lang === 'vi' ? 'Phím tắt Nordic Atelier' : 'Nordic Atelier Studio Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="no-print fixed bottom-4 right-4 z-50 w-[308px] max-w-[calc(100vw-2rem)] rounded-2xl border p-4 shadow-2xl"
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
              ['Space', lang === 'vi' ? 'Tạm dừng / Chạy 3D Loft' : 'Pause / Resume 3D Stage'],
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
    </div>
  );
}

export default App;
