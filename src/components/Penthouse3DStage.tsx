import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getFurnitureById } from '../engines/catalog';
import {
  computeRulerMeasurement,
  formatRulerLength,
  getArchitecturalSurface,
  getNordicPackage,
  type ArchitecturalSurfaceId,
  type MeasurementUnit,
  type NordicPackageId,
  type RulerMeasurement,
  type RulerPoint2D,
} from '../engines/designPackages';
import { getFabricFinish, type FabricFinishId, type WoodFinishId } from '../engines/materials';
import {
  clampKitchenIsland,
  clampWalkthroughPosition,
  computePenthouseEnvelope,
  computePenthouseNkbaAnalysis,
  computeSolarLightingState,
  computeWalkthroughLookTarget,
  getCameraPresetPose,
  getDefaultKitchenIsland,
  getWalkthroughWaypoints,
  kelvinToHex,
  MAX_SOLAR_HOUR,
  MIN_SOLAR_HOUR,
  PENTHOUSE_MATERIAL_PALETTES,
  resolve3DFurnitureDrag,
  room2DToWorld3D,
  WALKTHROUGH_EYE_HEIGHT_M,
  world3DToRoom2D,
  type CameraPresetId,
  type KitchenIslandState,
  type WalkthroughWaypoint,
} from '../engines/penthouse3DEngine';
import {
  getItemBoundingBox,
  type PlacedFurniture,
  type RoomDimensions,
  type RoomMetrics,
} from '../engines/roomPlanner';
import {
  AtelierSoftboxPMREM,
  dampValue,
  dampVector3,
  evaluateDiurnalAtmosphere,
  MeasurementRulerTool,
  SectionPlaneController,
  SkyDiurnalPMREM,
  StudioStageRuntime,
  updateSkyUniforms,
  updateWaterUniforms,
  type ProjectedMeasurement,
} from '../graphics';
import type { Language } from '../i18n/translations';
import {
  AlertTriangleIcon,
  CheckIcon,
  CompassRoseIcon,
  LampBulbIcon,
  RotateCwIcon,
  SoundWaveIcon,
  SunIcon,
  TriangleRulerIcon,
} from './Icons';
import {
  createNordicAudioFoley,
  type NordicAudioFoleyController,
} from '../engines/nordicAudioFoley';
import {
  createGuidedTourState,
  evaluateGuidedTourPose,
  getGuidedTourStop,
  GUIDED_TOUR_STOPS,
  jumpToGuidedTourStop,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
  type GuidedTourState,
} from '../engines/penthouseGuidedTour';
import {
  createPenthouseDirectorState,
  DEFAULT_PENTHOUSE_PHASE_ID,
  evaluateLivingPenthousePose,
  getPenthousePhase,
  PENTHOUSE_PHASES,
  selectPenthousePhase,
  stepPenthouseDirector,
  togglePenthouseAutoCycle,
  type LivingActorAnchors,
  type PenthouseDirectorState,
  type PenthousePhaseId,
} from '../engines/penthouseActivityDirector';
import {
  buildLivingPenthouseActors,
  updateLivingPenthouseActors,
  type LivingPenthouseActorsRefs,
} from './livingPenthouseActors';
import {
  buildFurniture3D,
  buildKitchenIslandGroup,
  buildPenthouseShell,
  createPenthouseMaterials,
  updatePenthouseMaterialsInPlace,
  type KitchenIslandRefs,
  type PenthouseMaterials,
  type PenthouseShellRefs,
} from './penthouse3DBuilders';

export interface Penthouse3DStageProps {
  lang: Language;
  room: RoomDimensions;
  items: PlacedFurniture[];
  onChangeItems: (nextItems: PlacedFurniture[]) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  selectedSurface: ArchitecturalSurfaceId | null;
  onSelectSurface: (surface: ArchitecturalSurfaceId | null) => void;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  activePackageId: NordicPackageId | 'custom';
  solarHour: number;
  onChangeSolarHour: (hour: number) => void;
  kelvin: number;
  cameraMode: CameraPresetId;
  onChangeCameraMode: (mode: CameraPresetId) => void;
  cutawayHeightM: number;
  onChangeCutawayHeightM: (h: number) => void;
  metrics: RoomMetrics;
  rulerMode: boolean;
  onToggleRulerMode: () => void;
  measurementUnit: MeasurementUnit;
  measurements: readonly RulerMeasurement[];
  onAddMeasurement: (m: RulerMeasurement) => void;
  isPaused?: boolean;
  resetSignal?: number;
}

interface BuiltInstanceEntry {
  instanceId: string;
  catalogId: PlacedFurniture['catalogId'];
  group: THREE.Group;
  floorLampBounceMat?: THREE.MeshBasicMaterial;
  floorLampShadeMat?: THREE.MeshStandardMaterial;
}

interface NkbaLaserRefs {
  group: THREE.Group;
  tubeAB: THREE.Mesh;
  tubeBC: THREE.Mesh;
  tubeCA: THREE.Mesh;
  fillMesh: THREE.Mesh;
  beaconSink: THREE.Mesh;
  beaconCooktop: THREE.Mesh;
  beaconFridge: THREE.Mesh;
  laserMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
}

function clampMaterialAnisotropyForSoftware(mats: PenthouseMaterials): void {
  const t = mats.textures;
  const allTex: Array<THREE.Texture | undefined> = [
    t.herringboneDiffuse,
    t.herringboneBump,
    t.limewashDiffuse,
    t.limewashBump,
    t.boucleDiffuse,
    t.boucleBump,
    t.rugDiffuse,
    t.artworkDiffuse,
    t.woodPbr.map,
    t.woodPbr.normalMap,
    t.woodPbr.roughnessMap,
    t.travertinePbr.map,
    t.travertinePbr.normalMap,
    t.travertinePbr.roughnessMap,
    t.brassPbr.map,
    t.brassPbr.normalMap,
    t.brassPbr.roughnessMap,
    t.brassPbr.metalnessMap,
    t.blackSteelPbr.map,
    t.blackSteelPbr.normalMap,
    t.blackSteelPbr.roughnessMap,
    t.blackSteelPbr.metalnessMap,
    t.concretePbr.map,
    t.concretePbr.normalMap,
    t.concretePbr.roughnessMap,
  ];
  for (const tex of allTex) {
    if (tex) tex.anisotropy = 1;
  }
}

function disposeObject3D(root: THREE.Object3D, skipSharedMaterials = true) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      if (!skipSharedMaterials && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    }
  });
}

const SCRATCH_LASER_DIR = new THREE.Vector3();
const SCRATCH_LASER_UP = new THREE.Vector3(0, 1, 0);

function positionLaserTube(tube: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  SCRATCH_LASER_DIR.subVectors(b, a);
  const len = Math.max(0.01, SCRATCH_LASER_DIR.length());
  tube.position.copy(a).add(b).multiplyScalar(0.5);
  tube.scale.set(1, len, 1);
  tube.quaternion.setFromUnitVectors(SCRATCH_LASER_UP, SCRATCH_LASER_DIR.normalize());
}

function buildNkbaLaserGroup(): NkbaLaserRefs {
  const group = new THREE.Group();
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x2e9b63,
    transparent: true,
    opacity: 0.9,
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x2e9b63,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.0, 10);
  const tubeAB = new THREE.Mesh(tubeGeo, laserMat);
  const tubeBC = new THREE.Mesh(tubeGeo, laserMat);
  const tubeCA = new THREE.Mesh(tubeGeo, laserMat);
  group.add(tubeAB, tubeBC, tubeCA);

  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  group.add(fillMesh);

  const beaconGeo = new THREE.RingGeometry(0.11, 0.165, 24);
  const pinGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.92, 8);

  const makeBeacon = () => {
    const ring = new THREE.Mesh(beaconGeo, laserMat);
    ring.rotation.x = -Math.PI / 2;
    const pin = new THREE.Mesh(pinGeo, laserMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.z = -0.46;
    ring.add(pin);
    return ring;
  };

  const beaconSink = makeBeacon();
  const beaconCooktop = makeBeacon();
  const beaconFridge = makeBeacon();
  group.add(beaconSink, beaconCooktop, beaconFridge);

  return {
    group,
    tubeAB,
    tubeBC,
    tubeCA,
    fillMesh,
    beaconSink,
    beaconCooktop,
    beaconFridge,
    laserMat,
    fillMat,
  };
}

function buildFootprintHalo(): {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  borderLine: THREE.LineLoop;
  fillMat: THREE.MeshBasicMaterial;
  lineMat: THREE.LineBasicMaterial;
} {
  const group = new THREE.Group();
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xd4a962,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fillMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fillMat);
  fillMesh.rotation.x = -Math.PI / 2;
  fillMesh.position.y = 0.022;
  group.add(fillMesh);

  const pts = [
    new THREE.Vector3(-0.5, 0.028, -0.5),
    new THREE.Vector3(0.5, 0.028, -0.5),
    new THREE.Vector3(0.5, 0.028, 0.5),
    new THREE.Vector3(-0.5, 0.028, 0.5),
  ];
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xd4a962 });
  const borderLine = new THREE.LineLoop(lineGeo, lineMat);
  group.add(borderLine);

  group.visible = false;
  return { group, fillMesh, borderLine, fillMat, lineMat };
}

function isCutawayCamera(mode: CameraPresetId): boolean {
  return mode === 'dollhouse-cutaway' || mode === 'isometric' || mode === 'kitchen-island' || mode === 'kitchen';
}

function isWalkthroughCamera(mode: CameraPresetId): boolean {
  return mode === 'walkthrough' || mode === 'window-daylight-pov';
}

const CIRCADIAN_QUICK_STOPS = [
  { id: 'morning', hour: 9.0, time: '09:00', en: 'Morning', vi: 'Sáng' },
  { id: 'golden', hour: 16.5, time: '16:30', en: 'Golden', vi: 'Hoàng Hôn' },
  { id: 'evening', hour: 20.5, time: '20:30', en: 'Evening', vi: 'Đêm Hygge' },
] as const;

export function Penthouse3DStage({
  lang,
  room,
  items,
  onChangeItems,
  selectedId,
  onSelectId,
  selectedSurface,
  onSelectSurface,
  woodId,
  fabricId,
  activePackageId,
  solarHour,
  onChangeSolarHour,
  kelvin,
  cameraMode,
  onChangeCameraMode,
  cutawayHeightM,
  onChangeCutawayHeightM,
  metrics,
  rulerMode,
  onToggleRulerMode,
  measurementUnit,
  measurements,
  onAddMeasurement,
  isPaused = false,
  resetSignal = 0,
}: Penthouse3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [showNkbaLasers, setShowNkbaLasers] = useState<boolean>(false);
  const [directorPhaseId, setDirectorPhaseId] = useState<PenthousePhaseId>(DEFAULT_PENTHOUSE_PHASE_ID);
  const [directorAutoCycle, setDirectorAutoCycle] = useState<boolean>(false);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopIndex, setTourStopIndex] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [pendingRulerStart, setPendingRulerStart] = useState<RulerPoint2D | null>(null);
  const [projectedRulers, setProjectedRulers] = useState<ProjectedMeasurement[]>([]);
  const [dragFeedback, setDragFeedback] = useState<{
    label: string;
    status: 'clear' | 'tight' | 'collision';
    detail: string;
  } | null>(null);

  const tourRef = useRef<GuidedTourState>(createGuidedTourState(false));
  const foleyRef = useRef<NordicAudioFoleyController | null>(null);

  // Initialize Opt-In Procedural Web Audio Foley (strictly muted by default; zero AudioContext until ON)
  useEffect(() => {
    const controller = createNordicAudioFoley({
      initialSolarHour: solarHour,
      initialKelvin: kelvin,
    });
    foleyRef.current = controller;
    return () => {
      controller.dispose();
      foleyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    foleyRef.current?.setPaused(isPaused);
  }, [isPaused]);

  useEffect(() => {
    foleyRef.current?.updateAmbience(solarHour, kelvin);
  }, [solarHour, kelvin]);

  const envelope = useMemo(() => computePenthouseEnvelope(room), [room]);
  const solar = useMemo(() => computeSolarLightingState(solarHour), [solarHour]);
  const activePkgTheme = useMemo(
    () => (activePackageId === 'custom' ? undefined : getNordicPackage(activePackageId).theme3D),
    [activePackageId]
  );

  // Pre-compute sofa & coffee table world anchors cleanly outside rAF
  const livingAnchors = useMemo<LivingActorAnchors>(() => {
    const sofaItem = items.find((it) => it.catalogId === 'l-shaped-linen-sofa');
    const coffeeItem = items.find((it) => it.catalogId === 'marble-coffee-table');
    let sofaCenterX: number | undefined;
    let sofaCenterZ: number | undefined;
    let sofaYawRad: number | undefined;
    if (sofaItem) {
      const box = getItemBoundingBox(sofaItem);
      const w = room2DToWorld3D(box.cx, box.cy, envelope);
      sofaCenterX = w.x;
      sofaCenterZ = w.z;
      sofaYawRad = (-sofaItem.rotation * Math.PI) / 180;
    }
    let coffeeTableX: number | undefined;
    let coffeeTableZ: number | undefined;
    let coffeeTableYawRad: number | undefined;
    if (coffeeItem) {
      const box = getItemBoundingBox(coffeeItem);
      const w = room2DToWorld3D(box.cx, box.cy, envelope);
      coffeeTableX = w.x;
      coffeeTableZ = w.z;
      coffeeTableYawRad = (-coffeeItem.rotation * Math.PI) / 180;
    }
    return {
      sofaCenterX,
      sofaCenterZ,
      sofaYawRad,
      coffeeTableX,
      coffeeTableZ,
      coffeeTableYawRad,
    };
  }, [items, envelope]);

  const directorRef = useRef<PenthouseDirectorState>(
    createPenthouseDirectorState(DEFAULT_PENTHOUSE_PHASE_ID, false)
  );
  const livingAnchorsRef = useRef<LivingActorAnchors>(livingAnchors);
  livingAnchorsRef.current = livingAnchors;
  const onChangeSolarHourRef = useRef(onChangeSolarHour);
  onChangeSolarHourRef.current = onChangeSolarHour;

  const [island, setIsland] = useState<KitchenIslandState>(() => getDefaultKitchenIsland(envelope));

  useEffect(() => {
    setIsland((prev) => clampKitchenIsland(prev, envelope));
  }, [envelope]);

  const nkbaAnalysis = useMemo(
    () => computePenthouseNkbaAnalysis(island, envelope, items),
    [island, envelope, items]
  );

  // Refs synced to live React state for zero-allocation rAF loop & raycast pointer handlers
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const roomRef = useRef(room);
  roomRef.current = room;
  const envelopeRef = useRef(envelope);
  envelopeRef.current = envelope;
  const islandRef = useRef(island);
  islandRef.current = island;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const selectedSurfaceRef = useRef(selectedSurface);
  selectedSurfaceRef.current = selectedSurface;
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const solarRef = useRef(solar);
  solarRef.current = solar;
  const kelvinRef = useRef(kelvin);
  kelvinRef.current = kelvin;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const cutawayHeightRef = useRef(cutawayHeightM);
  cutawayHeightRef.current = cutawayHeightM;
  const nkbaRef = useRef(nkbaAnalysis);
  nkbaRef.current = nkbaAnalysis;
  const showNkbaRef = useRef(showNkbaLasers);
  showNkbaRef.current = showNkbaLasers;
  const rulerModeRef = useRef(rulerMode);
  rulerModeRef.current = rulerMode;
  const pendingRulerStartRef = useRef(pendingRulerStart);
  pendingRulerStartRef.current = pendingRulerStart;
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const onChangeItemsRef = useRef(onChangeItems);
  onChangeItemsRef.current = onChangeItems;
  const onSelectIdRef = useRef(onSelectId);
  onSelectIdRef.current = onSelectId;
  const onSelectSurfaceRef = useRef(onSelectSurface);
  onSelectSurfaceRef.current = onSelectSurface;
  const onAddMeasurementRef = useRef(onAddMeasurement);
  onAddMeasurementRef.current = onAddMeasurement;
  const langRef = useRef(lang);
  langRef.current = lang;

  const sceneCtxRef = useRef<{
    runtime: StudioStageRuntime;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    skyPmrem: SkyDiurnalPMREM;
    softboxPmrem: AtelierSoftboxPMREM;
    sectionCtrl: SectionPlaneController;
    rulerTool: MeasurementRulerTool;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    fillLight: THREE.DirectionalLight;
    materials: PenthouseMaterials;
    shell: PenthouseShellRefs;
    islandRefs: KitchenIslandRefs;
    furnitureRoot: THREE.Group;
    furnitureMap: Map<string, BuiltInstanceEntry>;
    pickTargets: THREE.Object3D[];
    nkbaLasers: NkbaLaserRefs;
    halo: ReturnType<typeof buildFootprintHalo>;
    livingActors: LivingPenthouseActorsRefs;
    viewportW: number;
    viewportH: number;
  } | null>(null);

  const camRigRef = useRef({
    orbitTarget: new THREE.Vector3(-1.35, 1.14, -0.88),
    desiredOrbitTarget: new THREE.Vector3(-1.35, 1.14, -0.88),
    orbitTheta: 0.72,
    desiredOrbitTheta: 0.72,
    orbitPhi: 1.38,
    desiredOrbitPhi: 1.38,
    orbitRadius: 5.9,
    desiredOrbitRadius: 5.9,
    fpPos: new THREE.Vector3(1.3, WALKTHROUGH_EYE_HEIGHT_M, 2.55),
    desiredFpPos: new THREE.Vector3(1.3, WALKTHROUGH_EYE_HEIGHT_M, 2.55),
    fpYawDeg: -42,
    desiredFpYawDeg: -42,
    fpPitchDeg: -5,
    desiredFpPitchDeg: -5,
    desiredFov: 48,
  });

  // Sync camera target rig whenever preset or envelope changes
  useEffect(() => {
    const pose = getCameraPresetPose(cameraMode, envelope);
    const rig = camRigRef.current;
    rig.desiredFov = pose.fov;

    if (isWalkthroughCamera(cameraMode)) {
      const wp: WalkthroughWaypoint = getWalkthroughWaypoints(envelope)[0]!;
      rig.desiredFpPos.set(wp.pos[0], wp.pos[1], wp.pos[2]);
      rig.desiredFpYawDeg = wp.yawDeg;
      rig.desiredFpPitchDeg = wp.pitchDeg;
    } else {
      const target = new THREE.Vector3(...pose.target);
      const pos = new THREE.Vector3(...pose.position);
      const offset = pos.clone().sub(target);
      const radius = offset.length();
      const phi = Math.acos(THREE.MathUtils.clamp(offset.y / Math.max(0.01, radius), -0.99, 0.99));
      const theta = Math.atan2(offset.x, offset.z);
      rig.desiredOrbitTarget.copy(target);
      rig.desiredOrbitRadius = radius;
      rig.desiredOrbitPhi = phi;
      rig.desiredOrbitTheta = theta;
    }

    // Auto-show NKBA kitchen lasers when entering Kitchen Island focus
    if (cameraMode === 'kitchen-island' || cameraMode === 'kitchen') {
      setShowNkbaLasers(true);
    }

    sceneCtxRef.current?.runtime.invalidateShadows();
  }, [cameraMode, envelope, resetSignal]);

  // ---------------------------------------------------------------------------
  // Primary Wave 11 StudioStageRuntime Mount (Dual-Tier GPU / SwiftShader Cured)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const initW = Math.max(320, container.clientWidth || 1080);
    const initH = Math.max(480, container.clientHeight || 680);
    const initPose = getCameraPresetPose(cameraModeRef.current, envelopeRef.current);
    const camera = new THREE.PerspectiveCamera(initPose.fov, initW / initH, 0.1, 140);
    camera.position.set(...initPose.position);
    camera.lookAt(...initPose.target);

    // Sync initial rig directly so frame 1 lands directly on the Hero Copenhagen Loft framing
    const rig = camRigRef.current;
    const initT = new THREE.Vector3(...initPose.target);
    const initOff = new THREE.Vector3(...initPose.position).sub(initT);
    rig.orbitTarget.copy(initT);
    rig.desiredOrbitTarget.copy(initT);
    rig.orbitRadius = rig.desiredOrbitRadius = initOff.length();
    rig.orbitPhi = rig.desiredOrbitPhi = Math.acos(
      THREE.MathUtils.clamp(initOff.y / rig.orbitRadius, -0.99, 0.99)
    );
    rig.orbitTheta = rig.desiredOrbitTheta = Math.atan2(initOff.x, initOff.z);

    let cachedCanvasRect: DOMRect | null = null;
    let runtime: StudioStageRuntime;
    try {
      runtime = new StudioStageRuntime({
        container,
        scene,
        camera,
        hasRaycast: true,
        enablePostBloomOnHighGpu: false, // Native HDR glow ensures 100% GPU <-> SwiftShader parity
        swiftshaderMinFrameIntervalMs: 145,
        swiftshaderMaxDpr: 0.72,
        preserveDrawingBuffer: false,
        onResize: (w, h) => {
          cachedCanvasRect = null;
          if (sceneCtxRef.current) {
            sceneCtxRef.current.viewportW = w;
            sceneCtxRef.current.viewportH = h;
          }
        },
      });
    } catch {
      setWebglError(true);
      return;
    }

    const canvas = runtime.renderer.domElement;
    canvas.className = 'block h-full w-full touch-none select-none';
    canvas.setAttribute('data-testid', 'penthouse-3d-canvas');
    canvas.setAttribute(
      'aria-label',
      'Interactive 3D Copenhagen Architectural Loft Spatial Twin WebGL Canvas'
    );

    // Pre-bake cached PMREM IBL rigs ONCE (0ms cubemap swap during diurnal scrubbing!)
    const skyPmrem = new SkyDiurnalPMREM(runtime.renderer, 'vernal');
    const softboxPmrem = new AtelierSoftboxPMREM(runtime.renderer);
    runtime.registry.track(skyPmrem);
    runtime.registry.track(softboxPmrem);

    // Apply initial IBL immediately so scene.environment is guaranteed non-null on frame 1
    skyPmrem.applyToScene(scene, runtime.renderer, solarRef.current.hour, 'vernal');

    // Architectural Directional Sun + Hemisphere + Interior Bounce Rig
    const hemiLight = new THREE.HemisphereLight(
      solarRef.current.hemiSkyHex,
      solarRef.current.hemiGroundHex,
      solarRef.current.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      solarRef.current.sunColorHex,
      solarRef.current.sunIntensity
    );
    sunLight.position.set(
      solarRef.current.sunPosition.x,
      solarRef.current.sunPosition.y,
      solarRef.current.sunPosition.z
    );
    sunLight.castShadow = true;
    const smSize = runtime.tierProfile.shadowMapSize;
    sunLight.shadow.mapSize.set(smSize, smSize);
    sunLight.shadow.camera.near = 1.0;
    sunLight.shadow.camera.far = 32.0;
    sunLight.shadow.camera.left = -8.5;
    sunLight.shadow.camera.right = 8.5;
    sunLight.shadow.camera.top = 7.5;
    sunLight.shadow.camera.bottom = -7.5;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.032;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xf6ead8, 0.48);
    fillLight.position.set(6.5, 4.8, 5.5);
    fillLight.castShadow = false;
    scene.add(fillLight);

    // Build initial PBR materials, Copenhagen Loft Shell, Island, Furniture Root, Section & Ruler
    const palette = PENTHOUSE_MATERIAL_PALETTES[woodId];
    const fabric = getFabricFinish(fabricId);
    const materials = createPenthouseMaterials(palette, fabric.swatchHex, fabric.weaveHex, activePkgTheme);
    if (runtime.renderTier === 'balanced-swiftshader') {
      clampMaterialAnisotropyForSoftware(materials);
    }
    const shell = buildPenthouseShell(envelopeRef.current, materials, activePkgTheme);
    scene.add(shell.shellGroup);

    const sectionCtrl = new SectionPlaneController(envelopeRef.current.ceilingHeightM + 1.5);
    sectionCtrl.registerCutawayMaterial(shell.cutawayWallMat);

    const rulerTool = new MeasurementRulerTool();

    const islandRefs = buildKitchenIslandGroup(islandRef.current, materials);
    const islandCenter = room2DToWorld3D(
      islandRef.current.xM + islandRef.current.widthM / 2,
      islandRef.current.yM + islandRef.current.depthM / 2,
      envelopeRef.current
    );
    islandRefs.group.position.set(islandCenter.x, 0, islandCenter.z);
    islandRefs.group.userData = { draggableKind: 'kitchen-island', surfaceKind: 'kitchen-island' };
    scene.add(islandRefs.group);

    // Zero-PointLight Nordic Bounce Architecture (NUM_POINT_LIGHTS=0 across ALL GPU & SW tiers!)
    const furnitureRoot = new THREE.Group();
    scene.add(furnitureRoot);

    const nkbaLasers = buildNkbaLaserGroup();
    scene.add(nkbaLasers.group);

    const halo = buildFootprintHalo();
    scene.add(halo.group);

    const livingActors = buildLivingPenthouseActors(envelopeRef.current, materials);
    if (runtime.renderTier === 'balanced-swiftshader') {
      livingActors.rootGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = false;
        }
      });
    }
    scene.add(livingActors.rootGroup);
    updateLivingPenthouseActors(
      livingActors,
      evaluateLivingPenthousePose(directorRef.current, envelopeRef.current, livingAnchorsRef.current),
      0
    );

    sceneCtxRef.current = {
      runtime,
      scene,
      camera,
      skyPmrem,
      softboxPmrem,
      sectionCtrl,
      rulerTool,
      sunLight,
      hemiLight,
      fillLight,
      materials,
      shell,
      islandRefs,
      furnitureRoot,
      furnitureMap: new Map(),
      pickTargets: [islandRefs.group],
      nkbaLasers,
      halo,
      livingActors,
      viewportW: initW,
      viewportH: initH,
    };

    // -----------------------------------------------------------------------
    // Pointer Raycast: Direct 3D Furniture & Surface Pick + Drag + 2-Pt Ruler + Orbit
    // -----------------------------------------------------------------------
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    type PointerInteraction =
      | { kind: 'drag-furniture'; instanceId: string; offsetX: number; offsetZ: number; pointerId: number }
      | { kind: 'drag-island'; offsetX: number; offsetZ: number; pointerId: number }
      | { kind: 'orbit'; lastX: number; lastY: number; pointerId: number; moved: boolean }
      | { kind: 'look'; lastX: number; lastY: number; pointerId: number };

    let activeInteraction: PointerInteraction | null = null;
    let lastHoverRaycastMs = 0;
    let lastHoverKey = '';
    let lastDragRaycastMs = 0;
    let lastDragFeedbackKey = '';

    const onScrollInvalidate = () => {
      cachedCanvasRect = null;
    };

    const getNdc = (clientX: number, clientY: number) => {
      if (!cachedCanvasRect || cachedCanvasRect.width <= 0) {
        cachedCanvasRect = canvas.getBoundingClientRect();
      }
      const rect = cachedCanvasRect;
      runtime.scratch.vec2A.set(
        ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
      );
    };

    const findDraggableAncestor = (
      obj: THREE.Object3D | null
    ):
      | { kind: 'furniture'; instanceId: string }
      | { kind: 'kitchen-island' }
      | { kind: 'surface'; surfaceKind: ArchitecturalSurfaceId }
      | null => {
      let cur = obj;
      while (cur) {
        if (cur.userData?.draggableKind === 'furniture' && typeof cur.userData.instanceId === 'string') {
          return { kind: 'furniture', instanceId: cur.userData.instanceId };
        }
        if (cur.userData?.draggableKind === 'kitchen-island') {
          return { kind: 'kitchen-island' };
        }
        if (typeof cur.userData?.surfaceKind === 'string') {
          return { kind: 'surface', surfaceKind: cur.userData.surfaceKind as ArchitecturalSurfaceId };
        }
        cur = cur.parent;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;
      cachedCanvasRect = canvas.getBoundingClientRect();
      getNdc(e.clientX, e.clientY);
      runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, ctx.camera);

      // 2-Point 3D Architectural Measurement Ruler Mode
      if (rulerModeRef.current && runtime.scratch.raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        const pt2D = world3DToRoom2D(hitPoint.x, hitPoint.z, envelopeRef.current);
        const clampedPt: RulerPoint2D = {
          xM: Math.round(Math.max(0, Math.min(roomRef.current.widthM, pt2D.xM)) * 100) / 100,
          yM: Math.round(Math.max(0, Math.min(roomRef.current.depthM, pt2D.yM)) * 100) / 100,
        };
        if (!pendingRulerStartRef.current) {
          setPendingRulerStart(clampedPt);
        } else {
          const m = computeRulerMeasurement(
            `R-${Date.now().toString(36).slice(-4).toUpperCase()}`,
            pendingRulerStartRef.current,
            clampedPt
          );
          if (m.lengthM >= 0.08) {
            onAddMeasurementRef.current(m);
          }
          setPendingRulerStart(null);
        }
        return;
      }

      if (isWalkthroughCamera(cameraModeRef.current)) {
        canvas.setPointerCapture(e.pointerId);
        activeInteraction = { kind: 'look', lastX: e.clientX, lastY: e.clientY, pointerId: e.pointerId };
        return;
      }

      // 1. Check direct hit against 3D furniture pieces + Kitchen Island first (pre-allocated pickTargets)
      const fHits = runtime.scratch.raycaster.intersectObjects(ctx.pickTargets, true);
      if (fHits.length > 0 && runtime.scratch.raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        let chosen = findDraggableAncestor(fHits[0]!.object);
        for (const hit of fHits) {
          const cand = findDraggableAncestor(hit.object);
          if (!cand) continue;
          if (cand.kind === 'kitchen-island') {
            chosen = cand;
            break;
          }
          if (cand.kind === 'furniture') {
            const foundItem = itemsRef.current.find((i) => i.instanceId === cand.instanceId);
            if (foundItem && !getFurnitureById(foundItem.catalogId).isRug) {
              chosen = cand;
              break;
            }
          }
        }

        if (chosen?.kind === 'furniture') {
          const found = itemsRef.current.find((i) => i.instanceId === chosen.instanceId);
          if (found) {
            const box = getItemBoundingBox(found);
            const curWorld = room2DToWorld3D(box.cx, box.cy, envelopeRef.current);
            onSelectSurfaceRef.current(null);
            onSelectIdRef.current(found.instanceId);
            canvas.setPointerCapture(e.pointerId);
            activeInteraction = {
              kind: 'drag-furniture',
              instanceId: found.instanceId,
              offsetX: curWorld.x - hitPoint.x,
              offsetZ: curWorld.z - hitPoint.z,
              pointerId: e.pointerId,
            };
            return;
          }
        } else if (chosen?.kind === 'kitchen-island') {
          const curIsl = islandRef.current;
          const curWorld = room2DToWorld3D(
            curIsl.xM + curIsl.widthM / 2,
            curIsl.yM + curIsl.depthM / 2,
            envelopeRef.current
          );
          onSelectIdRef.current(null);
          onSelectSurfaceRef.current('kitchen-island');
          canvas.setPointerCapture(e.pointerId);
          activeInteraction = {
            kind: 'drag-island',
            offsetX: curWorld.x - hitPoint.x,
            offsetZ: curWorld.z - hitPoint.z,
            pointerId: e.pointerId,
          };
          return;
        }
      }

      // 2. Check Architectural Surface Raycast Picking (Floor, Walls, Pendant, Slat Wall, Fireplace)
      const sHits = runtime.scratch.raycaster.intersectObjects(ctx.shell.pickableSurfaces, true);
      if (sHits.length > 0) {
        const surf = findDraggableAncestor(sHits[0]!.object);
        if (surf?.kind === 'surface') {
          onSelectIdRef.current(null);
          onSelectSurfaceRef.current(surf.surfaceKind);
        }
      }

      // Allow smooth orbit dragging on empty space / architectural surfaces
      if (tourRef.current.active) {
        tourRef.current = stopGuidedTour(tourRef.current);
        setTourActive(false);
      }
      canvas.setPointerCapture(e.pointerId);
      activeInteraction = {
        kind: 'orbit',
        lastX: e.clientX,
        lastY: e.clientY,
        pointerId: e.pointerId,
        moved: false,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      // Throttled (>= 48ms) ref-deduped hover cursor feedback when idle (zero React setState!)
      if (!activeInteraction) {
        if (rulerModeRef.current || isWalkthroughCamera(cameraModeRef.current)) {
          const nextCursor = rulerModeRef.current ? 'crosshair' : 'grab';
          if (lastHoverKey !== nextCursor) {
            lastHoverKey = nextCursor;
            canvas.style.cursor = nextCursor;
          }
          return;
        }
        const nowMs = performance.now();
        if (nowMs - lastHoverRaycastMs < 48) return;
        lastHoverRaycastMs = nowMs;

        getNdc(e.clientX, e.clientY);
        runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, ctx.camera);
        const hoverHits = runtime.scratch.raycaster.intersectObjects(ctx.pickTargets, true);
        const anc = hoverHits.length > 0 ? findDraggableAncestor(hoverHits[0]!.object) : null;
        const nextHoverKey = anc ? (anc.kind === 'furniture' ? anc.instanceId : anc.kind) : '';
        if (nextHoverKey !== lastHoverKey) {
          lastHoverKey = nextHoverKey;
          canvas.style.cursor = nextHoverKey ? 'grab' : 'default';
        }
        return;
      }

      // Orbit & Walkthrough Look skip raycasting 100% for zero-latency camera rotation
      if (activeInteraction.kind === 'orbit' || activeInteraction.kind === 'look') {
        const dx = e.clientX - activeInteraction.lastX;
        const dy = e.clientY - activeInteraction.lastY;
        activeInteraction.lastX = e.clientX;
        activeInteraction.lastY = e.clientY;

        if (activeInteraction.kind === 'orbit') {
          if (Math.abs(dx) + Math.abs(dy) > 2) activeInteraction.moved = true;
          camRigRef.current.desiredOrbitTheta -= dx * 0.0062;
          camRigRef.current.desiredOrbitPhi = THREE.MathUtils.clamp(
            camRigRef.current.desiredOrbitPhi - dy * 0.0052,
            0.34,
            1.46
          );
        } else {
          camRigRef.current.desiredFpYawDeg -= dx * 0.22;
          camRigRef.current.desiredFpPitchDeg = THREE.MathUtils.clamp(
            camRigRef.current.desiredFpPitchDeg - dy * 0.16,
            -32,
            22
          );
        }
        return;
      }

      // Throttle 3D floor-plane drag raycast + React state commits to >= 46ms
      const nowDragMs = performance.now();
      if (nowDragMs - lastDragRaycastMs < 46) return;
      lastDragRaycastMs = nowDragMs;

      if (activeInteraction.kind === 'drag-furniture') {
        const dragInstanceId = activeInteraction.instanceId;
        getNdc(e.clientX, e.clientY);
        runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, ctx.camera);
        if (!runtime.scratch.raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;

        const targetX = hitPoint.x + activeInteraction.offsetX;
        const targetZ = hitPoint.z + activeInteraction.offsetZ;
        const current = itemsRef.current.find((i) => i.instanceId === dragInstanceId);
        if (!current) return;

        const resolved = resolve3DFurnitureDrag(
          current,
          targetX,
          targetZ,
          roomRef.current,
          envelopeRef.current,
          itemsRef.current,
          islandRef.current
        );

        const def = getFurnitureById(current.catalogId);
        const name = langRef.current === 'vi' ? def.shortLabelVi : def.shortLabelEn;
        const nextStatus: 'clear' | 'tight' | 'collision' = resolved.isColliding
          ? 'collision'
          : resolved.isTightClearance
            ? 'tight'
            : 'clear';
        const nextDetail = resolved.isColliding
          ? langRef.current === 'vi'
            ? 'VA CHẠM AABB — Cần dịch chuyển'
            : 'AABB COLLISION — Reposition piece'
          : resolved.isTightClearance
            ? `${Math.round(resolved.minGapM * 100)} cm (< 60 cm walkway)`
            : `X ${resolved.clampedItem.xM.toFixed(2)}m · Y ${resolved.clampedItem.yM.toFixed(2)}m`;
        const nextFbKey = `${name}|${nextStatus}|${nextDetail}`;
        if (nextFbKey !== lastDragFeedbackKey) {
          lastDragFeedbackKey = nextFbKey;
          setDragFeedback({ label: name, status: nextStatus, detail: nextDetail });
        }

        if (
          Math.abs(resolved.clampedItem.xM - current.xM) > 0.001 ||
          Math.abs(resolved.clampedItem.yM - current.yM) > 0.001
        ) {
          onChangeItemsRef.current(
            itemsRef.current.map((it) =>
              it.instanceId === current.instanceId ? resolved.clampedItem : it
            )
          );
          ctx.runtime.invalidateShadows();
        }
        return;
      }

      if (activeInteraction.kind === 'drag-island') {
        getNdc(e.clientX, e.clientY);
        runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, ctx.camera);
        if (!runtime.scratch.raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;

        const targetCenter2D = world3DToRoom2D(
          hitPoint.x + activeInteraction.offsetX,
          hitPoint.z + activeInteraction.offsetZ,
          envelopeRef.current
        );
        const cur = islandRef.current;
        const nextIsland = clampKitchenIsland(
          {
            ...cur,
            xM: targetCenter2D.xM - cur.widthM / 2,
            yM: targetCenter2D.yM - cur.depthM / 2,
          },
          envelopeRef.current
        );
        setIsland(nextIsland);
        ctx.runtime.invalidateShadows();
        const nextNkba = computePenthouseNkbaAnalysis(nextIsland, envelopeRef.current, itemsRef.current);
        const nextLabel = langRef.current === 'vi' ? 'Đảo Bếp Đá Travertine' : 'Travertine Kitchen Island';
        const nextStatus: 'clear' | 'collision' = nextNkba.nkba.isPass ? 'clear' : 'collision';
        const nextDetail = `NKBA ${nextNkba.nkba.perimeterM.toFixed(2)}m · ${nextNkba.nkba.verdict}`;
        const nextFbKey = `${nextLabel}|${nextStatus}|${nextDetail}`;
        if (nextFbKey !== lastDragFeedbackKey) {
          lastDragFeedbackKey = nextFbKey;
          setDragFeedback({ label: nextLabel, status: nextStatus, detail: nextDetail });
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!activeInteraction) return;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      if (activeInteraction.kind === 'drag-furniture' || activeInteraction.kind === 'drag-island') {
        lastDragFeedbackKey = '';
        setDragFeedback(null);
      }
      activeInteraction = null;
    };

    const handleWheel = (e: WheelEvent) => {
      if (isWalkthroughCamera(cameraModeRef.current)) return;
      if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
      e.preventDefault();
      camRigRef.current.desiredOrbitRadius = THREE.MathUtils.clamp(
        camRigRef.current.desiredOrbitRadius + e.deltaY * 0.0065,
        3.8,
        19.5
      );
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('scroll', onScrollInvalidate, { passive: true });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isWalkthroughCamera(cameraModeRef.current)) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (!['w', 'a', 's', 'd'].includes(key)) return;
      e.preventDefault();
      const rigNow = camRigRef.current;
      const yawRad = (rigNow.desiredFpYawDeg * Math.PI) / 180;
      const forwardX = Math.sin(yawRad);
      const forwardZ = -Math.cos(yawRad);
      const rightX = Math.cos(yawRad);
      const rightZ = Math.sin(yawRad);
      const step = 0.42;
      let nx = rigNow.desiredFpPos.x;
      let nz = rigNow.desiredFpPos.z;
      if (key === 'w') {
        nx += forwardX * step;
        nz += forwardZ * step;
      } else if (key === 's') {
        nx -= forwardX * step;
        nz -= forwardZ * step;
      } else if (key === 'd') {
        nx += rightX * step;
        nz += rightZ * step;
      } else if (key === 'a') {
        nx -= rightX * step;
        nz -= rightZ * step;
      }
      const clamped = clampWalkthroughPosition({ x: nx, z: nz }, envelopeRef.current);
      rigNow.desiredFpPos.set(clamped.x, WALKTHROUGH_EYE_HEIGHT_M, clamped.z);
    };
    window.addEventListener('keydown', handleKeyDown);

    // -----------------------------------------------------------------------
    // Zero-Allocation StudioStageRuntime Frame Callback
    // -----------------------------------------------------------------------
    let hudSyncCounter = 0;
    let lastEnvKey = '';
    let lastLightingKey = '';
    let cachedAtmosphere = evaluateDiurnalAtmosphere(solarRef.current.hour, 'vernal', 55.68);
    let lastRulerDigest = '';

    runtime.start((dt, elapsedSec, scratch) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      const isSw = ctx.runtime.renderTier === 'balanced-swiftshader';
      const clampedDt = pausedRef.current ? 0 : Math.min(0.05, dt);
      const effectiveDt = pausedRef.current
        ? 0
        : isSw
          ? Math.max(dt, 0.1)
          : Math.max(dt, 0.016);
      const rigNow = camRigRef.current;
      const envNow = envelopeRef.current;

      // 0. Guided Cinematic Camera Tour Kinematics (Cartesian interior glide — ZERO wall swing!)
      const tourActiveNow = tourRef.current.active;
      let tourDesiredPosX = 0;
      let tourDesiredPosY = 0;
      let tourDesiredPosZ = 0;
      if (tourActiveNow) {
        const tourStep = stepGuidedTour(tourRef.current, clampedDt);
        tourRef.current = tourStep.state;
        const tourPose = evaluateGuidedTourPose(tourRef.current, envNow);

        if (tourStep.stopChanged) {
          setTourStopIndex(tourStep.state.stopIndex);
          foleyRef.current?.playTimberChime('tour');
          onChangeSolarHourRef.current(getGuidedTourStop(tourStep.state.stopIndex).targetSolarHour);
        }

        rigNow.desiredFov = tourPose.fov;
        rigNow.desiredOrbitTarget.set(tourPose.target[0], tourPose.target[1], tourPose.target[2]);
        tourDesiredPosX = tourPose.position[0];
        tourDesiredPosY = tourPose.position[1];
        tourDesiredPosZ = tourPose.position[2];
      }

      const camSpeed = tourActiveNow ? 5.6 : 9.5;

      // 1. Camera Pose Interpolation (guarded updateProjectionMatrix!)
      const nextFov = dampValue(camera.fov, rigNow.desiredFov, camSpeed, effectiveDt);
      if (Math.abs(nextFov - camera.fov) > 1e-4) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      const modeNow = cameraModeRef.current;
      const inCutaway = !tourActiveNow && isCutawayCamera(modeNow);
      const inWalkthrough = !tourActiveNow && isWalkthroughCamera(modeNow);

      // Hide vaulted ceiling beams during Dollhouse Cutaway & Kitchen Island elevated views
      ctx.shell.vaultedCeilingGroup.visible = !inCutaway;

      // Smooth SectionCutawayGLSL slice on East & South architectural walls
      if (inCutaway) {
        ctx.sectionCtrl.setCutaway(cutawayHeightRef.current, null);
      } else {
        ctx.sectionCtrl.setCutaway(null, null);
      }
      ctx.sectionCtrl.update(effectiveDt, 11.0);

      if (tourActiveNow) {
        // Direct Cartesian damping strictly clamped inside the loft envelope (zero spherical wall clip!)
        scratch.vec3A.set(tourDesiredPosX, tourDesiredPosY, tourDesiredPosZ);
        dampVector3(camera.position, scratch.vec3A, camSpeed, effectiveDt);
        const maxCamX = envNow.widthM / 2 - 0.55;
        const maxCamZ = envNow.depthM / 2 - 0.55;
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -maxCamX, maxCamX);
        camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.15, envNow.ceilingHeightM - 0.42);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -maxCamZ, maxCamZ);

        dampVector3(rigNow.orbitTarget, rigNow.desiredOrbitTarget, camSpeed, effectiveDt);
        camera.lookAt(rigNow.orbitTarget);

        // Keep orbit rig synced to current Cartesian pose so exiting Tour has ZERO jump!
        scratch.vec3D.subVectors(camera.position, rigNow.orbitTarget);
        const curRadius = Math.max(0.6, scratch.vec3D.length());
        rigNow.orbitRadius = rigNow.desiredOrbitRadius = curRadius;
        rigNow.orbitPhi = rigNow.desiredOrbitPhi = Math.acos(
          THREE.MathUtils.clamp(scratch.vec3D.y / curRadius, -0.99, 0.99)
        );
        rigNow.orbitTheta = rigNow.desiredOrbitTheta = Math.atan2(scratch.vec3D.x, scratch.vec3D.z);
      } else if (inWalkthrough) {
        dampVector3(rigNow.fpPos, rigNow.desiredFpPos, camSpeed, effectiveDt);
        rigNow.fpYawDeg = dampValue(rigNow.fpYawDeg, rigNow.desiredFpYawDeg, camSpeed, effectiveDt);
        rigNow.fpPitchDeg = dampValue(rigNow.fpPitchDeg, rigNow.desiredFpPitchDeg, camSpeed, effectiveDt);
        camera.position.copy(rigNow.fpPos);
        const look = computeWalkthroughLookTarget(
          { x: rigNow.fpPos.x, y: rigNow.fpPos.y, z: rigNow.fpPos.z },
          rigNow.fpYawDeg,
          rigNow.fpPitchDeg
        );
        camera.lookAt(look.x, look.y, look.z);
      } else {
        dampVector3(rigNow.orbitTarget, rigNow.desiredOrbitTarget, camSpeed, effectiveDt);
        rigNow.orbitTheta = dampValue(rigNow.orbitTheta, rigNow.desiredOrbitTheta, camSpeed, effectiveDt);
        rigNow.orbitPhi = dampValue(rigNow.orbitPhi, rigNow.desiredOrbitPhi, camSpeed, effectiveDt);
        rigNow.orbitRadius = dampValue(rigNow.orbitRadius, rigNow.desiredOrbitRadius, camSpeed, effectiveDt);

        const sinP = Math.sin(rigNow.orbitPhi);
        camera.position.set(
          rigNow.orbitTarget.x + rigNow.orbitRadius * sinP * Math.sin(rigNow.orbitTheta),
          rigNow.orbitTarget.y + rigNow.orbitRadius * Math.cos(rigNow.orbitPhi),
          rigNow.orbitTarget.z + rigNow.orbitRadius * sinP * Math.cos(rigNow.orbitTheta)
        );
        camera.lookAt(rigNow.orbitTarget);
      }

      // 2. Dirty-Checked Cached PMREM IBL + Diurnal Atmosphere + 5 Custom GLSL Shaders
      const s = solarRef.current;
      const nightFactor = THREE.MathUtils.clamp((s.hour - 18.2) / 1.8, 0, 1);
      const lightingKey = `${s.hour.toFixed(2)}|${kelvinRef.current}|${ctx.furnitureMap.size}`;

      if (lightingKey !== lastLightingKey) {
        lastLightingKey = lightingKey;
        cachedAtmosphere = evaluateDiurnalAtmosphere(s.hour, 'vernal', 55.68); // Copenhagen 55.68°N
        const nextEnvKey = nightFactor > 0.35 ? 'softbox-night' : `sky-${cachedAtmosphere.activeKeyframe}`;

        if (nextEnvKey !== lastEnvKey) {
          lastEnvKey = nextEnvKey;
          if (nightFactor > 0.35) {
            ctx.softboxPmrem.applyToScene(scene, 0.34);
          } else {
            ctx.skyPmrem.applyToScene(scene, ctx.runtime.renderer, s.hour, 'vernal');
            scene.environment = ctx.skyPmrem.getKeyframeTexture(cachedAtmosphere.activeKeyframe);
          }
        }
        scene.environmentIntensity =
          nightFactor > 0.35
            ? THREE.MathUtils.lerp(0.62, isSw ? 0.34 : 0.24, nightFactor)
            : Math.max(0.84, cachedAtmosphere.envIntensity * 1.05);

        ctx.runtime.renderer.toneMappingExposure = THREE.MathUtils.lerp(s.exposure, 0.9, nightFactor);

        ctx.sunLight.position.set(s.sunPosition.x, s.sunPosition.y, s.sunPosition.z);
        ctx.sunLight.color.set(nightFactor > 0.5 ? '#556e9c' : s.sunColorHex);
        ctx.sunLight.intensity = s.sunIntensity * THREE.MathUtils.lerp(1.15, 0.14, nightFactor);

        ctx.hemiLight.color.set(nightFactor > 0.5 ? '#2c3957' : s.hemiSkyHex);
        ctx.hemiLight.groundColor.set(nightFactor > 0.45 ? '#543219' : s.hemiGroundHex);
        ctx.hemiLight.intensity = THREE.MathUtils.lerp(s.hemiIntensity * 1.06, 0.42, nightFactor);

        // Calibrated warm candlelight/hearth DirectionalLight key + zero-PointLight bounce rig
        const lampTint = scratch.colorA.set(kelvinToHex(kelvinRef.current));
        if (nightFactor > 0.12) {
          ctx.fillLight.color.copy(lampTint);
          ctx.fillLight.position.set(1.2, 3.0, 2.4);
          ctx.fillLight.intensity = THREE.MathUtils.lerp(0.48, 1.68, nightFactor);
        } else {
          ctx.fillLight.color.setHex(0xf6ead8);
          ctx.fillLight.position.set(6.5, 4.8, 5.5);
          ctx.fillLight.intensity = 0.48;
        }

        // Update SectionCutawayGLSL (#3) lighting uniforms
        (ctx.shell.cutawayWallMat.uniforms.uSunDirection!.value as THREE.Vector3).set(
          s.sunDirection.x,
          s.sunDirection.y,
          s.sunDirection.z
        );
        (ctx.shell.cutawayWallMat.uniforms.uSunColor!.value as THREE.Color).set(s.sunColorHex);
        (ctx.shell.cutawayWallMat.uniforms.uAmbientColor!.value as THREE.Color).set(
          nightFactor > 0.5 ? '#2d3954' : s.hemiSkyHex
        );

        // Update VolumetricSunShaftGLSL (#4) static color/opacity
        const shaftAlpha = Math.max(0.03, s.sunbeamOpacity * 1.18) * (1 - nightFactor);
        ctx.shell.sunbeamGroup.visible = s.hour < 19.1;
        ctx.shell.sunbeamMat.uniforms.uOpacity!.value = shaftAlpha;
        (ctx.shell.sunbeamMat.uniforms.uSunColor!.value as THREE.Color).set(s.sunColorHex);

        // Circadian Kelvin-tuned emissive luminaires + additive warm bounce glow pools (NUM_POINT_LIGHTS=0!)
        const hyggeBoost = 0.38 + Math.max(s.hyggeLampIntensity, nightFactor) * 2.95;
        const bounceOpacity = 0.06 + Math.max(s.hyggeLampIntensity, nightFactor) * 0.38;

        ctx.islandRefs.pendantBulbMat.emissive.copy(lampTint);
        ctx.islandRefs.pendantBulbMat.emissiveIntensity = hyggeBoost;
        ctx.islandRefs.pendantBounceMat.color.copy(lampTint);
        ctx.islandRefs.pendantBounceMat.opacity = bounceOpacity;

        ctx.shell.loungePendantBulbMat.emissive.copy(lampTint);
        ctx.shell.loungePendantBulbMat.emissiveIntensity = hyggeBoost;
        ctx.shell.loungeBounceMat.color.copy(lampTint);
        ctx.shell.loungeBounceMat.opacity = bounceOpacity * 1.08;

        ctx.shell.underCabinetLedMat.emissive.copy(lampTint);
        ctx.shell.underCabinetLedMat.emissiveIntensity = hyggeBoost * 0.92;
        ctx.shell.underCabinetBounceMat.color.copy(lampTint);
        ctx.shell.underCabinetBounceMat.opacity = bounceOpacity * 0.95;

        ctx.shell.coveLedMat.emissive.copy(lampTint);
        ctx.shell.coveLedMat.emissiveIntensity = hyggeBoost * 0.88;
        ctx.shell.coveBounceMat.color.copy(lampTint);
        ctx.shell.coveBounceMat.opacity = bounceOpacity * 0.88;

        for (const entry of ctx.furnitureMap.values()) {
          if (entry.floorLampBounceMat) {
            entry.floorLampBounceMat.color.copy(lampTint);
            entry.floorLampBounceMat.opacity = bounceOpacity * 0.92;
          }
          if (entry.floorLampShadeMat) {
            entry.floorLampShadeMat.emissive.copy(lampTint);
            entry.floorLampShadeMat.emissiveIntensity = hyggeBoost;
          }
        }
      }

      // Per-frame animated GLSL shader time uniforms (zero string parsing / allocations!)
      updateSkyUniforms(ctx.shell.skyMat, cachedAtmosphere, elapsedSec);
      updateWaterUniforms(ctx.shell.fjordWaterMat, cachedAtmosphere, elapsedSec);
      ctx.shell.sunbeamMat.uniforms.uTime!.value = elapsedSec;

      const hearthLevel = 0.68 + Math.max(s.hyggeLampIntensity, nightFactor) * 1.15;
      ctx.shell.fireplaceEmberMat.uniforms.uTime!.value = elapsedSec;
      ctx.shell.fireplaceEmberMat.uniforms.uIntensity!.value = hearthLevel;
      ctx.shell.fireplaceBounceMat.opacity =
        (0.12 + Math.max(s.hyggeLampIntensity, nightFactor) * 0.42) *
        (0.94 + 0.06 * Math.sin(elapsedSec * 5.2));

      // 3. NKBA Kitchen Work-Triangle 3D Lasers
      ctx.nkbaLasers.group.visible = showNkbaRef.current;
      if (showNkbaRef.current) {
        const nk = nkbaRef.current;
        const envNow = envelopeRef.current;
        const sW = room2DToWorld3D(nk.sinkPos.xM, nk.sinkPos.yM, envNow);
        const cW = room2DToWorld3D(nk.cooktopPos.xM, nk.cooktopPos.yM + 0.12, envNow);
        const fW = room2DToWorld3D(nk.fridgePos.xM, nk.fridgePos.yM + 0.36, envNow);

        const yLaser = 0.96;
        scratch.vec3A.set(sW.x, yLaser, sW.z);
        scratch.vec3B.set(cW.x, yLaser, cW.z);
        scratch.vec3C.set(fW.x, yLaser, fW.z);

        positionLaserTube(ctx.nkbaLasers.tubeAB, scratch.vec3A, scratch.vec3B);
        positionLaserTube(ctx.nkbaLasers.tubeBC, scratch.vec3B, scratch.vec3C);
        positionLaserTube(ctx.nkbaLasers.tubeCA, scratch.vec3C, scratch.vec3A);

        const posAttr = ctx.nkbaLasers.fillMesh.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        posAttr.setXYZ(0, scratch.vec3A.x, yLaser - 0.01, scratch.vec3A.z);
        posAttr.setXYZ(1, scratch.vec3B.x, yLaser - 0.01, scratch.vec3B.z);
        posAttr.setXYZ(2, scratch.vec3C.x, yLaser - 0.01, scratch.vec3C.z);
        posAttr.needsUpdate = true;

        ctx.nkbaLasers.beaconSink.position.set(scratch.vec3A.x, yLaser + 0.005, scratch.vec3A.z);
        ctx.nkbaLasers.beaconCooktop.position.set(scratch.vec3B.x, yLaser + 0.005, scratch.vec3B.z);
        ctx.nkbaLasers.beaconFridge.position.set(scratch.vec3C.x, yLaser + 0.005, scratch.vec3C.z);

        const laserHex = nk.nkba.isPass ? 0x26b86a : 0xe03e2d;
        ctx.nkbaLasers.laserMat.color.setHex(laserHex);
        ctx.nkbaLasers.fillMat.color.setHex(laserHex);
      }

      // 4. Selected Furniture or Kitchen Island Footprint Halo
      const selId = selectedIdRef.current;
      const selSurf = selectedSurfaceRef.current;

      if (selId) {
        const selItem = itemsRef.current.find((i) => i.instanceId === selId);
        if (selItem) {
          const box = getItemBoundingBox(selItem);
          const worldC = room2DToWorld3D(box.cx, box.cy, envNow);
          const isColliding = metricsRef.current.collidingInstanceIds.includes(selId);
          const isTight = !isColliding && metricsRef.current.tightInstanceIds.includes(selId);
          const haloHex = isColliding ? 0xe03e2d : isTight ? 0xd9822b : 0xd4a962;

          ctx.halo.group.visible = true;
          ctx.halo.group.position.set(worldC.x, 0, worldC.z);
          ctx.halo.group.scale.set(box.width + 0.14, 1, box.depth + 0.14);
          ctx.halo.fillMat.color.setHex(haloHex);
          ctx.halo.fillMat.opacity = isColliding ? 0.34 : 0.18;
          ctx.halo.lineMat.color.setHex(haloHex);
        } else {
          ctx.halo.group.visible = false;
        }
      } else if (selSurf === 'kitchen-island') {
        const isl = islandRef.current;
        const worldC = room2DToWorld3D(isl.xM + isl.widthM / 2, isl.yM + isl.depthM / 2, envNow);
        const haloHex = nkbaRef.current.nkba.isPass ? 0xd4a962 : 0xe03e2d;
        ctx.halo.group.visible = true;
        ctx.halo.group.position.set(worldC.x, 0, worldC.z);
        ctx.halo.group.scale.set(isl.widthM + 0.16, 1, isl.depthM + 0.16);
        ctx.halo.fillMat.color.setHex(haloHex);
        ctx.halo.fillMat.opacity = 0.22;
        ctx.halo.lineMat.color.setHex(haloHex);
      } else {
        ctx.halo.group.visible = false;
      }

      // 4B. Wave 18 Living World Activity Director (Architect, Residents, Smart Blinds & Bot)
      const stepRes = stepPenthouseDirector(
        directorRef.current,
        clampedDt
      );
      directorRef.current = stepRes.state;
      if (stepRes.phaseChanged && stepRes.newPhaseId) {
        const nextSpec = getPenthousePhase(stepRes.newPhaseId);
        setDirectorPhaseId(stepRes.newPhaseId);
        onChangeSolarHourRef.current(nextSpec.targetSolarHour);
        foleyRef.current?.playTimberChime('phase');
      }
      const livingPose = evaluateLivingPenthousePose(
        directorRef.current,
        envNow,
        livingAnchorsRef.current
      );
      updateLivingPenthouseActors(ctx.livingActors, livingPose, elapsedSec);

      // 5. Project 3D Measurement Ruler labels cleanly at low frequency (deduped!)
      hudSyncCounter += 1;
      if (hudSyncCounter % 6 === 0 && ctx.rulerTool.getPins().length > 0) {
        const projected = ctx.rulerTool.projectAll(camera, ctx.viewportW, ctx.viewportH);
        const digest = projected
          .map((p) => `${p.id}:${p.visible ? 1 : 0}:${Math.round(p.midpoint2D[0])},${Math.round(p.midpoint2D[1])}`)
          .join('|');
        if (digest !== lastRulerDigest) {
          lastRulerDigest = digest;
          setProjectedRulers(projected);
        }
      }
    });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', onScrollInvalidate);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerUp);
      canvas.removeEventListener('wheel', handleWheel);

      const ctx = sceneCtxRef.current;
      if (ctx) {
        ctx.sectionCtrl.unregisterCutawayMaterial(ctx.shell.cutawayWallMat);
        ctx.livingActors.dispose();
        ctx.islandRefs.pendantBounceMat.dispose();
        ctx.islandRefs.pendantBulbMat.dispose();
        ctx.materials.dispose();
        ctx.runtime.dispose();
        sceneCtxRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prevMaterialKeyRef = useRef<string>(
    `${woodId}|${fabricId}|${activePackageId}`
  );
  const prevEnvelopeKeyRef = useRef<string>(
    `${envelope.widthM.toFixed(2)}|${envelope.depthM.toFixed(2)}|${envelope.ceilingHeightM.toFixed(2)}`
  );

  // ---------------------------------------------------------------------------
  // Instant (<20ms) In-Place Material / Package Hot-Swap (ZERO geometry/shader rebuild!)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const matKey = `${woodId}|${fabricId}|${activePackageId}`;
    if (prevMaterialKeyRef.current === matKey) return;
    prevMaterialKeyRef.current = matKey;

    const palette = PENTHOUSE_MATERIAL_PALETTES[woodId];
    const fabric = getFabricFinish(fabricId);
    updatePenthouseMaterialsInPlace(
      ctx.materials,
      palette,
      fabric.swatchHex,
      fabric.weaveHex,
      activePkgTheme,
      ctx.shell.cutawayWallMat
    );
    if (ctx.runtime.renderTier === 'balanced-swiftshader') {
      clampMaterialAnisotropyForSoftware(ctx.materials);
    }
    foleyRef.current?.playTimberChime('finish');
    ctx.runtime.publishTelemetrySnapshot();
  }, [woodId, fabricId, activePackageId, activePkgTheme]);

  // ---------------------------------------------------------------------------
  // Structural Shell Rebuild ONLY when Room Envelope Dimensions Actually Change
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const envKey = `${envelope.widthM.toFixed(2)}|${envelope.depthM.toFixed(2)}|${envelope.ceilingHeightM.toFixed(2)}`;
    if (prevEnvelopeKeyRef.current === envKey) return;
    prevEnvelopeKeyRef.current = envKey;

    ctx.sectionCtrl.unregisterCutawayMaterial(ctx.shell.cutawayWallMat);
    ctx.scene.remove(ctx.shell.shellGroup);
    disposeObject3D(ctx.shell.shellGroup, true);
    ctx.shell.cutawayWallMat.dispose();
    ctx.shell.skyMat.dispose();
    ctx.shell.fjordWaterMat.dispose();
    ctx.shell.sunbeamMat.dispose();
    ctx.shell.fireplaceEmberMat.dispose();
    ctx.shell.fireplaceBounceMat.dispose();
    ctx.shell.loungeBounceMat.dispose();
    ctx.shell.loungePendantBulbMat.dispose();
    ctx.shell.underCabinetBounceMat.dispose();
    ctx.shell.underCabinetLedMat.dispose();
    ctx.shell.coveBounceMat.dispose();
    ctx.shell.coveLedMat.dispose();

    const nextShell = buildPenthouseShell(envelope, ctx.materials, activePkgTheme);
    ctx.scene.add(nextShell.shellGroup);
    ctx.sectionCtrl.registerCutawayMaterial(nextShell.cutawayWallMat);
    ctx.shell = nextShell;

    const islandCenter = room2DToWorld3D(
      islandRef.current.xM + islandRef.current.widthM / 2,
      islandRef.current.yM + islandRef.current.depthM / 2,
      envelope
    );
    ctx.islandRefs.group.position.set(islandCenter.x, 0, islandCenter.z);

    for (const item of itemsRef.current) {
      const entry = ctx.furnitureMap.get(item.instanceId);
      if (!entry) continue;
      const box = getItemBoundingBox(item);
      const world = room2DToWorld3D(box.cx, box.cy, envelope);
      entry.group.position.set(world.x, 0, world.z);
      entry.group.rotation.y = (-item.rotation * Math.PI) / 180;
    }

    const hasUserDining = itemsRef.current.some((it) => it.catalogId === 'solid-oak-dining-table');
    nextShell.diningStagingGroup.visible = !hasUserDining;

    ctx.scene.remove(ctx.livingActors.rootGroup);
    ctx.livingActors.dispose();
    const nextLivingActors = buildLivingPenthouseActors(envelope, ctx.materials);
    ctx.scene.add(nextLivingActors.rootGroup);
    updateLivingPenthouseActors(
      nextLivingActors,
      evaluateLivingPenthousePose(directorRef.current, envelope, livingAnchorsRef.current),
      directorRef.current.totalElapsedSec
    );
    ctx.livingActors = nextLivingActors;

    ctx.runtime.invalidateShadows();
    ctx.runtime.publishTelemetrySnapshot();
  }, [envelope, activePkgTheme]);

  // ---------------------------------------------------------------------------
  // Incremental Furniture Sync (Instant 2D CAD <-> 3D Spatial Twin Mirror)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const currentIds = new Set(items.map((i) => i.instanceId));
    for (const [id, entry] of ctx.furnitureMap.entries()) {
      if (!currentIds.has(id)) {
        ctx.furnitureRoot.remove(entry.group);
        disposeObject3D(entry.group, true);
        entry.floorLampBounceMat?.dispose();
        entry.floorLampShadeMat?.dispose();
        ctx.furnitureMap.delete(id);
      }
    }

    for (const item of items) {
      let entry = ctx.furnitureMap.get(item.instanceId);
      if (!entry || entry.catalogId !== item.catalogId) {
        if (entry) {
          ctx.furnitureRoot.remove(entry.group);
          disposeObject3D(entry.group, true);
          entry.floorLampBounceMat?.dispose();
          entry.floorLampShadeMat?.dispose();
        }
        const built = buildFurniture3D(item.catalogId, ctx.materials);
        built.group.userData = { draggableKind: 'furniture', instanceId: item.instanceId };
        ctx.furnitureRoot.add(built.group);
        entry = {
          instanceId: item.instanceId,
          catalogId: item.catalogId,
          group: built.group,
          floorLampBounceMat: built.floorLampBounceMat,
          floorLampShadeMat: built.floorLampShadeMat,
        };
        ctx.furnitureMap.set(item.instanceId, entry);
      }

      const box = getItemBoundingBox(item);
      const world = room2DToWorld3D(box.cx, box.cy, envelope);
      entry.group.position.set(world.x, 0, world.z);
      entry.group.rotation.y = (-item.rotation * Math.PI) / 180;
    }

    ctx.pickTargets.length = 0;
    for (const entry of ctx.furnitureMap.values()) {
      ctx.pickTargets.push(entry.group);
    }
    ctx.pickTargets.push(ctx.islandRefs.group);

    ctx.shell.diningStagingGroup.visible = !items.some((it) => it.catalogId === 'solid-oak-dining-table');
    ctx.runtime.invalidateShadows();
    ctx.runtime.publishTelemetrySnapshot();
  }, [items, envelope]);

  // Sync Kitchen Island position
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const center = room2DToWorld3D(
      island.xM + island.widthM / 2,
      island.yM + island.depthM / 2,
      envelope
    );
    ctx.islandRefs.group.position.set(center.x, 0, center.z);
    ctx.runtime.invalidateShadows();
  }, [island, envelope]);

  // Invalidate shadows cleanly when diurnal hour or cutaway height shifts
  useEffect(() => {
    sceneCtxRef.current?.runtime.invalidateShadows();
  }, [solarHour, cutawayHeightM]);

  // Sync 3D MeasurementRulerTool lines whenever measurements array changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.rulerTool.clear();
    for (const m of measurements) {
      const a = room2DToWorld3D(m.start.xM, m.start.yM, envelope);
      const b = room2DToWorld3D(m.end.xM, m.end.yM, envelope);
      ctx.rulerTool.addPin(
        [a.x, 0.06, a.z],
        [b.x, 0.06, b.z],
        formatRulerLength(m.lengthM, measurementUnit)
      );
    }
    if (measurements.length === 0) {
      setProjectedRulers([]);
    } else {
      setProjectedRulers(
        ctx.rulerTool.projectAll(
          ctx.camera,
          ctx.viewportW,
          ctx.viewportH,
          measurementUnit === 'imperial' ? 'ft' : 'm'
        )
      );
    }
  }, [measurements, measurementUnit, envelope]);

  const handleSelectCamera = (preset: CameraPresetId) => {
    if (tourRef.current.active) {
      tourRef.current = stopGuidedTour(tourRef.current);
      setTourActive(false);
    }
    onChangeCameraMode(preset);
    if (preset === 'evening-hygge') {
      onChangeSolarHour(20.5);
      foleyRef.current?.playTimberChime('lighting');
    } else if (preset === 'window-daylight-pov') {
      onChangeSolarHour(9.0);
      foleyRef.current?.playTimberChime('lighting');
    } else if (preset === 'living-lounge' && solarHour >= 19.2) {
      onChangeSolarHour(16.5);
      foleyRef.current?.playTimberChime('lighting');
    }
  };

  const handleToggleGuidedTour = () => {
    const nextTour = toggleGuidedTour(tourRef.current);
    tourRef.current = nextTour;
    setTourActive(nextTour.active);
    setTourStopIndex(nextTour.stopIndex);
    if (nextTour.active) {
      if (isCutawayCamera(cameraMode) || isWalkthroughCamera(cameraMode)) {
        onChangeCameraMode('living-lounge');
      }
      const firstStop = getGuidedTourStop(nextTour.stopIndex);
      onChangeSolarHour(firstStop.targetSolarHour);
      foleyRef.current?.playTimberChime('tour');
    }
  };

  const handleJumpGuidedTourStop = (stopIndex: number) => {
    const nextTour = jumpToGuidedTourStop(tourRef.current, stopIndex);
    tourRef.current = nextTour;
    setTourActive(true);
    setTourStopIndex(nextTour.stopIndex);
    if (isCutawayCamera(cameraMode) || isWalkthroughCamera(cameraMode)) {
      onChangeCameraMode('living-lounge');
    }
    const stop = getGuidedTourStop(nextTour.stopIndex);
    onChangeSolarHour(stop.targetSolarHour);
    foleyRef.current?.playTimberChime('tour');
  };

  const handleToggleNordicSound = () => {
    const controller = foleyRef.current;
    if (!controller) return;
    const nextState = controller.toggle();
    setSoundEnabled(nextState.enabled);
    if (nextState.enabled) {
      controller.playTimberChime('finish');
    }
  };

  const handleSelectLivingPhase = (phaseId: PenthousePhaseId) => {
    const nextDirector = selectPenthousePhase(directorRef.current, phaseId, false);
    directorRef.current = nextDirector;
    setDirectorPhaseId(phaseId);
    const spec = getPenthousePhase(phaseId);
    onChangeSolarHour(spec.targetSolarHour);
    foleyRef.current?.playTimberChime('phase');
    const ctx = sceneCtxRef.current;
    if (ctx) {
      updateLivingPenthouseActors(
        ctx.livingActors,
        evaluateLivingPenthousePose(nextDirector, envelopeRef.current, livingAnchorsRef.current),
        nextDirector.totalElapsedSec
      );
      ctx.runtime.invalidateShadows();
    }
  };

  const handleToggleAutoCycle = () => {
    const nextDirector = togglePenthouseAutoCycle(directorRef.current);
    directorRef.current = nextDirector;
    setDirectorAutoCycle(nextDirector.autoCycle);
  };

  const activeLivingPhaseSpec = useMemo(
    () => getPenthousePhase(directorPhaseId),
    [directorPhaseId]
  );

  const activeTourStopSpec = useMemo(
    () => getGuidedTourStop(tourStopIndex),
    [tourStopIndex]
  );

  const selectedSurfaceMeta = selectedSurface ? getArchitecturalSurface(selectedSurface) : null;

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#141210]"
      data-testid="penthouse-3d-stage"
    >
      {/* Full-Bleed Live WebGL 3D Canvas Viewport */}
      <div className="relative h-full w-full flex-1 overflow-hidden">
        {webglError ? (
          <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center text-[#f4efe6]">
            <p className="font-display text-2xl font-medium">
              {lang === 'vi' ? 'Không thể khởi tạo WebGL 3D' : 'WebGL 3D Context Unavailable'}
            </p>
            <p className="mt-2 max-w-md text-xs text-[#c9bfb2]">
              {lang === 'vi'
                ? 'Trình duyệt hiện chưa bật tăng tốc đồ họa WebGL. Bạn vẫn có thể sử dụng đầy đủ Mặt bằng 2D CAD và Dự toán BOQ.'
                : 'Hardware or software WebGL is currently disabled. All 2D CAD, package pricing, and BOQ modules remain active.'}
            </p>
          </div>
        ) : (
          <div ref={mountRef} className="absolute inset-0 h-full w-full" />
        )}

        {/* Unified Responsive Top HUD Bar (Zero Overlap at 390px & 1440px, >= 12:1 Contrast) */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-start justify-between gap-1.5 sm:inset-x-3 sm:top-3">
          {/* Left Architectural Telemetry Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="font-mono-tech inline-flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-1 text-[9px] font-semibold tracking-[0.11em] uppercase text-[#f8f4ed] shadow-sm sm:gap-1.5 sm:px-3 sm:text-[10px]"
              style={{ backgroundColor: 'rgba(16, 14, 12, 0.9)' }}
            >
              <SunIcon className="h-3 w-3 text-[#f0b467]" />
              <span>{solar.formattedTime}</span>
              <span className="opacity-50">|</span>
              <span>{solar.indoorLux} lx</span>
              <span className="hidden opacity-50 sm:inline">|</span>
              <span className="hidden sm:inline">{kelvin}K</span>
            </span>

            <span
              className="font-mono-tech hidden items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[10px] font-medium tracking-[0.12em] uppercase text-[#ebe4d8] shadow-sm md:inline-flex"
              style={{ backgroundColor: 'rgba(16, 14, 12, 0.88)' }}
            >
              <span>
                {envelope.widthM.toFixed(1)}×{envelope.depthM.toFixed(1)}m Loft
              </span>
              <span className="opacity-50">|</span>
              <span>{metrics.circulationRatioPct.toFixed(0)}% Flow</span>
            </span>

            {selectedSurfaceMeta && (
              <span
                className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#d4a962]/60 px-2.5 py-1 text-[9px] font-semibold tracking-[0.1em] uppercase text-[#f8e6c1] shadow-sm sm:px-3 sm:text-[10px]"
                style={{ backgroundColor: 'rgba(26, 21, 15, 0.94)' }}
              >
                <CheckIcon className="h-3 w-3 text-[#d4a962]" />
                <span>{lang === 'vi' ? selectedSurfaceMeta.nameVi : selectedSurfaceMeta.nameEn}</span>
              </span>
            )}
          </div>

          {/* Right Precision Tool Toggles (Fixed positions: zero layout shift, solid crisp pills) */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                aria-pressed={tourActive}
                data-testid="toggle-guided-tour-btn"
                onClick={handleToggleGuidedTour}
                className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold tracking-[0.09em] uppercase shadow-sm transition-colors cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
                style={
                  tourActive
                    ? {
                        backgroundColor: 'rgba(212, 169, 98, 0.96)',
                        borderColor: '#fff1d4',
                        color: '#14110d',
                      }
                    : {
                        backgroundColor: 'rgba(16, 14, 12, 0.9)',
                        borderColor: 'rgba(255,255,255,0.16)',
                        color: '#f5f0e7',
                      }
                }
              >
                <CompassRoseIcon className="h-3 w-3" />
                <span>
                  {tourActive
                    ? lang === 'vi'
                      ? 'Dạo 3D: Bật'
                      : 'Tour: ON'
                    : lang === 'vi'
                      ? 'Dạo 3D'
                      : 'Tour'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={soundEnabled}
                data-testid="toggle-nordic-sound-btn"
                onClick={handleToggleNordicSound}
                className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold tracking-[0.09em] uppercase shadow-sm transition-colors cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
                style={
                  soundEnabled
                    ? {
                        backgroundColor: 'rgba(77, 107, 83, 0.95)',
                        borderColor: '#9ad6ab',
                        color: '#f4fff7',
                      }
                    : {
                        backgroundColor: 'rgba(16, 14, 12, 0.9)',
                        borderColor: 'rgba(255,255,255,0.16)',
                        color: '#f5f0e7',
                      }
                }
              >
                <SoundWaveIcon className="h-3 w-3" />
                <span>
                  {soundEnabled
                    ? lang === 'vi'
                      ? 'Âm: BẬT'
                      : 'Sound: ON'
                    : lang === 'vi'
                      ? 'Âm: TẮT'
                      : 'Sound: OFF'}
                </span>
              </button>

              <button
                type="button"
                data-testid="toggle-3d-ruler-btn"
                onClick={() => {
                  if (tourRef.current.active) {
                    tourRef.current = stopGuidedTour(tourRef.current);
                    setTourActive(false);
                  }
                  setPendingRulerStart(null);
                  onToggleRulerMode();
                }}
                className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold tracking-[0.09em] uppercase shadow-sm transition-colors cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
                style={
                  rulerMode
                    ? {
                        backgroundColor: 'rgba(205, 154, 82, 0.96)',
                        borderColor: '#f3d49b',
                        color: '#14110d',
                      }
                    : {
                        backgroundColor: 'rgba(16, 14, 12, 0.9)',
                        borderColor: 'rgba(255,255,255,0.16)',
                        color: '#f5f0e7',
                      }
                }
              >
                <TriangleRulerIcon className="h-3 w-3" />
                <span>{rulerMode ? (lang === 'vi' ? 'Đang Đo' : 'Ruler On') : lang === 'vi' ? 'Thước' : 'Ruler'}</span>
              </button>

              <button
                type="button"
                data-testid="toggle-nkba-lasers-btn"
                onClick={() => setShowNkbaLasers((v) => !v)}
                className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-semibold tracking-[0.09em] uppercase shadow-sm transition-colors cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px]"
                style={
                  showNkbaLasers
                    ? {
                        backgroundColor: 'rgba(42, 145, 92, 0.94)',
                        borderColor: '#7ce5ad',
                        color: '#081b11',
                      }
                    : {
                        backgroundColor: 'rgba(16, 14, 12, 0.9)',
                        borderColor: 'rgba(255,255,255,0.16)',
                        color: '#f5f0e7',
                      }
                }
              >
                <LampBulbIcon className="h-3 w-3" />
                <span>NKBA {nkbaAnalysis.nkba.perimeterM.toFixed(1)}m</span>
              </button>
            </div>

            {tourActive && (
              <div
                data-testid="guided-tour-stop-pill"
                className="flex flex-wrap items-center justify-end gap-1 rounded-full border border-[#d4a962]/55 px-2.5 py-1 text-[9px] text-[#f8f0df] shadow-sm sm:text-[10px]"
                style={{ backgroundColor: 'rgba(16, 14, 12, 0.92)' }}
              >
                <span className="font-mono-tech font-semibold uppercase tracking-wider text-[#e4be7a]">
                  {activeTourStopSpec.index + 1}/{GUIDED_TOUR_STOPS.length}{' '}
                  {lang === 'vi' ? activeTourStopSpec.labelVi : activeTourStopSpec.labelEn}
                </span>
                <span className="hidden opacity-40 md:inline">|</span>
                <div className="flex items-center gap-1" role="group" aria-label="Guided Tour Stops">
                  {GUIDED_TOUR_STOPS.map((stop) => {
                    const isCurrent = stop.index === tourStopIndex;
                    return (
                      <button
                        key={stop.id}
                        type="button"
                        data-testid={`tour-stop-${stop.id}`}
                        aria-label={lang === 'vi' ? stop.labelVi : stop.labelEn}
                        aria-pressed={isCurrent}
                        onClick={() => handleJumpGuidedTourStop(stop.index)}
                        className="font-mono-tech rounded-full px-1.5 py-0.5 text-[9px] font-semibold transition-colors cursor-pointer"
                        style={
                          isCurrent
                            ? { backgroundColor: '#d4a962', color: '#14110c' }
                            : { backgroundColor: 'rgba(255,255,255,0.08)', color: '#dfd6c8' }
                        }
                      >
                        {stop.index + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isCutawayCamera(cameraMode) && (
              <div
                className="hidden items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-[10px] text-[#f5f0e7] shadow-sm sm:flex"
                style={{ backgroundColor: 'rgba(16, 14, 12, 0.92)' }}
              >
                <span className="font-mono-tech uppercase tracking-wider text-[#d4a962]">
                  Cut {cutawayHeightM.toFixed(2)}m
                </span>
                <input
                  type="range"
                  min={0.35}
                  max={3.1}
                  step={0.05}
                  value={cutawayHeightM}
                  onChange={(e) => onChangeCutawayHeightM(Number(e.target.value))}
                  aria-label="Section Cutaway Height Meters"
                  className="w-20 accent-[#d4a962] cursor-pointer"
                />
              </div>
            )}
          </div>
        </div>

        {/* Ruler Mode Instruction Banner */}
        {rulerMode && (
          <div
            className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 rounded-full border border-[#d4a962]/70 px-4 py-1.5 font-mono-tech text-[11px] font-semibold text-[#fcebc8]"
            style={{ backgroundColor: 'rgba(20, 16, 12, 0.9)' }}
          >
            {pendingRulerStart
              ? lang === 'vi'
                ? `Điểm A (${pendingRulerStart.xM.toFixed(2)}m, ${pendingRulerStart.yM.toFixed(2)}m) — Nhấp Điểm B trên sàn`
                : `Point A (${pendingRulerStart.xM.toFixed(2)}m, ${pendingRulerStart.yM.toFixed(2)}m) — Click Point B on floor`
              : lang === 'vi'
                ? 'Nhấp 2 điểm bất kỳ trên sàn 3D để đo kích thước thực'
                : 'Click any 2 points on the 3D floor to measure distance'}
          </div>
        )}

        {/* 3D-to-2D Projected Measurement Ruler Vector Lines & Badges */}
        {projectedRulers.length > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden="true"
          >
            {projectedRulers.map((pm) =>
              pm.visible ? (
                <g key={`line-${pm.id}`}>
                  <line
                    x1={pm.start2D.x}
                    y1={pm.start2D.y}
                    x2={pm.end2D.x}
                    y2={pm.end2D.y}
                    stroke="#e7bd73"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                  />
                  <circle cx={pm.start2D.x} cy={pm.start2D.y} r="4" fill="#e7bd73" />
                  <circle cx={pm.end2D.x} cy={pm.end2D.y} r="4" fill="#e7bd73" />
                </g>
              ) : null
            )}
          </svg>
        )}
        {projectedRulers.map((pm) =>
          pm.visible ? (
            <div
              key={pm.id}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#e0b86e] px-2.5 py-0.5 font-mono-tech text-[10px] font-bold text-[#fff8ea] shadow-lg"
              style={{
                left: `${pm.midpoint2D[0]}px`,
                top: `${pm.midpoint2D[1]}px`,
                backgroundColor: 'rgba(18, 15, 11, 0.92)',
              }}
            >
              {pm.label}
            </div>
          ) : null
        )}

        {/* Live 3D Drag AABB Collision / Clearance Pill */}
        {dragFeedback && (
          <div
            className="pointer-events-none absolute top-14 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-xl"
            style={
              dragFeedback.status === 'collision'
                ? { backgroundColor: 'rgba(165, 36, 26, 0.94)', borderColor: '#ff9c92', color: '#fff' }
                : dragFeedback.status === 'tight'
                  ? { backgroundColor: 'rgba(180, 96, 20, 0.94)', borderColor: '#ffd08f', color: '#fff' }
                  : { backgroundColor: 'rgba(26, 112, 66, 0.94)', borderColor: '#8df0b8', color: '#fff' }
            }
          >
            {dragFeedback.status === 'clear' ? (
              <CheckIcon className="h-3.5 w-3.5" />
            ) : (
              <AlertTriangleIcon className="h-3.5 w-3.5" />
            )}
            <span>{dragFeedback.label}:</span>
            <span className="font-mono-tech">{dragFeedback.detail}</span>
          </div>
        )}

        {/* Bottom Floating Living Scene + Camera / Lighting Dock (All-Lighting High Contrast) */}
        <div
          className="absolute inset-x-2 bottom-2 z-10 flex flex-col gap-1.5 rounded-2xl border border-white/15 px-2.5 py-1.5 shadow-lg sm:inset-x-3 sm:bottom-3 sm:px-3 sm:py-2"
          style={{ backgroundColor: 'rgba(16, 14, 12, 0.91)' }}
          data-testid="loft-bottom-dock"
        >
          {/* Row 1: Penthouse Living Scene Director (4 Interactive Choreography Phases + Auto-Cycle) */}
          <div
            className="flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 pb-1.5"
            data-testid="penthouse-living-scene-bar"
          >
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Penthouse Living Scene Phases">
              <span className="font-mono-tech mr-0.5 hidden items-center gap-1.5 text-[9px] font-semibold tracking-[0.12em] uppercase text-[#c9beae] md:inline-flex">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: activeLivingPhaseSpec.accentHex }}
                />
                <span>{lang === 'vi' ? 'Nhịp Sống' : 'Living Scene'}</span>
              </span>

              {PENTHOUSE_PHASES.map((phase) => {
                const isActive = directorPhaseId === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    aria-pressed={isActive}
                    data-testid={`living-phase-${phase.id}`}
                    onClick={() => handleSelectLivingPhase(phase.id)}
                    className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-[0.05em] uppercase transition-all cursor-pointer sm:px-2.5 sm:py-0.5 sm:text-[10px]"
                    style={
                      isActive
                        ? {
                            backgroundColor: phase.accentHex,
                            borderColor: '#fff1d4',
                            color: '#14110c',
                          }
                        : {
                            backgroundColor: 'rgba(255,255,255,0.06)',
                            borderColor: 'rgba(255,255,255,0.14)',
                            color: '#ede6da',
                          }
                    }
                  >
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: isActive ? '#14110c' : phase.accentHex,
                      }}
                    />
                    <span>{lang === 'vi' ? phase.labelVi : phase.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden max-w-[270px] truncate text-[10px] text-[#d6cbb9] xl:inline">
                {lang === 'vi' ? activeLivingPhaseSpec.captionVi : activeLivingPhaseSpec.captionEn}
              </span>
              <button
                type="button"
                aria-pressed={directorAutoCycle}
                data-testid="living-auto-cycle-btn"
                onClick={handleToggleAutoCycle}
                className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-[0.07em] uppercase transition-colors cursor-pointer sm:px-2.5 sm:text-[10px]"
                style={
                  directorAutoCycle
                    ? {
                        backgroundColor: 'rgba(124, 181, 148, 0.24)',
                        borderColor: '#8ad4a7',
                        color: '#e8fff1',
                      }
                    : {
                        backgroundColor: 'rgba(255,255,255,0.05)',
                        borderColor: 'rgba(255,255,255,0.16)',
                        color: '#d8cfc2',
                      }
                }
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: directorAutoCycle ? '#7ce5ad' : '#9c9284',
                  }}
                />
                <span>{lang === 'vi' ? 'Tự Động' : 'Auto'}</span>
              </button>
            </div>
          </div>

          {/* Row 2: 5 Architectural Camera Modes + Circadian Lighting Controls */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          {/* 5 Architectural Camera & Cutaway Modes */}
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Loft Camera Views">
            {(
              [
                { id: 'living-lounge', en: 'Living Lounge', vi: 'Phòng Khách' },
                { id: 'kitchen-island', en: 'Kitchen Island', vi: 'Đảo Bếp' },
                { id: 'dollhouse-cutaway', en: 'Dollhouse Cutaway', vi: 'Mặt Cắt 3D' },
                { id: 'window-daylight-pov', en: 'Window Daylight POV', vi: 'Góc Cửa Sổ' },
                { id: 'evening-hygge', en: 'Evening Hygge', vi: 'Đêm Hygge' },
              ] as const
            ).map((cam) => {
              const active =
                cameraMode === cam.id ||
                (cam.id === 'dollhouse-cutaway' && cameraMode === 'isometric') ||
                (cam.id === 'kitchen-island' && cameraMode === 'kitchen') ||
                (cam.id === 'window-daylight-pov' && cameraMode === 'walkthrough');
              return (
                <button
                  key={cam.id}
                  type="button"
                  data-testid={`camera-preset-${cam.id}`}
                  onClick={() => handleSelectCamera(cam.id)}
                  className="font-mono-tech rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-[0.06em] uppercase transition-all cursor-pointer sm:px-2.5 sm:py-1 sm:text-[10px]"
                  style={
                    active
                      ? { backgroundColor: '#d4a962', color: '#14110c' }
                      : { color: '#ece5d9', backgroundColor: 'rgba(255,255,255,0.06)' }
                  }
                >
                  {lang === 'vi' ? cam.vi : cam.en}
                </button>
              );
            })}
          </div>

          {/* Circadian Lighting Presets + Smooth Scrubber */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1">
              {CIRCADIAN_QUICK_STOPS.map((stop) => {
                const isNear = Math.abs(solarHour - stop.hour) < 0.75;
                return (
                  <button
                    key={stop.id}
                    type="button"
                    data-testid={`solar-preset-${stop.id}`}
                    onClick={() => {
                      onChangeSolarHour(stop.hour);
                      foleyRef.current?.playTimberChime('lighting');
                    }}
                    className="font-mono-tech rounded-full border px-2 py-0.5 text-[9px] font-medium transition-colors cursor-pointer sm:text-[10px]"
                    style={
                      isNear
                        ? {
                            backgroundColor: 'rgba(244, 189, 108, 0.24)',
                            borderColor: '#e7b46a',
                            color: '#fff4df',
                          }
                        : {
                            backgroundColor: 'transparent',
                            borderColor: 'rgba(255,255,255,0.16)',
                            color: '#d6cdc0',
                          }
                    }
                  >
                    {stop.time} <span className="hidden sm:inline">{lang === 'vi' ? stop.vi : stop.en}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-1.5 sm:flex">
              <input
                type="range"
                data-testid="solar-hour-slider"
                aria-label={lang === 'vi' ? 'Giờ chiếu nắng Bắc Âu' : 'Nordic Solar Hour'}
                min={MIN_SOLAR_HOUR}
                max={MAX_SOLAR_HOUR}
                step={0.25}
                value={solarHour}
                onChange={(e) => onChangeSolarHour(Number(e.target.value))}
                className="w-24 accent-[#e2b066] sm:w-28 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => {
                  if (tourRef.current.active) {
                    tourRef.current = stopGuidedTour(tourRef.current);
                    setTourActive(false);
                  }
                  onChangeCameraMode('living-lounge');
                  handleSelectLivingPhase(DEFAULT_PENTHOUSE_PHASE_ID);
                }}
                aria-label="Reset camera and daylight"
                title={lang === 'vi' ? 'Đặt lại góc nhìn chuẩn' : 'Reset hero framing'}
                className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 text-[#ece5d9] hover:border-[#d4a962] hover:text-[#d4a962] cursor-pointer"
              >
                <RotateCwIcon className="h-3 w-3" />
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
