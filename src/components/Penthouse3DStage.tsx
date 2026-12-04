import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { getFurnitureById } from '../engines/catalog';
import { getFabricFinish, type FabricFinishId, type WoodFinishId } from '../engines/materials';
import {
  clampKitchenIsland,
  clampWalkthroughPosition,
  computePenthouseEnvelope,
  computePenthouseNkbaAnalysis,
  computeSolarLightingState,
  computeWalkthroughLookTarget,
  DEFAULT_SOLAR_HOUR,
  getCameraPresetPose,
  getDefaultKitchenIsland,
  getWalkthroughWaypoints,
  MAX_SOLAR_HOUR,
  MIN_SOLAR_HOUR,
  PENTHOUSE_MATERIAL_PALETTES,
  resolve3DFurnitureDrag,
  room2DToWorld3D,
  SOLAR_MOOD_PRESETS,
  WALKTHROUGH_EYE_HEIGHT_M,
  world3DToRoom2D,
  type CameraPresetId,
  type KitchenIslandState,
  type PenthousePaletteId,
  type WalkthroughWaypoint,
} from '../engines/penthouse3DEngine';
import {
  computeDampFactor,
  createFpsTelemetryTracker,
  formatFpsTelemetry,
  shouldRunRafLoop,
} from '../engines/studioMotion';
import {
  getEffectiveSize,
  getItemBoundingBox,
  type PlacedFurniture,
  type RoomDimensions,
  type RoomMetrics,
} from '../engines/roomPlanner';
import type { Language } from '../i18n/translations';
import {
  AlertTriangleIcon,
  CheckIcon,
  LampBulbIcon,
  RotateCwIcon,
  SunIcon,
  TriangleRulerIcon,
} from './Icons';
import {
  buildFurniture3D,
  buildKitchenIslandGroup,
  buildPenthouseShell,
  createExteriorSkyTexture,
  createPenthouseMaterials,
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
  woodId: WoodFinishId;
  onSelectWood: (woodId: WoodFinishId) => void;
  fabricId: FabricFinishId;
  metrics: RoomMetrics;
  isPaused?: boolean;
  onTogglePause?: () => void;
  resetSignal?: number;
}

interface BuiltInstanceEntry {
  instanceId: string;
  catalogId: PlacedFurniture['catalogId'];
  group: THREE.Group;
  floorLampLight?: THREE.PointLight;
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

function positionLaserTube(
  tube: THREE.Mesh,
  a: THREE.Vector3,
  b: THREE.Vector3
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.01, dir.length());
  tube.position.copy(a).add(b).multiplyScalar(0.5);
  tube.scale.set(1, len, 1);
  tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function buildNkbaLaserGroup(): NkbaLaserRefs {
  const group = new THREE.Group();
  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x2e9b63,
    transparent: true,
    opacity: 0.92,
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x2e9b63,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const tubeGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.0, 12);
  const tubeAB = new THREE.Mesh(tubeGeo, laserMat);
  const tubeBC = new THREE.Mesh(tubeGeo, laserMat);
  const tubeCA = new THREE.Mesh(tubeGeo, laserMat);
  group.add(tubeAB, tubeBC, tubeCA);

  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(9), 3)
  );
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  group.add(fillMesh);

  const beaconGeo = new THREE.RingGeometry(0.11, 0.17, 28);
  const pinGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.92, 10);

  const makeBeacon = () => {
    const ring = new THREE.Mesh(beaconGeo, laserMat);
    ring.rotation.x = -Math.PI / 2;
    const pin = new THREE.Mesh(pinGeo, laserMat);
    pin.rotation.x = Math.PI / 2;
    // Drop vertical laser plumb-line down from counter-height (0.95m) toward floor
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
    color: 0x2ea366,
    transparent: true,
    opacity: 0.22,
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
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2ea366 });
  const borderLine = new THREE.LineLoop(lineGeo, lineMat);
  group.add(borderLine);

  group.visible = false;
  return { group, fillMesh, borderLine, fillMat, lineMat };
}

function buildWaypointRings(waypoints: WalkthroughWaypoint[]): {
  group: THREE.Group;
  rings: THREE.Mesh[];
  ringMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf4e3c6,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringGeo = new THREE.RingGeometry(0.18, 0.26, 28);
  const rings: THREE.Mesh[] = [];
  for (const wp of waypoints) {
    const mesh = new THREE.Mesh(ringGeo, ringMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(wp.pos[0], 0.024, wp.pos[2]);
    mesh.userData = { waypointId: wp.id };
    group.add(mesh);
    rings.push(mesh);
  }
  group.visible = false;
  return { group, rings, ringMat };
}

export function Penthouse3DStage({
  lang,
  room,
  items,
  onChangeItems,
  selectedId,
  onSelectId,
  woodId,
  onSelectWood,
  fabricId,
  metrics,
  isPaused: externalPaused,
  onTogglePause,
  resetSignal = 0,
}: Penthouse3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const syncLoopRef = useRef<(() => void) | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [internalPaused, setInternalPaused] = useState(false);
  const isPaused = externalPaused ?? internalPaused;
  const handleTogglePause = () => {
    if (onTogglePause) onTogglePause();
    else setInternalPaused((p) => !p);
  };
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;

  // Interactive Stage State
  const [solarHour, setSolarHour] = useState<number>(DEFAULT_SOLAR_HOUR);
  const [cameraMode, setCameraMode] = useState<CameraPresetId>('isometric');
  const [activeWaypointId, setActiveWaypointId] =
    useState<WalkthroughWaypoint['id']>('lounge-hero');
  const [showNkbaLasers, setShowNkbaLasers] = useState<boolean>(true);
  const [islandSelected, setIslandSelected] = useState<boolean>(false);
  const [dragFeedback, setDragFeedback] = useState<{
    label: string;
    status: 'clear' | 'tight' | 'collision';
    detail: string;
  } | null>(null);

  const envelope = useMemo(() => computePenthouseEnvelope(room), [room]);
  const solar = useMemo(() => computeSolarLightingState(solarHour), [solarHour]);
  const waypoints = useMemo(() => getWalkthroughWaypoints(envelope), [envelope]);

  const [island, setIsland] = useState<KitchenIslandState>(() =>
    getDefaultKitchenIsland(envelope)
  );

  // Keep island cleanly clamped if room envelope expands
  useEffect(() => {
    setIsland((prev) => clampKitchenIsland(prev, envelope));
  }, [envelope]);

  const nkbaAnalysis = useMemo(
    () => computePenthouseNkbaAnalysis(island, envelope, items),
    [island, envelope, items]
  );

  // Latest React props/state refs for 60fps Three.js loop & pointer handlers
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
  const islandSelectedRef = useRef(islandSelected);
  islandSelectedRef.current = islandSelected;
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const solarRef = useRef(solar);
  solarRef.current = solar;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const nkbaRef = useRef(nkbaAnalysis);
  nkbaRef.current = nkbaAnalysis;
  const showNkbaRef = useRef(showNkbaLasers);
  showNkbaRef.current = showNkbaLasers;
  const onChangeItemsRef = useRef(onChangeItems);
  onChangeItemsRef.current = onChangeItems;
  const onSelectIdRef = useRef(onSelectId);
  onSelectIdRef.current = onSelectId;
  const langRef = useRef(lang);
  langRef.current = lang;

  // Persistent Three.js Scene Handles
  const sceneCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    fillLight: THREE.DirectionalLight;
    materials: PenthouseMaterials;
    shell: PenthouseShellRefs;
    islandRefs: KitchenIslandRefs;
    furnitureRoot: THREE.Group;
    furnitureMap: Map<string, BuiltInstanceEntry>;
    nkbaLasers: NkbaLaserRefs;
    halo: ReturnType<typeof buildFootprintHalo>;
    waypointRefs: ReturnType<typeof buildWaypointRings>;
    lastSkyKey: string;
  } | null>(null);

  // Camera smooth interpolation rig state
  const camRigRef = useRef({
    // Isometric/Kitchen spherical orbit state
    orbitTarget: new THREE.Vector3(0.15, 0.45, -0.25),
    desiredOrbitTarget: new THREE.Vector3(0.15, 0.45, -0.25),
    orbitTheta: Math.atan2(8.65, 9.05),
    desiredOrbitTheta: Math.atan2(8.65, 9.05),
    orbitPhi: 0.98,
    desiredOrbitPhi: 0.98,
    orbitRadius: 14.3,
    desiredOrbitRadius: 14.3,
    // First-person walkthrough POV state (eye height 1.62m)
    fpPos: new THREE.Vector3(-3.55, WALKTHROUGH_EYE_HEIGHT_M, 2.35),
    desiredFpPos: new THREE.Vector3(-3.55, WALKTHROUGH_EYE_HEIGHT_M, 2.35),
    fpYawDeg: 38,
    desiredFpYawDeg: 38,
    fpPitchDeg: -6,
    desiredFpPitchDeg: -6,
    desiredFov: 38,
  });

  // Update camera rig when switching camera preset or envelope changes
  useEffect(() => {
    const pose = getCameraPresetPose(cameraMode, envelope);
    const rig = camRigRef.current;
    rig.desiredFov = pose.fov;

    if (cameraMode === 'walkthrough') {
      const wp = waypoints.find((w) => w.id === activeWaypointId) ?? waypoints[0]!;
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
  }, [cameraMode, activeWaypointId, envelope, waypoints]);

  // ---------------------------------------------------------------------------
  // Primary Three.js Mount & 60fps Render Loop
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(360, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = solarRef.current.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'block h-full w-full touch-none select-none';
    renderer.domElement.setAttribute('data-testid', 'penthouse-3d-canvas');
    renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D Sunlit Scandinavian Penthouse WebGL Canvas'
    );

    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(solarRef.current.sceneBgHex);

    const initPose = getCameraPresetPose(cameraModeRef.current, envelopeRef.current);
    const camera = new THREE.PerspectiveCamera(initPose.fov, initW / initH, 0.1, 80);
    camera.position.set(...initPose.position);
    camera.lookAt(...initPose.target);

    // Sync initial rig directly so first frame renders instantly at hero framing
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

    // Architectural Lighting Rig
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
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 1.0;
    sunLight.shadow.camera.far = 30.0;
    sunLight.shadow.camera.left = -8.5;
    sunLight.shadow.camera.right = 8.5;
    sunLight.shadow.camera.top = 7.5;
    sunLight.shadow.camera.bottom = -7.5;
    sunLight.shadow.bias = -0.00045;
    sunLight.shadow.normalBias = 0.028;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Subtle interior bounce fill from East-South so shadow faces retain Scandinavian warmth
    const fillLight = new THREE.DirectionalLight(0xf6ead8, 0.36);
    fillLight.position.set(7.5, 5.0, 6.0);
    fillLight.castShadow = false;
    scene.add(fillLight);

    // Build initial materials, penthouse shell, island, lasers, halo, waypoints
    const palette = PENTHOUSE_MATERIAL_PALETTES[woodId];
    const fabric = getFabricFinish(fabricId);
    const materials = createPenthouseMaterials(palette, fabric.swatchHex, fabric.weaveHex);
    const shell = buildPenthouseShell(envelopeRef.current, materials);
    scene.add(shell.shellGroup);

    const islandRefs = buildKitchenIslandGroup(islandRef.current, materials);
    const islandCenter = room2DToWorld3D(
      islandRef.current.xM + islandRef.current.widthM / 2,
      islandRef.current.yM + islandRef.current.depthM / 2,
      envelopeRef.current
    );
    islandRefs.group.position.set(islandCenter.x, 0, islandCenter.z);
    islandRefs.group.userData = { draggableKind: 'kitchen-island' };
    scene.add(islandRefs.group);

    const furnitureRoot = new THREE.Group();
    scene.add(furnitureRoot);

    const nkbaLasers = buildNkbaLaserGroup();
    scene.add(nkbaLasers.group);

    const halo = buildFootprintHalo();
    scene.add(halo.group);

    const waypointRefs = buildWaypointRings(getWalkthroughWaypoints(envelopeRef.current));
    scene.add(waypointRefs.group);

    sceneCtxRef.current = {
      renderer,
      scene,
      camera,
      sunLight,
      hemiLight,
      fillLight,
      materials,
      shell,
      islandRefs,
      furnitureRoot,
      furnitureMap: new Map(),
      nkbaLasers,
      halo,
      waypointRefs,
      lastSkyKey: '',
    };

    // -----------------------------------------------------------------------
    // Pointer Raycast: Direct 3D Furniture Drag + Island Drag + Orbit/Look
    // -----------------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    type PointerInteraction =
      | {
          kind: 'drag-furniture';
          instanceId: string;
          offsetX: number;
          offsetZ: number;
          pointerId: number;
        }
      | {
          kind: 'drag-island';
          offsetX: number;
          offsetZ: number;
          pointerId: number;
        }
      | {
          kind: 'orbit';
          lastX: number;
          lastY: number;
          pointerId: number;
        }
      | {
          kind: 'look';
          lastX: number;
          lastY: number;
          moved: boolean;
          pointerId: number;
        };

    let activeInteraction: PointerInteraction | null = null;

    const getNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const findDraggableAncestor = (
      obj: THREE.Object3D | null
    ): { kind: 'furniture'; instanceId: string } | { kind: 'kitchen-island' } | null => {
      let cur = obj;
      while (cur) {
        if (cur.userData?.draggableKind === 'furniture' && typeof cur.userData.instanceId === 'string') {
          return { kind: 'furniture', instanceId: cur.userData.instanceId };
        }
        if (cur.userData?.draggableKind === 'kitchen-island') {
          return { kind: 'kitchen-island' };
        }
        cur = cur.parent;
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;
      getNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, ctx.camera);

      // In walkthrough POV, check if user clicked a glowing floor waypoint ring first
      if (cameraModeRef.current === 'walkthrough') {
        const wpHits = raycaster.intersectObjects(ctx.waypointRefs.rings, false);
        if (wpHits.length > 0) {
          const wpId = wpHits[0]!.object.userData?.waypointId as WalkthroughWaypoint['id'] | undefined;
          if (wpId) {
            setActiveWaypointId(wpId);
            return;
          }
        }
        renderer.domElement.setPointerCapture(e.pointerId);
        activeInteraction = {
          kind: 'look',
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
          pointerId: e.pointerId,
        };
        return;
      }

      // Check direct hit against 3D furniture pieces + Kitchen Island
      const targets: THREE.Object3D[] = [
        ...Array.from(ctx.furnitureMap.values()).map((entry) => entry.group),
        ctx.islandRefs.group,
      ];
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0 && raycaster.ray.intersectPlane(floorPlane, hitPoint)) {
        // Prioritize solid furniture over floor rug when overlapping
        let chosen = findDraggableAncestor(hits[0]!.object);
        for (const hit of hits) {
          const cand = findDraggableAncestor(hit.object);
          if (!cand) continue;
          if (cand.kind === 'kitchen-island') {
            chosen = cand;
            break;
          }
          const foundItem = itemsRef.current.find((i) => i.instanceId === cand.instanceId);
          if (foundItem && !getFurnitureById(foundItem.catalogId).isRug) {
            chosen = cand;
            break;
          }
        }

        if (chosen?.kind === 'furniture') {
          const found = itemsRef.current.find((i) => i.instanceId === chosen.instanceId);
          if (found) {
            const box = getItemBoundingBox(found);
            const curWorld = room2DToWorld3D(box.cx, box.cy, envelopeRef.current);
            setIslandSelected(false);
            onSelectIdRef.current(found.instanceId);
            renderer.domElement.setPointerCapture(e.pointerId);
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
          setIslandSelected(true);
          renderer.domElement.setPointerCapture(e.pointerId);
          activeInteraction = {
            kind: 'drag-island',
            offsetX: curWorld.x - hitPoint.x,
            offsetZ: curWorld.z - hitPoint.z,
            pointerId: e.pointerId,
          };
          return;
        }
      }

      // Otherwise orbit smoothly around the penthouse
      renderer.domElement.setPointerCapture(e.pointerId);
      activeInteraction = {
        kind: 'orbit',
        lastX: e.clientX,
        lastY: e.clientY,
        pointerId: e.pointerId,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const ctx = sceneCtxRef.current;
      if (!ctx || !activeInteraction) return;

      if (activeInteraction.kind === 'drag-furniture') {
        const dragInstanceId = activeInteraction.instanceId;
        getNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, ctx.camera);
        if (!raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;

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
        setDragFeedback({
          label: name,
          status: resolved.isColliding ? 'collision' : resolved.isTightClearance ? 'tight' : 'clear',
          detail: resolved.isColliding
            ? langRef.current === 'vi'
              ? 'VA CHẠM AABB — Cần dịch chuyển!'
              : 'AABB COLLISION — Reposition piece'
            : resolved.isTightClearance
              ? `${Math.round(resolved.minGapM * 100)} cm (< 60 cm walkway)`
              : `X ${resolved.clampedItem.xM.toFixed(2)}m · Y ${resolved.clampedItem.yM.toFixed(2)}m`,
        });

        if (
          Math.abs(resolved.clampedItem.xM - current.xM) > 0.001 ||
          Math.abs(resolved.clampedItem.yM - current.yM) > 0.001
        ) {
          const next = itemsRef.current.map((it) =>
            it.instanceId === current.instanceId ? resolved.clampedItem : it
          );
          onChangeItemsRef.current(next);
        }
        return;
      }

      if (activeInteraction.kind === 'drag-island') {
        getNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, ctx.camera);
        if (!raycaster.ray.intersectPlane(floorPlane, hitPoint)) return;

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
        const nextNkba = computePenthouseNkbaAnalysis(
          nextIsland,
          envelopeRef.current,
          itemsRef.current
        );
        setDragFeedback({
          label: langRef.current === 'vi' ? 'Đảo Bếp Đá Travertine' : 'Limestone Kitchen Island',
          status: nextNkba.nkba.isPass ? 'clear' : 'collision',
          detail: `NKBA ${nextNkba.nkba.perimeterM.toFixed(2)}m · ${nextNkba.nkba.verdict}`,
        });
        return;
      }

      const dx = e.clientX - activeInteraction.lastX;
      const dy = e.clientY - activeInteraction.lastY;
      activeInteraction.lastX = e.clientX;
      activeInteraction.lastY = e.clientY;

      if (activeInteraction.kind === 'orbit') {
        camRigRef.current.desiredOrbitTheta -= dx * 0.0065;
        camRigRef.current.desiredOrbitPhi = THREE.MathUtils.clamp(
          camRigRef.current.desiredOrbitPhi - dy * 0.0055,
          0.32,
          1.34
        );
      } else if (activeInteraction.kind === 'look') {
        if (Math.abs(dx) + Math.abs(dy) > 2) activeInteraction.moved = true;
        camRigRef.current.desiredFpYawDeg -= dx * 0.24;
        camRigRef.current.desiredFpPitchDeg = THREE.MathUtils.clamp(
          camRigRef.current.desiredFpPitchDeg - dy * 0.18,
          -34,
          24
        );
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!activeInteraction) return;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
      if (
        activeInteraction.kind === 'drag-furniture' ||
        activeInteraction.kind === 'drag-island'
      ) {
        setDragFeedback(null);
      }
      activeInteraction = null;
    };

    const handleWheel = (e: WheelEvent) => {
      if (cameraModeRef.current === 'walkthrough') return;
      e.preventDefault();
      camRigRef.current.desiredOrbitRadius = THREE.MathUtils.clamp(
        camRigRef.current.desiredOrbitRadius + e.deltaY * 0.008,
        6.2,
        21.0
      );
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });

    // WASD smooth movement inside First-Person Walkthrough POV
    const handleKeyDown = (e: KeyboardEvent) => {
      if (cameraModeRef.current !== 'walkthrough') return;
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

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(280, Math.floor(entry.contentRect.width));
      const h = Math.max(320, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // 60fps / 120Hz Animation Loop with Visibility + IntersectionObserver + Reduced Motion
    let rafId = 0;
    let lastMs = 0;
    let elapsed = 0;
    let isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isStageVisible = true;
    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = reducedMotionQuery?.matches ?? false;
    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
    };
    reducedMotionQuery?.addEventListener?.('change', onReducedMotionChange);
    const fpsTracker = createFpsTelemetryTracker(500);
    const setFpsPill = (text: string) => {
      if (fpsPillRef.current && fpsPillRef.current.textContent !== text) {
        fpsPillRef.current.textContent = text;
      }
    };

    const renderSingleFrame = (nowMs: number, advanceClock: boolean) => {
      const ctx = sceneCtxRef.current;
      if (!ctx) return;

      const dt = !advanceClock || lastMs === 0 ? 0 : Math.min((nowMs - lastMs) / 1000, 0.05);
      lastMs = nowMs;
      elapsed += reducedMotion ? dt * 0.25 : dt;
      const damp = computeDampFactor(8.5, Math.max(dt, 1 / 120));
      const rigNow = camRigRef.current;

      // 1. Smooth frame-rate-independent camera interpolation
      camera.fov = THREE.MathUtils.lerp(camera.fov, rigNow.desiredFov, damp);
      camera.updateProjectionMatrix();

      const isWalkthrough = cameraModeRef.current === 'walkthrough';
      ctx.shell.walkthroughEnclosures.visible = isWalkthrough;
      ctx.waypointRefs.group.visible = isWalkthrough;

      if (isWalkthrough) {
        rigNow.fpPos.lerp(rigNow.desiredFpPos, damp);
        rigNow.fpYawDeg = THREE.MathUtils.lerp(rigNow.fpYawDeg, rigNow.desiredFpYawDeg, damp);
        rigNow.fpPitchDeg = THREE.MathUtils.lerp(rigNow.fpPitchDeg, rigNow.desiredFpPitchDeg, damp);
        camera.position.copy(rigNow.fpPos);
        const look = computeWalkthroughLookTarget(
          { x: rigNow.fpPos.x, y: rigNow.fpPos.y, z: rigNow.fpPos.z },
          rigNow.fpYawDeg,
          rigNow.fpPitchDeg
        );
        camera.lookAt(look.x, look.y, look.z);
        // Subtle gentle pulse on walkthrough floor waypoint rings (calmed under reduced motion)
        ctx.waypointRefs.ringMat.opacity = reducedMotion
          ? 0.62
          : 0.52 + 0.22 * Math.sin(elapsed * 2.8);
      } else {
        rigNow.orbitTarget.lerp(rigNow.desiredOrbitTarget, damp);
        rigNow.orbitTheta = THREE.MathUtils.lerp(rigNow.orbitTheta, rigNow.desiredOrbitTheta, damp);
        rigNow.orbitPhi = THREE.MathUtils.lerp(rigNow.orbitPhi, rigNow.desiredOrbitPhi, damp);
        rigNow.orbitRadius = THREE.MathUtils.lerp(rigNow.orbitRadius, rigNow.desiredOrbitRadius, damp);

        const sinP = Math.sin(rigNow.orbitPhi);
        camera.position.set(
          rigNow.orbitTarget.x + rigNow.orbitRadius * sinP * Math.sin(rigNow.orbitTheta),
          rigNow.orbitTarget.y + rigNow.orbitRadius * Math.cos(rigNow.orbitPhi),
          rigNow.orbitTarget.z + rigNow.orbitRadius * sinP * Math.cos(rigNow.orbitTheta)
        );
        camera.lookAt(rigNow.orbitTarget);
      }

      // 2. Live Solar Lighting & 2700K Hygge Lamp Automation (zero per-frame Color allocation)
      const s = solarRef.current;
      if (ctx.scene.background instanceof THREE.Color) {
        ctx.scene.background.set(s.sceneBgHex);
      } else {
        ctx.scene.background = new THREE.Color(s.sceneBgHex);
      }
      ctx.renderer.toneMappingExposure = s.exposure;

      ctx.sunLight.position.set(s.sunPosition.x, s.sunPosition.y, s.sunPosition.z);
      ctx.sunLight.color.set(s.sunColorHex);
      ctx.sunLight.intensity = s.sunIntensity;

      ctx.hemiLight.color.set(s.hemiSkyHex);
      ctx.hemiLight.groundColor.set(s.hemiGroundHex);
      ctx.hemiLight.intensity = s.hemiIntensity;
      ctx.fillLight.intensity = THREE.MathUtils.lerp(0.14, 0.42, 1 - s.hyggeLampIntensity);

      // Volumetric sunbeams rotate gently with solar sweep & fade at midday/night
      ctx.shell.sunbeamGroup.visible = s.sunbeamOpacity > 0.015;
      ctx.shell.sunbeamMat.opacity = s.sunbeamOpacity;
      ctx.shell.sunbeamMat.color.set(s.sunColorHex);

      // Update exterior sky backdrop only when hour mood buckets shift meaningfully
      const skyKey = `${s.skyTopHex}|${s.skyHorizonHex}|${s.moodId}`;
      if (ctx.lastSkyKey !== skyKey) {
        ctx.lastSkyKey = skyKey;
        const oldMap = ctx.shell.skyMaterial.map;
        ctx.shell.skyMaterial.map = createExteriorSkyTexture(
          s.skyTopHex,
          s.skyHorizonHex,
          s.moodId === 'hygge-night',
          s.moodId === 'golden-hour' || s.moodId === 'dawn'
        );
        ctx.shell.skyMaterial.needsUpdate = true;
        oldMap?.dispose();
      }

      // Automatic 2700K Nordic Hygge Lamps (Pendant + Floor Lamps + Kitchen Under-Cabinet + Slat Cove)
      ctx.islandRefs.pendantLight.intensity = s.pendantPointIntensity;
      ctx.islandRefs.pendantBulbMat.emissiveIntensity = 0.2 + s.hyggeLampIntensity * 2.4;

      ctx.shell.underCabinetLight.intensity = s.underCabinetIntensity;
      ctx.shell.underCabinetLedMat.emissiveIntensity = 0.25 + s.hyggeLampIntensity * 2.3;

      ctx.shell.coveLight.intensity = s.hyggeLampIntensity * 4.2;
      ctx.shell.coveLedMat.emissiveIntensity = 0.15 + s.hyggeLampIntensity * 2.2;

      for (const entry of ctx.furnitureMap.values()) {
        if (entry.floorLampLight) {
          entry.floorLampLight.intensity = s.floorLampPointIntensity;
        }
        if (entry.floorLampShadeMat) {
          entry.floorLampShadeMat.emissiveIntensity = 0.18 + s.hyggeLampIntensity * 2.6;
        }
      }

      // 3. Live NKBA Kitchen Work-Triangle 3D Architectural Lasers (Chef Counter-Height 0.96m + Vertical Plumb Drops)
      ctx.nkbaLasers.group.visible = showNkbaRef.current;
      if (showNkbaRef.current) {
        const nk = nkbaRef.current;
        const envNow = envelopeRef.current;
        // Project Fridge & Cooktop slightly forward of cabinet face so all 3 laser vertices glow 100% unobstructed
        const sW = room2DToWorld3D(nk.sinkPos.xM, nk.sinkPos.yM, envNow);
        const cW = room2DToWorld3D(nk.cooktopPos.xM, nk.cooktopPos.yM + 0.12, envNow);
        const fW = room2DToWorld3D(nk.fridgePos.xM, nk.fridgePos.yM + 0.36, envNow);

        const yLaser = 0.96;
        const pSink = new THREE.Vector3(sW.x, yLaser, sW.z);
        const pCook = new THREE.Vector3(cW.x, yLaser, cW.z);
        const pFridge = new THREE.Vector3(fW.x, yLaser, fW.z);

        positionLaserTube(ctx.nkbaLasers.tubeAB, pSink, pCook);
        positionLaserTube(ctx.nkbaLasers.tubeBC, pCook, pFridge);
        positionLaserTube(ctx.nkbaLasers.tubeCA, pFridge, pSink);

        const posAttr = ctx.nkbaLasers.fillMesh.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        posAttr.setXYZ(0, pSink.x, yLaser - 0.01, pSink.z);
        posAttr.setXYZ(1, pCook.x, yLaser - 0.01, pCook.z);
        posAttr.setXYZ(2, pFridge.x, yLaser - 0.01, pFridge.z);
        posAttr.needsUpdate = true;

        ctx.nkbaLasers.beaconSink.position.set(pSink.x, yLaser + 0.005, pSink.z);
        ctx.nkbaLasers.beaconCooktop.position.set(pCook.x, yLaser + 0.005, pCook.z);
        ctx.nkbaLasers.beaconFridge.position.set(pFridge.x, yLaser + 0.005, pFridge.z);

        const pulse = 0.72 + 0.25 * Math.sin(elapsed * 4.0);
        const laserHex = nk.nkba.isPass ? 0x26b86a : 0xe03e2d;
        ctx.nkbaLasers.laserMat.color.setHex(laserHex);
        ctx.nkbaLasers.laserMat.opacity = nk.nkba.isPass ? 0.94 : pulse;
        ctx.nkbaLasers.fillMat.color.setHex(laserHex);
        ctx.nkbaLasers.fillMat.opacity = nk.nkba.isPass ? 0.16 : 0.24 * pulse;
      }

      // 4. Live Selected Furniture / Kitchen Island Footprint Halo + Collision Pulse
      const selId = selectedIdRef.current;
      const isIslSel = islandSelectedRef.current;
      const envNow = envelopeRef.current;

      if (selId) {
        const selItem = itemsRef.current.find((i) => i.instanceId === selId);
        if (selItem) {
          const box = getItemBoundingBox(selItem);
          const worldC = room2DToWorld3D(box.cx, box.cy, envNow);
          const isColliding = metricsRef.current.collidingInstanceIds.includes(selId);
          const isTight = !isColliding && metricsRef.current.tightInstanceIds.includes(selId);
          const pulse = 0.55 + 0.45 * Math.sin(elapsed * 6.5);
          const haloHex = isColliding ? 0xe03e2d : isTight ? 0xd9822b : 0x2ea366;

          ctx.halo.group.visible = true;
          ctx.halo.group.position.set(worldC.x, 0, worldC.z);
          ctx.halo.group.scale.set(box.width + 0.12, 1, box.depth + 0.12);
          ctx.halo.fillMat.color.setHex(haloHex);
          ctx.halo.fillMat.opacity = isColliding ? 0.38 * pulse : 0.2;
          ctx.halo.lineMat.color.setHex(haloHex);
        } else {
          ctx.halo.group.visible = false;
        }
      } else if (isIslSel) {
        const isl = islandRef.current;
        const worldC = room2DToWorld3D(isl.xM + isl.widthM / 2, isl.yM + isl.depthM / 2, envNow);
        const haloHex = nkbaRef.current.nkba.isPass ? 0x2ea366 : 0xe03e2d;
        ctx.halo.group.visible = true;
        ctx.halo.group.position.set(worldC.x, 0, worldC.z);
        ctx.halo.group.scale.set(isl.widthM + 0.14, 1, isl.depthM + 0.14);
        ctx.halo.fillMat.color.setHex(haloHex);
        ctx.halo.fillMat.opacity = 0.22;
        ctx.halo.lineMat.color.setHex(haloHex);
      } else {
        ctx.halo.group.visible = false;
      }

      renderer.render(scene, camera);

      if (advanceClock) {
        const sample = fpsTracker.sample(nowMs);
        if (sample) {
          setFpsPill(sample.label);
        }
      }
    };

    const animate = (nowMs: number) => {
      if (!shouldRunRafLoop(isDocHidden, isStageVisible, pausedRef.current)) {
        rafId = 0;
        return;
      }
      renderSingleFrame(nowMs, true);
      rafId = window.requestAnimationFrame(animate);
    };

    const syncLoopState = () => {
      if (shouldRunRafLoop(isDocHidden, isStageVisible, pausedRef.current)) {
        if (!rafId) {
          lastMs = 0;
          fpsTracker.reset();
          rafId = window.requestAnimationFrame(animate);
        }
      } else {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastMs = 0;
        fpsTracker.reset();
        renderSingleFrame(performance.now(), false);
        setFpsPill(formatFpsTelemetry(0, 0, true));
      }
    };

    syncLoopRef.current = syncLoopState;

    const onVisibilityChange = () => {
      isDocHidden = document.hidden;
      syncLoopState();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isStageVisible = entries[0]?.isIntersecting ?? true;
              syncLoopState();
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    renderSingleFrame(performance.now(), false);
    syncLoopState();

    return () => {
      syncLoopRef.current = null;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener?.('change', onReducedMotionChange);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);

      const ctx = sceneCtxRef.current;
      if (ctx) {
        disposeObject3D(ctx.shell.shellGroup, true);
        disposeObject3D(ctx.islandRefs.group, true);
        disposeObject3D(ctx.furnitureRoot, true);
        disposeObject3D(ctx.nkbaLasers.group, false);
        disposeObject3D(ctx.halo.group, false);
        disposeObject3D(ctx.waypointRefs.group, false);
        ctx.shell.skyMaterial.map?.dispose();
        ctx.shell.skyMaterial.dispose();
        ctx.shell.sunbeamMat.map?.dispose();
        ctx.shell.sunbeamMat.dispose();
        ctx.shell.underCabinetLedMat.dispose();
        ctx.shell.coveLedMat.dispose();
        ctx.islandRefs.pendantBulbMat.dispose();
        ctx.materials.dispose();
        sceneCtxRef.current = null;
      }
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------------------
  // Rebuild Shell & Materials whenever Wood Palette, Fabric, or Room Envelope changes
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const palette = PENTHOUSE_MATERIAL_PALETTES[woodId];
    const fabric = getFabricFinish(fabricId);
    const nextMaterials = createPenthouseMaterials(palette, fabric.swatchHex, fabric.weaveHex);

    // Swap Penthouse Shell cleanly
    ctx.scene.remove(ctx.shell.shellGroup);
    disposeObject3D(ctx.shell.shellGroup, true);
    ctx.shell.skyMaterial.map?.dispose();
    ctx.shell.skyMaterial.dispose();
    ctx.shell.sunbeamMat.map?.dispose();
    ctx.shell.sunbeamMat.dispose();
    ctx.shell.underCabinetLedMat.dispose();
    ctx.shell.coveLedMat.dispose();

    const nextShell = buildPenthouseShell(envelope, nextMaterials);
    ctx.scene.add(nextShell.shellGroup);
    ctx.shell = nextShell;
    ctx.lastSkyKey = '';

    // Swap Kitchen Island with updated millwork wood
    ctx.scene.remove(ctx.islandRefs.group);
    disposeObject3D(ctx.islandRefs.group, true);
    ctx.islandRefs.pendantBulbMat.dispose();
    const nextIslandRefs = buildKitchenIslandGroup(islandRef.current, nextMaterials);
    const islW = room2DToWorld3D(
      islandRef.current.xM + islandRef.current.widthM / 2,
      islandRef.current.yM + islandRef.current.depthM / 2,
      envelope
    );
    nextIslandRefs.group.position.set(islW.x, 0, islW.z);
    nextIslandRefs.group.userData = { draggableKind: 'kitchen-island' };
    ctx.scene.add(nextIslandRefs.group);
    ctx.islandRefs = nextIslandRefs;

    // Swap Walkthrough waypoint rings for updated envelope
    ctx.scene.remove(ctx.waypointRefs.group);
    disposeObject3D(ctx.waypointRefs.group, false);
    ctx.waypointRefs = buildWaypointRings(getWalkthroughWaypoints(envelope));
    ctx.scene.add(ctx.waypointRefs.group);

    // Rebuild all placed furniture with fresh wood & fabric PBR textures
    ctx.furnitureMap.forEach((entry) => {
      ctx.furnitureRoot.remove(entry.group);
      disposeObject3D(entry.group, true);
      entry.floorLampShadeMat?.dispose();
    });
    ctx.furnitureMap.clear();

    const prevMaterials = ctx.materials;
    ctx.materials = nextMaterials;
    prevMaterials.dispose();

    // Repopulate furniture immediately
    for (const item of itemsRef.current) {
      const built = buildFurniture3D(item.catalogId, nextMaterials);
      built.group.userData = { draggableKind: 'furniture', instanceId: item.instanceId };
      const box = getItemBoundingBox(item);
      const pos = room2DToWorld3D(box.cx, box.cy, envelope);
      built.group.position.set(pos.x, 0, pos.z);
      built.group.rotation.y = -(item.rotation * Math.PI) / 180;
      ctx.furnitureRoot.add(built.group);
      ctx.furnitureMap.set(item.instanceId, {
        instanceId: item.instanceId,
        catalogId: item.catalogId,
        ...built,
      });
    }
    ctx.shell.diningStagingGroup.visible = !itemsRef.current.some(
      (i) => i.catalogId === 'solid-oak-dining-table'
    );
  }, [woodId, fabricId, envelope]);

  // ---------------------------------------------------------------------------
  // Sync Live Placed Furniture Positions / Additions / Deletions (60fps Fast Diff)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;

    const activeIds = new Set(items.map((i) => i.instanceId));

    // Remove deleted instances
    for (const [id, entry] of ctx.furnitureMap.entries()) {
      if (!activeIds.has(id)) {
        ctx.furnitureRoot.remove(entry.group);
        disposeObject3D(entry.group, true);
        entry.floorLampShadeMat?.dispose();
        ctx.furnitureMap.delete(id);
      }
    }

    // Add or update active instances
    for (const item of items) {
      let entry = ctx.furnitureMap.get(item.instanceId);
      if (!entry || entry.catalogId !== item.catalogId) {
        if (entry) {
          ctx.furnitureRoot.remove(entry.group);
          disposeObject3D(entry.group, true);
          entry.floorLampShadeMat?.dispose();
        }
        const built = buildFurniture3D(item.catalogId, ctx.materials);
        built.group.userData = { draggableKind: 'furniture', instanceId: item.instanceId };
        ctx.furnitureRoot.add(built.group);
        entry = {
          instanceId: item.instanceId,
          catalogId: item.catalogId,
          ...built,
        };
        ctx.furnitureMap.set(item.instanceId, entry);
      }

      const box = getItemBoundingBox(item);
      const worldCenter = room2DToWorld3D(box.cx, box.cy, envelope);
      entry.group.position.set(worldCenter.x, 0, worldCenter.z);
      entry.group.rotation.y = -(item.rotation * Math.PI) / 180;
    }

    // Hide architectural staged dining set if user places catalog dining table
    ctx.shell.diningStagingGroup.visible = !items.some(
      (i) => i.catalogId === 'solid-oak-dining-table'
    );
  }, [items, envelope]);

  // Sync Kitchen Island 3D Transform
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const islWorld = room2DToWorld3D(
      island.xM + island.widthM / 2,
      island.yM + island.depthM / 2,
      envelope
    );
    ctx.islandRefs.group.position.set(islWorld.x, 0, islWorld.z);
  }, [island, envelope]);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [isPaused]);

  useEffect(() => {
    if (resetSignal > 0) {
      setCameraMode('isometric');
      const pose = getCameraPresetPose('isometric', envelopeRef.current);
      const rigNow = camRigRef.current;
      const target = new THREE.Vector3(...pose.target);
      const pos = new THREE.Vector3(...pose.position);
      const offset = pos.clone().sub(target);
      const radius = offset.length();
      rigNow.desiredOrbitTarget.copy(target);
      rigNow.desiredOrbitRadius = radius;
      rigNow.desiredOrbitPhi = Math.acos(
        THREE.MathUtils.clamp(offset.y / Math.max(0.01, radius), -0.99, 0.99)
      );
      rigNow.desiredOrbitTheta = Math.atan2(offset.x, offset.z);
      rigNow.desiredFov = pose.fov;
    }
  }, [resetSignal]);

  const handleResetIsland = () => {
    setIsland(getDefaultKitchenIsland(envelope));
    setIslandSelected(false);
  };

  const isNightMood = solar.moodId === 'hygge-night';
  const selectedItem = items.find((i) => i.instanceId === selectedId) ?? null;
  const selectedSize = selectedItem
    ? getEffectiveSize(selectedItem.catalogId, selectedItem.rotation)
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Main 60fps Three.js Architectural Viewport */}
      <div
        className="relative overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: isNightMood ? '#101521' : 'var(--surface)',
          borderColor: 'var(--border)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        {/* Top Floating Glass Architectural Camera & Telemetry Bar */}
        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-2">
          {/* Camera Preset Switcher */}
          <div
            className="pointer-events-auto inline-flex flex-wrap items-center gap-1 rounded-full border p-1 backdrop-blur-md"
            style={{
              backgroundColor: isNightMood
                ? 'rgba(13, 19, 32, 0.78)'
                : 'rgba(255, 253, 249, 0.86)',
              borderColor: isNightMood ? 'rgba(255,255,255,0.14)' : 'rgba(140,106,74,0.22)',
            }}
          >
            {(
              [
                {
                  id: 'isometric',
                  shortEn: '3D Model',
                  shortVi: '3D',
                  labelEn: 'Isometric Dollhouse',
                  labelVi: 'Mô Hình 3D',
                },
                {
                  id: 'walkthrough',
                  shortEn: 'POV',
                  shortVi: 'POV',
                  labelEn: 'Walkthrough POV',
                  labelVi: 'Góc Nhìn Người',
                },
                {
                  id: 'kitchen',
                  shortEn: 'Kitchen',
                  shortVi: 'Bếp',
                  labelEn: 'Kitchen Triangle',
                  labelVi: 'Tam Giác Bếp',
                },
              ] as const
            ).map((cam) => {
              const active = cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  data-camera-mode={cam.id}
                  onClick={() => setCameraMode(cam.id)}
                  className="font-mono-tech whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.09em] uppercase transition-all sm:px-3"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--btn-primary-bg)',
                          color: 'var(--btn-primary-ink)',
                        }
                      : {
                          color: isNightMood ? '#e4ddd2' : 'var(--ink-muted)',
                        }
                  }
                >
                  <span className="sm:hidden">{lang === 'vi' ? cam.shortVi : cam.shortEn}</span>
                  <span className="hidden sm:inline">{lang === 'vi' ? cam.labelVi : cam.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Live Solar Telemetry, FPS Pill & NKBA Laser Toggle */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <div
              data-testid="penthouse-fps-pill"
              aria-live="off"
              className="font-mono-tech hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tabular-nums backdrop-blur-md"
              style={{
                backgroundColor: isNightMood
                  ? 'rgba(13, 19, 32, 0.82)'
                  : 'rgba(255, 253, 249, 0.86)',
                borderColor: isNightMood ? 'rgba(255,255,255,0.16)' : 'rgba(140,106,74,0.22)',
                color: isNightMood ? '#9de2be' : 'var(--sage)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: isPaused ? '#d9822b' : '#2e9b63',
                }}
              />
              <span ref={fpsPillRef}>60 FPS · 16.7ms</span>
            </div>

            <button
              type="button"
              data-testid="penthouse-play-pause-btn"
              onClick={handleTogglePause}
              title={isPaused ? 'Resume 3D Render (Space)' : 'Pause 3D Render (Space)'}
              className="font-mono-tech inline-flex items-center rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md transition-all cursor-pointer"
              style={{
                backgroundColor: isPaused
                  ? 'rgba(202, 122, 34, 0.9)'
                  : isNightMood
                    ? 'rgba(13, 19, 32, 0.78)'
                    : 'rgba(255, 253, 249, 0.86)',
                borderColor: isPaused ? 'transparent' : 'var(--border-strong)',
                color: isPaused ? '#fffdf9' : isNightMood ? '#e4ddd2' : 'var(--ink-muted)',
              }}
            >
              {isPaused ? (lang === 'vi' ? 'Chạy' : 'Play') : (lang === 'vi' ? 'Dừng' : 'Pause')}
            </button>

            <div
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium backdrop-blur-md"
              style={{
                backgroundColor: isNightMood
                  ? 'rgba(13, 19, 32, 0.82)'
                  : 'rgba(255, 253, 249, 0.86)',
                borderColor: isNightMood ? 'rgba(255,190,112,0.35)' : 'rgba(140,106,74,0.22)',
                color: isNightMood ? '#f4e6cf' : 'var(--ink)',
              }}
            >
              {isNightMood ? (
                <LampBulbIcon className="h-3.5 w-3.5 text-[#ffb862]" />
              ) : (
                <SunIcon className="h-3.5 w-3.5 text-[#c77d33]" />
              )}
              <span>{solar.formattedTime}</span>
              <span className="opacity-45">·</span>
              <span>{solar.kelvin}K</span>
              <span className="hidden opacity-45 sm:inline">·</span>
              <span className="hidden sm:inline">{solar.indoorLux} lx</span>
            </div>

            <button
              type="button"
              data-testid="nkba-lasers-toggle"
              onClick={() => setShowNkbaLasers((prev) => !prev)}
              className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase backdrop-blur-md transition-all"
              style={{
                backgroundColor: showNkbaLasers
                  ? nkbaAnalysis.nkba.isPass
                    ? 'rgba(46, 155, 99, 0.9)'
                    : 'rgba(220, 61, 42, 0.92)'
                  : isNightMood
                    ? 'rgba(13, 19, 32, 0.78)'
                    : 'rgba(255, 253, 249, 0.84)',
                borderColor: showNkbaLasers ? 'transparent' : 'var(--border-strong)',
                color: showNkbaLasers ? '#fffdf9' : isNightMood ? '#ddd5c8' : 'var(--ink-muted)',
              }}
            >
              <TriangleRulerIcon className="h-3.5 w-3.5" />
              <span>
                NKBA {nkbaAnalysis.nkba.perimeterM.toFixed(2)}m
              </span>
            </button>
          </div>
        </div>

        {/* Live Drag / AABB Collision Toast */}
        {dragFeedback && (
          <div className="pointer-events-none absolute inset-x-0 top-14 z-10 flex justify-center px-3">
            <div
              className="font-mono-tech inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#fffdf9] shadow-lg backdrop-blur-md"
              style={{
                backgroundColor:
                  dragFeedback.status === 'collision'
                    ? 'rgba(210, 52, 36, 0.94)'
                    : dragFeedback.status === 'tight'
                      ? 'rgba(202, 122, 34, 0.94)'
                      : 'rgba(44, 134, 88, 0.92)',
              }}
            >
              {dragFeedback.status === 'collision' ? (
                <AlertTriangleIcon className="h-3.5 w-3.5" />
              ) : (
                <CheckIcon className="h-3.5 w-3.5" />
              )}
              <span>{dragFeedback.label}</span>
              <span className="opacity-70">·</span>
              <span>{dragFeedback.detail}</span>
            </div>
          </div>
        )}

        {/* WebGL Canvas Mount */}
        <div
          ref={mountRef}
          className="relative h-[360px] w-full cursor-grab active:cursor-grabbing sm:h-[460px] lg:h-[505px]"
        >
          {webglError && (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <p className="font-display text-xl font-medium">
                {lang === 'vi'
                  ? 'Trình duyệt chưa bật WebGL tăng tốc phần cứng'
                  : 'WebGL Hardware Acceleration Unavailable'}
              </p>
              <p className="mt-2 max-w-md text-xs text-[var(--ink-muted)]">
                {lang === 'vi'
                  ? 'Chuyển sang tab Mặt Bằng 2D CAD bên trên để tiếp tục bố trí nội thất.'
                  : 'Switch to 2D Architectural CAD above to continue planning your layout.'}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Overlay inside Canvas: Walkthrough Waypoints OR Subtle Interaction Hint */}
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex flex-wrap items-end justify-between gap-2">
          {cameraMode === 'walkthrough' ? (
            <div
              className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-full border p-1 backdrop-blur-md"
              style={{
                backgroundColor: isNightMood
                  ? 'rgba(13, 19, 32, 0.8)'
                  : 'rgba(255, 253, 249, 0.88)',
                borderColor: isNightMood ? 'rgba(255,255,255,0.14)' : 'rgba(140,106,74,0.22)',
              }}
            >
              {waypoints.map((wp) => {
                const active = activeWaypointId === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    data-waypoint-id={wp.id}
                    onClick={() => setActiveWaypointId(wp.id)}
                    className="font-mono-tech rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--btn-primary-bg)',
                            color: 'var(--btn-primary-ink)',
                          }
                        : {
                            color: isNightMood ? '#e4ddd2' : 'var(--ink-muted)',
                          }
                    }
                  >
                    {lang === 'vi' ? wp.labelVi : wp.labelEn}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="font-mono-tech hidden rounded-full border px-3 py-1 text-[10px] backdrop-blur-md sm:inline-flex"
              style={{
                backgroundColor: isNightMood
                  ? 'rgba(13, 19, 32, 0.72)'
                  : 'rgba(255, 253, 249, 0.84)',
                borderColor: isNightMood ? 'rgba(255,255,255,0.12)' : 'rgba(140,106,74,0.2)',
                color: isNightMood ? '#dcd4c8' : 'var(--ink-muted)',
              }}
            >
              {lang === 'vi'
                ? 'Kéo trực tiếp đồ nội thất hoặc Đảo Bếp trên sàn · Kéo nền để xoay 3D'
                : 'Drag any 3D furniture or Kitchen Island directly on floor · Drag backdrop to orbit'}
            </div>
          )}

          {/* Envelope Dimension & Hygge Lamp Status Pill */}
          <div
            className="font-mono-tech inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] backdrop-blur-md"
            style={{
              backgroundColor: isNightMood
                ? 'rgba(13, 19, 32, 0.78)'
                : 'rgba(255, 253, 249, 0.86)',
              borderColor: isNightMood ? 'rgba(255,184,98,0.3)' : 'rgba(140,106,74,0.2)',
              color: isNightMood ? '#f4dfc0' : 'var(--ink-muted)',
            }}
          >
            <span>
              {envelope.widthM.toFixed(1)}×{envelope.depthM.toFixed(1)}m
            </span>
            {solar.hyggeLampIntensity > 0.15 && (
              <>
                <span className="opacity-40">·</span>
                <span className="inline-flex items-center gap-1 text-[#d98732] font-semibold">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ffb862]" />
                  2700K HYGGE {Math.round(solar.hyggeLampIntensity * 100)}%
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Docked Scandinavian Lighting, Material Palette & NKBA Console */}
      <div
        className="rounded-2xl border p-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {/* Row 1: Real-Time Solar Shadow Scrubber + Quick Mood Pills */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--walnut-soft)', borderColor: 'var(--border)' }}
            >
              {isNightMood ? <LampBulbIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
            </span>
            <div>
              <p className="font-mono-tech text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--walnut)]">
                {lang === 'vi'
                  ? 'Thanh Trượt Ánh Nắng & Bóng Đổ 3D Thời Gian Thực'
                  : 'Real-Time Solar Shadow & 2700K Hygge Scrubber'}
              </p>
              <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
                {solar.formattedTime} · {solar.elevationDeg >= 0 ? `ALT ${solar.elevationDeg.toFixed(0)}°` : 'TWILIGHT'} ·{' '}
                {solar.kelvin}K · {solar.indoorLux} lx
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SOLAR_MOOD_PRESETS.map((preset) => {
              const active = Math.abs(solarHour - preset.hour) < 0.35;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-solar-mood={preset.id}
                  onClick={() => setSolarHour(preset.hour)}
                  className="font-mono-tech rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--btn-primary-bg)',
                          borderColor: 'var(--btn-primary-bg)',
                          color: 'var(--btn-primary-ink)',
                        }
                      : {
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink-muted)',
                        }
                  }
                >
                  {lang === 'vi' ? preset.labelVi : preset.labelEn} {preset.badgeTime}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Solar Scrubber Slider */}
        <div className="mt-3.5">
          <input
            type="range"
            data-testid="solar-hour-slider"
            aria-label="Solar Time of Day Scrubber"
            min={MIN_SOLAR_HOUR}
            max={MAX_SOLAR_HOUR}
            step={0.05}
            value={solarHour}
            onChange={(e) => setSolarHour(Number(e.target.value))}
            className="atelier-range"
          />
          <div className="font-mono-tech mt-1.5 flex justify-between text-[10px] text-[var(--ink-faint)]">
            <span>06:00 DAWN</span>
            <span>12:30 ZENITH</span>
            <span>17:30 GOLDEN HOUR</span>
            <span>21:00 HYGGE NIGHT</span>
          </div>
        </div>

        {/* Row 2: Instant 3D Material Palette Switcher + Live NKBA Triangle Telemetry */}
        <div
          className="mt-4 flex flex-col gap-3 border-t pt-3.5 lg:flex-row lg:items-center lg:justify-between"
          style={{ borderColor: 'var(--border)' }}
        >
          {/* Material Palette Switcher right on the 3D Stage */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] uppercase text-[var(--ink-faint)]">
              {lang === 'vi' ? 'Hệ Gỗ 3D' : '3D Wood Palette'}:
            </span>
            {(
              ['danish-white-oak', 'japanese-ash', 'smoked-walnut'] as PenthousePaletteId[]
            ).map((pid) => {
              const pal = PENTHOUSE_MATERIAL_PALETTES[pid];
              const active = woodId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  data-palette-id={pid}
                  onClick={() => onSelectWood(pid)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--walnut-soft)',
                          borderColor: 'var(--walnut)',
                          color: 'var(--ink)',
                        }
                      : {
                          backgroundColor: 'var(--bg)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink-muted)',
                        }
                  }
                >
                  <span
                    className="h-3 w-3 rounded-full border"
                    style={{ backgroundColor: pal.swatchHex, borderColor: 'var(--border-strong)' }}
                  />
                  <span>{lang === 'vi' ? pal.labelVi : pal.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Live NKBA Work-Triangle Laser Readout */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="font-mono-tech inline-flex flex-wrap items-center gap-1.5 rounded-full border px-3 py-1 text-[10px]"
              style={{
                backgroundColor: nkbaAnalysis.nkba.isPass
                  ? 'var(--sage-soft)'
                  : 'var(--terracotta-soft)',
                borderColor: nkbaAnalysis.nkba.isPass ? 'var(--sage)' : 'var(--terracotta)',
                color: nkbaAnalysis.nkba.isPass ? 'var(--sage)' : 'var(--terracotta)',
              }}
            >
              <span className="font-semibold">{nkbaAnalysis.nkba.verdict}</span>
              <span>·</span>
              <span>
                {nkbaAnalysis.nkba.legs.map((l) => `${l.lengthM.toFixed(2)}m`).join(' / ')}
              </span>
              <span>·</span>
              <span className="font-semibold">Σ {nkbaAnalysis.nkba.perimeterM.toFixed(2)}m</span>
            </div>

            <button
              type="button"
              onClick={handleResetIsland}
              className="font-mono-tech inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase text-[var(--ink-muted)] transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
              style={{ backgroundColor: 'var(--bg)' }}
              title="Reset Kitchen Island to NKBA Optimal Position"
            >
              <RotateCwIcon className="h-3 w-3" />
              <span>{lang === 'vi' ? 'Chuẩn Đảo Bếp' : 'Reset Island'}</span>
            </button>
          </div>
        </div>

        {/* Subtle Selection Status Hint when Kitchen Island is selected */}
        {islandSelected && !selectedItem && (
          <p className="font-mono-tech mt-2.5 text-[11px] text-[var(--walnut)]">
            {lang === 'vi'
              ? `Đang chọn Đảo Bếp Đá Travertine (${island.xM.toFixed(2)}m, ${island.yM.toFixed(2)}m) — Kéo trực tiếp trên sàn 3D để kiểm tra tia laser tam giác bếp NKBA.`
              : `Limestone Kitchen Island selected (${island.xM.toFixed(2)}m, ${island.yM.toFixed(2)}m) — Drag on the 3D floor to live-test NKBA work-triangle lasers.`}
          </p>
        )}
        {selectedItem && selectedSize && (
          <p className="font-mono-tech mt-2.5 text-[11px] text-[var(--ink-faint)]">
            {lang === 'vi' ? 'Đang chọn trên sàn 3D' : 'Active 3D Selection'}:{' '}
            <span className="font-semibold text-[var(--ink)]">
              {lang === 'vi'
                ? getFurnitureById(selectedItem.catalogId).nameVi
                : getFurnitureById(selectedItem.catalogId).nameEn}
            </span>{' '}
            ({selectedSize.widthM.toFixed(2)}×{selectedSize.depthM.toFixed(2)}m · X:{' '}
            {selectedItem.xM.toFixed(2)}m · Y: {selectedItem.yM.toFixed(2)}m)
          </p>
        )}
      </div>
    </div>
  );
}
