import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { FurnitureId } from '../engines/catalog';
import type {
  KitchenIslandState,
  PenthouseEnvelope,
  PenthouseMaterialPalette,
} from '../engines/penthouse3DEngine';
import { room2DToWorld3D } from '../engines/penthouse3DEngine';

// ---------------------------------------------------------------------------
// Deterministic Pseudo-Random Helper (zero visual flicker across rebuilds)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function adjustHexLuminance(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

// ---------------------------------------------------------------------------
// 1. Procedural High-Resolution PBR Canvas Textures (Strict-CSP Zero-Network)
// ---------------------------------------------------------------------------

export interface ProceduralTextureSet {
  herringboneDiffuse: THREE.CanvasTexture;
  herringboneBump: THREE.CanvasTexture;
  limewashDiffuse: THREE.CanvasTexture;
  travertineDiffuse: THREE.CanvasTexture;
  boucleDiffuse: THREE.CanvasTexture;
  rugDiffuse: THREE.CanvasTexture;
  woodGrainDiffuse: THREE.CanvasTexture;
  dispose: () => void;
}

export function createHerringboneTextures(palette: PenthouseMaterialPalette): {
  diffuse: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = palette.floorGrooveHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(4042);
  // Tileable herringbone layout: plank aspect 4:1 (w = 32, l = 128)
  const plankW = 32;
  const plankL = 128;

  // Draw interlocking L-pair zigzags cleanly tiling across 512x512
  for (let row = -2; row < 20; row++) {
    for (let col = -2; col < 10; col++) {
      const originX = col * plankL + (row % 2) * (plankL / 2);
      const originY = row * plankW;
      const isHorizontal = (row + col) % 2 === 0;

      const x = originX;
      const y = originY;
      const w = isHorizontal ? plankL : plankW;
      const h = isHorizontal ? plankW : plankL;

      const tone = 0.955 + rand() * 0.085;
      const baseColor = rand() > 0.5 ? palette.floorBaseHex : palette.floorAltHex;
      const fill = adjustHexLuminance(baseColor, tone);

      // Draw plank with delicate 1px architectural bevel seam
      ctx.fillStyle = fill;
      ctx.fillRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

      // Fine woodgrain fibers running along plank length
      ctx.strokeStyle = palette.floorGrainHex;
      ctx.globalAlpha = 0.14 + rand() * 0.1;
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        if (isHorizontal) {
          const gy = y + 3 + (g / 6) * (h - 6) + (rand() - 0.5) * 2;
          ctx.moveTo(x + 2, gy);
          ctx.bezierCurveTo(
            x + w * 0.35,
            gy + (rand() - 0.5) * 3,
            x + w * 0.7,
            gy + (rand() - 0.5) * 3,
            x + w - 2,
            gy
          );
        } else {
          const gx = x + 3 + (g / 6) * (w - 6) + (rand() - 0.5) * 2;
          ctx.moveTo(gx, y + 2);
          ctx.bezierCurveTo(
            gx + (rand() - 0.5) * 3,
            y + h * 0.35,
            gx + (rand() - 0.5) * 3,
            y + h * 0.7,
            gx,
            y + h - 2
          );
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;

      // Subtle light edge highlight on top/left plank bevel
      ctx.fillStyle = 'rgba(255,250,240,0.08)';
      ctx.fillRect(x + 1.5, y + 1.5, w - 3, 2);

      // Matching bump height
      const bVal = Math.round(180 + rand() * 45);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
    }
  }

  const diffuse = new THREE.CanvasTexture(diffCanvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.RepeatWrapping;
  diffuse.repeat.set(4.2, 3.2);
  diffuse.rotation = Math.PI / 4; // True 45° Scandinavian herringbone diagonal chevron!
  diffuse.colorSpace = THREE.SRGBColorSpace;
  diffuse.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4.2, 3.2);
  bump.rotation = Math.PI / 4;
  bump.anisotropy = 4;

  return { diffuse, bump };
}

export function createWoodGrainTexture(baseHex: string, grainHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(9102);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 42; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = grainHex;
    ctx.globalAlpha = 0.08 + rand() * 0.16;
    ctx.lineWidth = 0.8 + rand() * 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (rand() - 0.5) * 9, 170, y + (rand() - 0.5) * 9, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLimewashPlasterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(7731);

  ctx.fillStyle = '#f2ede4';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle artisanal mineral limewash trowel clouds
  for (let i = 0; i < 90; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 35 + rand() * 95;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    const warm = rand() > 0.5;
    grad.addColorStop(0, warm ? 'rgba(227, 217, 202, 0.14)' : 'rgba(255, 253, 248, 0.16)');
    grad.addColorStop(1, 'rgba(242, 237, 228, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(5520);

  ctx.fillStyle = '#e7dfd2';
  ctx.fillRect(0, 0, 512, 512);

  // Sedimentary Roman travertine horizontal bands
  for (let i = 0; i < 65; i++) {
    const y = rand() * 512;
    const h = 3 + rand() * 14;
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(198, 185, 165, 0.22)' : 'rgba(247, 242, 233, 0.28)';
    ctx.fillRect(0, y, 512, h);
  }
  for (let i = 0; i < 55; i++) {
    const y = rand() * 512;
    ctx.strokeStyle = 'rgba(166, 150, 128, 0.28)';
    ctx.lineWidth = 0.7 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(160, y + (rand() - 0.5) * 10, 350, y + (rand() - 0.5) * 10, 512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createBoucleTexture(fabricHex: string, weaveHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(3198);

  ctx.fillStyle = fabricHex;
  ctx.fillRect(0, 0, 256, 256);

  // Tactile woven bouclé / stonewashed linen nubs
  for (let y = 0; y < 256; y += 4) {
    for (let x = 0; x < 256; x += 4) {
      if (rand() > 0.42) {
        ctx.fillStyle = rand() > 0.5 ? weaveHex : 'rgba(255,253,248,0.45)';
        ctx.globalAlpha = 0.2 + rand() * 0.25;
        ctx.fillRect(x, y, 2.2, 2.2);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoolRugTexture(fabricHex: string, weaveHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(6012);

  ctx.fillStyle = fabricHex;
  ctx.fillRect(0, 0, 512, 512);

  // Hand-loomed Nordic ribbed wool weave
  for (let y = 0; y < 512; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? weaveHex : 'rgba(255,252,246,0.35)';
    ctx.globalAlpha = 0.16 + rand() * 0.12;
    ctx.fillRect(0, y, 512, 2.5);
  }
  ctx.globalAlpha = 1;

  // Delicate minimalist architectural border stripe
  ctx.strokeStyle = weaveHex;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 468);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 440);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createExteriorSkyTexture(
  topHex: string,
  horizonHex: string,
  isNight: boolean,
  isGolden: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(8842);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.68, horizonHex);
  grad.addColorStop(1, isNight ? '#0a1220' : horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle warm sun halo glow at golden hour / dawn
  if (isGolden && !isNight) {
    const sunGrad = ctx.createRadialGradient(255, 165, 8, 255, 165, 150);
    sunGrad.addColorStop(0, 'rgba(255, 240, 200, 0.85)');
    sunGrad.addColorStop(0.35, 'rgba(255, 178, 102, 0.38)');
    sunGrad.addColorStop(1, 'rgba(255, 150, 80, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 512, 256);
  }

  // Subtle stars at Copenhagen night
  if (isNight) {
    ctx.fillStyle = 'rgba(220, 232, 255, 0.65)';
    for (let i = 0; i < 48; i++) {
      const sx = rand() * 512;
      const sy = rand() * 125;
      const sr = 0.6 + rand() * 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Distant Nordic/Saigon riverfront architectural skyline silhouette
  const skylineColor = isNight ? '#09101d' : isGolden ? 'rgba(94, 78, 72, 0.34)' : 'rgba(130, 142, 152, 0.24)';
  ctx.fillStyle = skylineColor;
  let bx = 0;
  while (bx < 512) {
    const bw = 18 + Math.floor(rand() * 34);
    const bh = 28 + Math.floor(rand() * 68);
    ctx.fillRect(bx, 256 - bh, bw - 3, bh);
    // Warm distant apartment lights at night
    if (isNight) {
      ctx.fillStyle = 'rgba(255, 205, 128, 0.72)';
      for (let wy = 256 - bh + 6; wy < 248; wy += 9) {
        for (let wx = bx + 4; wx < bx + bw - 7; wx += 7) {
          if (rand() > 0.68) {
            ctx.fillRect(wx, wy, 2.5, 3.5);
          }
        }
      }
      ctx.fillStyle = skylineColor;
    }
    bx += bw;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunbeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255, 214, 152, 0.65)');
  grad.addColorStop(0.55, 'rgba(255, 198, 126, 0.22)');
  grad.addColorStop(1, 'rgba(255, 190, 110, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal feather
  ctx.globalCompositeOperation = 'destination-in';
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.18, 'rgba(0,0,0,1)');
  hGrad.addColorStop(0.82, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared Material Palette Container
// ---------------------------------------------------------------------------

export interface PenthouseMaterials {
  floor: THREE.MeshStandardMaterial;
  limewash: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  slatWood: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  blackSteel: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  acousticFelt: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  sagePillow: THREE.MeshStandardMaterial;
  oatPillow: THREE.MeshStandardMaterial;
  oliveLeaf: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
  balconyWood: THREE.MeshStandardMaterial;
  textures: ProceduralTextureSet;
  dispose: () => void;
}

export function createPenthouseMaterials(
  palette: PenthouseMaterialPalette,
  fabricHex: string,
  weaveHex: string
): PenthouseMaterials {
  const { diffuse: herringboneDiffuse, bump: herringboneBump } = createHerringboneTextures(palette);
  const limewashDiffuse = createLimewashPlasterTexture();
  const travertineDiffuse = createTravertineTexture();
  const boucleDiffuse = createBoucleTexture(fabricHex, weaveHex);
  const rugDiffuse = createWoolRugTexture('#ede7dc', '#cfc5b4');
  const woodGrainDiffuse = createWoodGrainTexture(palette.millworkHex, palette.floorGrainHex);

  const textures: ProceduralTextureSet = {
    herringboneDiffuse,
    herringboneBump,
    limewashDiffuse,
    travertineDiffuse,
    boucleDiffuse,
    rugDiffuse,
    woodGrainDiffuse,
    dispose: () => {
      herringboneDiffuse.dispose();
      herringboneBump.dispose();
      limewashDiffuse.dispose();
      travertineDiffuse.dispose();
      boucleDiffuse.dispose();
      rugDiffuse.dispose();
      woodGrainDiffuse.dispose();
    },
  };

  const floor = new THREE.MeshStandardMaterial({
    map: herringboneDiffuse,
    bumpMap: herringboneBump,
    bumpScale: 0.012,
    roughness: 0.56,
    metalness: 0.04,
  });

  const limewash = new THREE.MeshStandardMaterial({
    map: limewashDiffuse,
    roughness: 0.9,
    metalness: 0.0,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodGrainDiffuse,
    roughness: 0.58,
    metalness: 0.05,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.floorGrooveHex).multiplyScalar(0.75),
    roughness: 0.62,
    metalness: 0.05,
  });

  const slatWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.slatHex),
    map: woodGrainDiffuse,
    roughness: 0.55,
    metalness: 0.04,
  });

  const fabric = new THREE.MeshStandardMaterial({
    map: boucleDiffuse,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rug = new THREE.MeshStandardMaterial({
    map: rugDiffuse,
    roughness: 0.96,
    metalness: 0.0,
  });

  const travertine = new THREE.MeshStandardMaterial({
    map: travertineDiffuse,
    roughness: 0.44,
    metalness: 0.04,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xc9a15d,
    roughness: 0.28,
    metalness: 0.86,
  });

  const blackSteel = new THREE.MeshStandardMaterial({
    color: 0x1c1d1f,
    roughness: 0.36,
    metalness: 0.72,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdbeaf5,
    transparent: true,
    opacity: 0.12,
    roughness: 0.06,
    metalness: 0.1,
    reflectivity: 0.6,
    depthWrite: false,
  });

  const acousticFelt = new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.95,
    metalness: 0.0,
  });

  const ceramicCream = new THREE.MeshStandardMaterial({
    color: 0xefe9de,
    roughness: 0.42,
    metalness: 0.04,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xb66c49,
    roughness: 0.78,
    metalness: 0.02,
  });

  const sagePillow = new THREE.MeshStandardMaterial({
    color: 0x6f8470,
    roughness: 0.92,
    metalness: 0.0,
  });

  const oatPillow = new THREE.MeshStandardMaterial({
    color: 0xd8cbb8,
    roughness: 0.92,
    metalness: 0.0,
  });

  const oliveLeaf = new THREE.MeshStandardMaterial({
    color: 0x687b5e,
    roughness: 0.84,
    metalness: 0.0,
  });

  const curtain = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.94,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  const balconyWood = new THREE.MeshStandardMaterial({
    color: 0x8f775d,
    roughness: 0.76,
    metalness: 0.02,
  });

  const allMaterials = [
    floor,
    limewash,
    wood,
    darkWood,
    slatWood,
    fabric,
    rug,
    travertine,
    brass,
    blackSteel,
    glass,
    acousticFelt,
    ceramicCream,
    terracotta,
    sagePillow,
    oatPillow,
    oliveLeaf,
    curtain,
    balconyWood,
  ];

  return {
    floor,
    limewash,
    wood,
    darkWood,
    slatWood,
    fabric,
    rug,
    travertine,
    brass,
    blackSteel,
    glass,
    acousticFelt,
    ceramicCream,
    terracotta,
    sagePillow,
    oatPillow,
    oliveLeaf,
    curtain,
    balconyWood,
    textures,
    dispose: () => {
      for (const mat of allMaterials) mat.dispose();
      textures.dispose();
    },
  };
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

// ---------------------------------------------------------------------------
// 2. Sculpted Bespoke 3D Furniture Builders (10 Catalog Items)
// ---------------------------------------------------------------------------

export interface BuiltFurniture3D {
  group: THREE.Group;
  floorLampLight?: THREE.PointLight;
  floorLampShadeMat?: THREE.MeshStandardMaterial;
}

function buildNordicWishboneChair(mats: PenthouseMaterials): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.014, 0.011, 0.44, 8);
  const legPositions: [number, number][] = [
    [-0.2, -0.19],
    [0.2, -0.19],
    [-0.19, 0.19],
    [0.19, 0.19],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, mats.wood);
    leg.position.set(lx, 0.22, lz);
    g.add(leg);
  }
  // Woven cord seat
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.04, 0.43, 2, 0.012), mats.oatPillow);
  seat.position.set(0, 0.45, 0);
  g.add(seat);

  // Curved Danish backrest hoop
  const backArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.019, 8, 18, Math.PI),
    mats.wood
  );
  backArc.rotation.x = Math.PI / 2;
  backArc.rotation.z = Math.PI;
  backArc.position.set(0, 0.72, -0.02);
  g.add(backArc);

  // Rear uprights + wishbone Y-splat
  for (const side of [-0.21, 0.21]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.29, 8), mats.wood);
    post.position.set(side, 0.58, -0.18);
    g.add(post);
  }
  const splat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.018), mats.wood);
  splat.position.set(0, 0.58, -0.21);
  g.add(splat);

  enableShadows(g, true, true);
  return g;
}

export function buildFurniture3D(
  catalogId: FurnitureId,
  mats: PenthouseMaterials
): BuiltFurniture3D {
  const group = new THREE.Group();

  switch (catalogId) {
    case 'l-shaped-linen-sofa': {
      // 2.80 x 1.75 x 0.74m — Sculpted Cream Bouclé / Linen L-Sectional
      const plinthMain = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.075, 0.92), mats.darkWood);
      plinthMain.position.set(0, 0.09, -0.4);
      group.add(plinthMain);

      const plinthChaise = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.075, 1.69), mats.darkWood);
      plinthChaise.position.set(-0.86, 0.09, 0.0);
      group.add(plinthChaise);

      // Tucked solid timber architectural feet
      const footGeo = new THREE.CylinderGeometry(0.024, 0.018, 0.07, 8);
      for (const [fx, fz] of [
        [-1.3, -0.78],
        [1.3, -0.78],
        [-1.3, 0.78],
        [-0.4, 0.78],
        [1.3, 0.0],
      ] as [number, number][]) {
        const foot = new THREE.Mesh(footGeo, mats.darkWood);
        foot.position.set(fx, 0.035, fz);
        group.add(foot);
      }

      // Main sculpted seat cushions (3 plush rounded Bouclé blocks)
      const chaiseSeat = new THREE.Mesh(
        new RoundedBoxGeometry(1.04, 0.24, 1.56, 4, 0.06),
        mats.fabric
      );
      chaiseSeat.position.set(-0.85, 0.25, 0.08);
      group.add(chaiseSeat);

      const midSeat = new THREE.Mesh(
        new RoundedBoxGeometry(0.84, 0.24, 0.88, 4, 0.06),
        mats.fabric
      );
      midSeat.position.set(0.09, 0.25, -0.26);
      group.add(midSeat);

      const rightSeat = new THREE.Mesh(
        new RoundedBoxGeometry(0.84, 0.24, 0.88, 4, 0.06),
        mats.fabric
      );
      rightSeat.position.set(0.94, 0.25, -0.26);
      group.add(rightSeat);

      // Continuous rounded sculptural backrest shell
      const backrest = new THREE.Mesh(
        new RoundedBoxGeometry(2.78, 0.56, 0.24, 4, 0.065),
        mats.fabric
      );
      backrest.position.set(0, 0.44, -0.74);
      group.add(backrest);

      // Left & Right low sculpted rounded armrests
      const armLeft = new THREE.Mesh(
        new RoundedBoxGeometry(0.22, 0.42, 1.08, 4, 0.06),
        mats.fabric
      );
      armLeft.position.set(-1.29, 0.36, -0.32);
      group.add(armLeft);

      const armRight = new THREE.Mesh(
        new RoundedBoxGeometry(0.22, 0.42, 0.96, 4, 0.06),
        mats.fabric
      );
      armRight.position.set(1.29, 0.36, -0.37);
      group.add(armRight);

      // 3 plush angled backrest pillows
      for (const px of [-0.82, 0.06, 0.9]) {
        const backPillow = new THREE.Mesh(
          new RoundedBoxGeometry(0.76, 0.34, 0.16, 4, 0.055),
          mats.fabric
        );
        backPillow.position.set(px, 0.52, -0.56);
        backPillow.rotation.x = -0.18;
        group.add(backPillow);
      }

      // Curated Nordic accent throw pillows (sage, terracotta, warm oat)
      const p1 = new THREE.Mesh(
        new RoundedBoxGeometry(0.38, 0.34, 0.13, 3, 0.05),
        mats.sagePillow
      );
      p1.position.set(-1.02, 0.5, -0.44);
      p1.rotation.set(-0.22, 0.42, 0.08);
      group.add(p1);

      const p2 = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, 0.32, 0.12, 3, 0.05),
        mats.terracotta
      );
      p2.position.set(1.02, 0.49, -0.44);
      p2.rotation.set(-0.2, -0.38, -0.06);
      group.add(p2);

      const p3 = new THREE.Mesh(
        new RoundedBoxGeometry(0.34, 0.28, 0.11, 3, 0.045),
        mats.oatPillow
      );
      p3.position.set(0.32, 0.47, -0.44);
      p3.rotation.set(-0.24, -0.14, 0.05);
      group.add(p3);

      // Soft draped knit throw blanket on chaise end
      const blanket = new THREE.Mesh(
        new RoundedBoxGeometry(0.68, 0.04, 0.48, 3, 0.018),
        mats.oatPillow
      );
      blanket.position.set(-0.85, 0.38, 0.54);
      group.add(blanket);

      enableShadows(group, true, true);
      return { group };
    }

    case 'marble-coffee-table': {
      // 1.30 x 0.75 x 0.34m — Honed Roman Travertine Monolith
      const top = new THREE.Mesh(
        new RoundedBoxGeometry(1.3, 0.06, 0.75, 4, 0.02),
        mats.travertine
      );
      top.position.set(0, 0.31, 0);
      group.add(top);

      // Sculptural crossed architectural timber slab legs
      const legA = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.07), mats.wood);
      legA.position.set(0, 0.14, 0);
      group.add(legA);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.54), mats.wood);
      legB.position.set(0, 0.14, 0);
      group.add(legB);

      // Stacked architectural monographs + stoneware ceramic bowl
      const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.028, 0.22), mats.ceramicCream);
      book1.position.set(-0.3, 0.354, 0.04);
      book1.rotation.y = 0.08;
      group.add(book1);
      const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.18), mats.darkWood);
      book2.position.set(-0.29, 0.379, 0.03);
      book2.rotation.y = -0.06;
      group.add(book2);

      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.075, 0.065, 20),
        mats.terracotta
      );
      bowl.position.set(0.28, 0.372, -0.06);
      group.add(bowl);

      enableShadows(group, true, true);
      return { group };
    }

    case 'lounge-armchair': {
      // 0.85 x 0.85 x 0.72m — Danish Mid-Century Lounge Accent Chair
      const legGeo = new THREE.CylinderGeometry(0.02, 0.014, 0.52, 8);
      for (const [lx, lz] of [
        [-0.36, -0.34],
        [0.36, -0.34],
        [-0.36, 0.32],
        [0.36, 0.32],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(legGeo, mats.wood);
        leg.position.set(lx, 0.26, lz);
        group.add(leg);
      }

      // Sculpted side armrests
      for (const sx of [-0.36, 0.36]) {
        const arm = new THREE.Mesh(
          new RoundedBoxGeometry(0.06, 0.045, 0.72, 2, 0.015),
          mats.wood
        );
        arm.position.set(sx, 0.53, -0.01);
        group.add(arm);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.68), mats.wood);
        rail.position.set(sx, 0.26, -0.01);
        group.add(rail);
      }

      // Plush canted seat & backrest cushions
      const seat = new THREE.Mesh(
        new RoundedBoxGeometry(0.66, 0.16, 0.66, 4, 0.05),
        mats.fabric
      );
      seat.position.set(0, 0.34, 0.04);
      seat.rotation.x = -0.07;
      group.add(seat);

      const back = new THREE.Mesh(
        new RoundedBoxGeometry(0.64, 0.42, 0.16, 4, 0.055),
        mats.fabric
      );
      back.position.set(0, 0.56, -0.24);
      back.rotation.x = -0.24;
      group.add(back);

      enableShadows(group, true, true);
      return { group };
    }

    case 'fluted-credenza': {
      // 2.00 x 0.48 x 0.68m — Fluted Tambour Timber Credenza
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(2.0, 0.48, 0.45, 2, 0.015),
        mats.wood
      );
      body.position.set(0, 0.42, -0.01);
      group.add(body);

      // Honed travertine recessed top plate
      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.022, 0.42), mats.travertine);
      topPlate.position.set(0, 0.67, -0.01);
      group.add(topPlate);

      // 22 vertical fluted tambour wood ribs on front facade (+Z)
      const slatGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6);
      for (let i = 0; i < 22; i++) {
        const sx = -0.92 + (i / 21) * 1.84;
        const slat = new THREE.Mesh(slatGeo, mats.slatWood);
        slat.position.set(sx, 0.42, 0.22);
        group.add(slat);
      }

      // Tapered architectural legs
      const legGeo = new THREE.CylinderGeometry(0.02, 0.013, 0.18, 8);
      for (const [lx, lz] of [
        [-0.86, -0.17],
        [0.86, -0.17],
        [-0.86, 0.17],
        [0.86, 0.17],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(legGeo, mats.darkWood);
        leg.position.set(lx, 0.09, lz);
        group.add(leg);
      }

      // Sculptural ceramic vessel & brass tray styling on credenza top
      const vase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.085, 0.24, 16),
        mats.ceramicCream
      );
      vase.position.set(-0.56, 0.8, 0);
      group.add(vase);

      const brassOrb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), mats.brass);
      brassOrb.position.set(0.62, 0.745, 0.02);
      group.add(brassOrb);

      enableShadows(group, true, true);
      return { group };
    }

    case 'architectural-floor-lamp': {
      // 0.45 x 0.45 x 1.62m — Brushed Brass & Glowing 2700K Washi Floor Lamp
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.045, 24), mats.travertine);
      base.position.set(0, 0.0225, 0);
      group.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 14), mats.brass);
      collar.position.set(0, 0.065, 0);
      group.add(collar);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1.38, 12), mats.brass);
      stem.position.set(0, 0.76, 0);
      group.add(stem);

      // Gentle cantilevered arm
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.28, 10), mats.brass);
      arm.rotation.z = -Math.PI / 3;
      arm.position.set(0.1, 1.48, 0);
      group.add(arm);

      // Translucent warm Washi paper dome shade
      const floorLampShadeMat = new THREE.MeshStandardMaterial({
        color: 0xfbf4e6,
        emissive: new THREE.Color(0xffb454),
        emissiveIntensity: 0.25,
        roughness: 0.72,
        metalness: 0.02,
      });
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.22, 0.24, 24, 1, false),
        floorLampShadeMat
      );
      shade.position.set(0.16, 1.47, 0);
      group.add(shade);

      const brassFinial = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), mats.brass);
      brassFinial.position.set(0.16, 1.6, 0);
      group.add(brassFinial);

      // Real warm 2700K point light controlled live by Solar Hygge Night engine
      const floorLampLight = new THREE.PointLight(0xffb55e, 0.5, 10.5, 1.35);
      floorLampLight.position.set(0.16, 1.44, 0);
      group.add(floorLampLight);

      enableShadows(group, true, true);
      return { group, floorLampLight, floorLampShadeMat };
    }

    case 'bookshelf-wall': {
      // 2.40 x 0.38 x 2.25m — Open Architectural Timber Library Divider
      const w = 2.4;
      const d = 0.38;
      const h = 2.22;

      // 4 slim vertical timber uprights
      for (const ux of [-w / 2 + 0.02, -0.4, 0.4, w / 2 - 0.02]) {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.036, h, d), mats.wood);
        upright.position.set(ux, h / 2, 0);
        group.add(upright);
      }

      // 6 horizontal shelves
      const shelfYs = [0.06, 0.48, 0.9, 1.32, 1.74, 2.18];
      for (const sy of shelfYs) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, d), mats.wood);
        shelf.position.set(0, sy, 0);
        group.add(shelf);
      }

      // Curated Nordic art books & sculptural stoneware vessels on open shelves
      const rand = mulberry32(2026);
      const bookMats = [mats.ceramicCream, mats.oatPillow, mats.sagePillow, mats.terracotta, mats.darkWood];
      for (let s = 1; s < shelfYs.length - 1; s++) {
        const baseY = shelfYs[s]! + 0.016;
        for (const bayX of [-0.78, 0.0, 0.78]) {
          if (rand() > 0.32) {
            const count = 4 + Math.floor(rand() * 4);
            let cursor = bayX - 0.22;
            for (let b = 0; b < count; b++) {
              const bw = 0.028 + rand() * 0.02;
              const bh = 0.21 + rand() * 0.09;
              const book = new THREE.Mesh(
                new THREE.BoxGeometry(bw, bh, 0.22),
                bookMats[Math.floor(rand() * bookMats.length)]!
              );
              book.position.set(cursor + bw / 2, baseY + bh / 2, 0);
              group.add(book);
              cursor += bw + 0.008;
            }
          } else {
            const pot = new THREE.Mesh(
              new THREE.CylinderGeometry(0.055, 0.07, 0.19, 14),
              rand() > 0.5 ? mats.ceramicCream : mats.terracotta
            );
            pot.position.set(bayX, baseY + 0.095, 0);
            group.add(pot);
          }
        }
      }

      enableShadows(group, true, true);
      return { group };
    }

    case 'boucle-rug': {
      // 3.00 x 2.20 x 0.014m — Hand-Loomed Wool Bouclé Floor Rug
      const pad = new THREE.Mesh(
        new RoundedBoxGeometry(3.0, 0.014, 2.2, 2, 0.006),
        mats.rug
      );
      pad.position.set(0, 0.007, 0);
      pad.castShadow = false;
      pad.receiveShadow = true;
      group.add(pad);
      return { group };
    }

    case 'solid-oak-dining-table': {
      // 2.20 x 1.00 x 0.75m — Smoked Oak Dining Table + 4 Nordic Wishbone Chairs
      const top = new THREE.Mesh(
        new RoundedBoxGeometry(2.2, 0.048, 1.0, 3, 0.014),
        mats.wood
      );
      top.position.set(0, 0.73, 0);
      group.add(top);

      // Mortise-and-tenon architectural trestle A-legs
      for (const tx of [-0.78, 0.78]) {
        for (const tz of [-0.34, 0.34]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.71, 0.065), mats.wood);
          leg.position.set(tx, 0.355, tz);
          leg.rotation.x = tz < 0 ? 0.07 : -0.07;
          group.add(leg);
        }
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.68), mats.wood);
        cross.position.set(tx, 0.24, 0);
        group.add(cross);
      }
      const stretcher = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.045, 0.045), mats.wood);
      stretcher.position.set(0, 0.24, 0);
      group.add(stretcher);

      // 4 Nordic Wishbone chairs tucked gracefully along both sides
      for (const cx of [-0.52, 0.52]) {
        const northChair = buildNordicWishboneChair(mats);
        northChair.position.set(cx, 0, -0.62);
        group.add(northChair);

        const southChair = buildNordicWishboneChair(mats);
        southChair.position.set(cx, 0, 0.62);
        southChair.rotation.y = Math.PI;
        group.add(southChair);
      }

      // Minimalist stoneware centerpiece vessel
      const vessel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.09, 0.22, 16),
        mats.ceramicCream
      );
      vessel.position.set(0, 0.86, 0);
      group.add(vessel);

      enableShadows(group, true, true);
      return { group };
    }

    case 'king-platform-bed': {
      // 2.15 x 2.00 x 0.88m — Floating Kyoto Platform Bed
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 2.0), mats.wood);
      base.position.set(0, 0.14, 0);
      group.add(base);

      const recessedKick = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.07, 1.72), mats.darkWood);
      recessedKick.position.set(0, 0.035, 0);
      group.add(recessedKick);

      const headboard = new THREE.Mesh(
        new RoundedBoxGeometry(2.15, 0.72, 0.12, 3, 0.03),
        mats.fabric
      );
      headboard.position.set(0, 0.56, -0.94);
      group.add(headboard);

      const mattress = new THREE.Mesh(
        new RoundedBoxGeometry(1.92, 0.24, 1.84, 4, 0.05),
        mats.ceramicCream
      );
      mattress.position.set(0, 0.34, 0.05);
      group.add(mattress);

      const duvet = new THREE.Mesh(
        new RoundedBoxGeometry(1.98, 0.14, 1.28, 4, 0.05),
        mats.fabric
      );
      duvet.position.set(0, 0.42, 0.34);
      group.add(duvet);

      const endThrow = new THREE.Mesh(
        new RoundedBoxGeometry(2.0, 0.06, 0.42, 3, 0.025),
        mats.sagePillow
      );
      endThrow.position.set(0, 0.48, 0.72);
      group.add(endThrow);

      for (const px of [-0.48, 0.48]) {
        const pillow = new THREE.Mesh(
          new RoundedBoxGeometry(0.72, 0.16, 0.38, 3, 0.05),
          mats.oatPillow
        );
        pillow.position.set(px, 0.52, -0.68);
        pillow.rotation.x = 0.2;
        group.add(pillow);
      }

      enableShadows(group, true, true);
      return { group };
    }

    case 'workspace-desk': {
      // 1.60 x 0.75 x 0.74m — Solid Timber Architect Desk
      const top = new THREE.Mesh(
        new RoundedBoxGeometry(1.6, 0.042, 0.75, 2, 0.012),
        mats.wood
      );
      top.position.set(0, 0.72, 0);
      group.add(top);

      // Flush saddle-leather desk blotter
      const blotter = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.008, 0.42), mats.darkWood);
      blotter.position.set(-0.1, 0.745, 0.06);
      group.add(blotter);

      // Tapered joinery legs
      const legGeo = new THREE.CylinderGeometry(0.022, 0.015, 0.71, 8);
      for (const [lx, lz] of [
        [-0.72, -0.3],
        [0.72, -0.3],
        [-0.72, 0.3],
        [0.72, 0.3],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(legGeo, mats.wood);
        leg.position.set(lx, 0.355, lz);
        group.add(leg);
      }

      // Brushed brass task lamp
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.02, 16), mats.brass);
      lampBase.position.set(0.54, 0.75, -0.18);
      group.add(lampBase);
      const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), mats.brass);
      lampArm.position.set(0.54, 0.93, -0.18);
      lampArm.rotation.z = 0.22;
      group.add(lampArm);
      const lampHead = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.1, 16), mats.brass);
      lampHead.position.set(0.46, 1.07, -0.16);
      group.add(lampHead);

      // Tucked wishbone study chair
      const chair = buildNordicWishboneChair(mats);
      chair.position.set(-0.08, 0, 0.48);
      chair.rotation.y = Math.PI;
      group.add(chair);

      enableShadows(group, true, true);
      return { group };
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Sculpted Penthouse Architecture (Shell, Kitchen Island, Olive Tree, Pendant)
// ---------------------------------------------------------------------------

export interface PenthouseShellRefs {
  shellGroup: THREE.Group;
  walkthroughEnclosures: THREE.Group;
  skyMesh: THREE.Mesh;
  skyMaterial: THREE.MeshBasicMaterial;
  sunbeamGroup: THREE.Group;
  sunbeamMat: THREE.MeshBasicMaterial;
  underCabinetLight: THREE.PointLight;
  underCabinetLedMat: THREE.MeshStandardMaterial;
  coveLight: THREE.PointLight;
  coveLedMat: THREE.MeshStandardMaterial;
  diningStagingGroup: THREE.Group;
}

export function buildOliveTreePlanter(mats: PenthouseMaterials): THREE.Group {
  const g = new THREE.Group();

  // Fluted architectural terracotta-travertine planter pot
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.44, 24), mats.terracotta);
  pot.position.set(0, 0.22, 0);
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.02, 8, 24), mats.terracotta);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.435, 0);
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16), mats.darkWood);
  soil.position.set(0, 0.41, 0);
  g.add(soil);

  // Organic multi-branch olive trunk
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.92, 8), mats.darkWood);
  mainTrunk.position.set(0, 0.85, 0);
  mainTrunk.rotation.z = 0.06;
  g.add(mainTrunk);

  const branches: { pos: [number, number, number]; rot: [number, number, number]; len: number }[] = [
    { pos: [-0.14, 1.24, 0.08], rot: [0.35, 0, 0.48], len: 0.48 },
    { pos: [0.16, 1.32, -0.06], rot: [-0.25, 0, -0.44], len: 0.52 },
    { pos: [0.02, 1.44, 0.12], rot: [0.42, 0, -0.14], len: 0.44 },
  ];
  for (const br of branches) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.018, br.len, 7), mats.darkWood);
    mesh.position.set(...br.pos);
    mesh.rotation.set(...br.rot);
    g.add(mesh);
  }

  // Layered airy Scandinavian olive foliage canopy clusters
  const canopyOffsets: [number, number, number, number][] = [
    [0.0, 1.72, 0.0, 0.24],
    [-0.24, 1.54, 0.16, 0.21],
    [0.26, 1.6, -0.12, 0.22],
    [0.14, 1.82, 0.14, 0.19],
    [-0.18, 1.78, -0.16, 0.2],
    [0.04, 1.52, 0.26, 0.17],
    [0.24, 1.44, 0.14, 0.16],
    [-0.28, 1.38, -0.06, 0.16],
  ];
  for (const [cx, cy, cz, r] of canopyOffsets) {
    const cluster = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mats.oliveLeaf);
    cluster.position.set(cx, cy, cz);
    cluster.scale.set(1.12, 0.84, 1.05);
    g.add(cluster);
  }

  enableShadows(g, true, true);
  return g;
}

export interface KitchenIslandRefs {
  group: THREE.Group;
  pendantLight: THREE.PointLight;
  pendantBulbMat: THREE.MeshStandardMaterial;
}

export function buildKitchenIslandGroup(
  island: KitchenIslandState,
  mats: PenthouseMaterials
): KitchenIslandRefs {
  const group = new THREE.Group();
  const w = island.widthM;
  const d = island.depthM;
  const h = 0.9;

  // Recessed dark timber architectural toe-kick plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.1, d - 0.12), mats.darkWood);
  plinth.position.set(0, 0.05, 0);
  group.add(plinth);

  // Waterfall honed Roman Travertine monolith
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h - 0.1, d, 3, 0.015), mats.travertine);
  body.position.set(0, 0.1 + (h - 0.1) / 2, 0);
  group.add(body);

  // Inset warm matte-oak drawer recess along the chef (West) face
  const cabinetInset = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, d - 0.16), mats.wood);
  cabinetInset.position.set(-w / 2 + 0.01, 0.48, 0);
  group.add(cabinetInset);

  // Undermount dark stone Sink basin on North half (local z = -d/2 + 0.55 = -0.50)
  const sinkLocalZ = -d / 2 + 0.55;
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.58), mats.blackSteel);
  sinkBasin.position.set(-0.04, h + 0.002, sinkLocalZ);
  group.add(sinkBasin);

  // Sculpted Brushed Brass Gooseneck Faucet
  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.24, 12), mats.brass);
  faucetStem.position.set(0.24, h + 0.12, sinkLocalZ);
  group.add(faucetStem);

  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, h + 0.24, sinkLocalZ),
    new THREE.Vector3(0.22, h + 0.34, sinkLocalZ),
    new THREE.Vector3(0.08, h + 0.34, sinkLocalZ),
    new THREE.Vector3(0.04, h + 0.26, sinkLocalZ),
  ]);
  const faucetArc = new THREE.Mesh(
    new THREE.TubeGeometry(faucetCurve, 14, 0.011, 8, false),
    mats.brass
  );
  group.add(faucetArc);

  // End-grain oak butcher block + ceramic bowl on South prep half
  const board = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.03, 0.32, 2, 0.008), mats.wood);
  board.position.set(0, h + 0.018, 0.34);
  group.add(board);
  const fruitBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.07, 0.07, 18),
    mats.ceramicCream
  );
  fruitBowl.position.set(0.02, h + 0.04, 0.74);
  group.add(fruitBowl);

  // 3 sculpted Nordic oak & linen bar stools tucked neatly along East (+X) side
  for (const sz of [-0.62, 0.0, 0.62]) {
    const stool = new THREE.Group();
    const legGeo = new THREE.CylinderGeometry(0.013, 0.01, 0.64, 8);
    for (const [lx, lz] of [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.14],
      [0.14, 0.14],
    ] as [number, number][]) {
      const leg = new THREE.Mesh(legGeo, mats.wood);
      leg.position.set(lx, 0.32, lz);
      stool.add(leg);
    }
    const footrest = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 16), mats.brass);
    footrest.rotation.x = Math.PI / 2;
    footrest.position.set(0, 0.22, 0);
    stool.add(footrest);
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.16, 0.06, 20),
      mats.fabric
    );
    cushion.position.set(0, 0.66, 0);
    stool.add(cushion);
    stool.position.set(w / 2 + 0.24, 0, sz);
    group.add(stool);
  }

  // Suspended Brushed Brass Nordic Dome Pendant Lamp floating cleanly over the island!
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.05, 8), mats.blackSteel);
  cord.position.set(0, 2.62, 0.05);
  group.add(cord);

  const domeGeo = new THREE.SphereGeometry(0.24, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const dome = new THREE.Mesh(domeGeo, mats.brass);
  dome.position.set(0, 2.02, 0.05);
  group.add(dome);

  const pendantBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.3,
    roughness: 0.35,
  });
  const diffuser = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), pendantBulbMat);
  diffuser.position.set(0, 2.04, 0.05);
  group.add(diffuser);

  // Real warm 2700K Pendant PointLight
  const pendantLight = new THREE.PointLight(0xffba66, 0.8, 11.2, 1.35);
  pendantLight.position.set(0, 1.88, 0.05);
  group.add(pendantLight);

  enableShadows(group, true, true);
  // Prevent cord & diffuser from casting jarring dark overhead blotches
  cord.castShadow = false;
  diffuser.castShadow = false;

  return { group, pendantLight, pendantBulbMat };
}

export function buildPenthouseShell(
  envelope: PenthouseEnvelope,
  mats: PenthouseMaterials
): PenthouseShellRefs {
  const shellGroup = new THREE.Group();
  const W = envelope.widthM;
  const D = envelope.depthM;
  const H = envelope.ceilingHeightM;
  const halfW = W / 2;
  const halfD = D / 2;

  // 1. Herringbone Oak Parquet Floor Slab
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), mats.floor);
  floorMesh.position.set(0, -0.07, 0);
  floorMesh.receiveShadow = true;
  floorMesh.castShadow = false;
  shellGroup.add(floorMesh);

  // Clean architectural matte concrete sub-plinth skirt underneath floor slab
  const subPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(W + 0.28, 0.18, D + 0.28),
    mats.acousticFelt
  );
  subPlinth.position.set(0, -0.17, 0);
  shellGroup.add(subPlinth);

  // 2. NORTH ARCHITECTURAL SPINE WALL (z = -halfD)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, H, 0.18), mats.limewash);
  northWall.position.set(0, H / 2, -halfD - 0.09);
  northWall.receiveShadow = true;
  northWall.castShadow = true;
  shellGroup.add(northWall);

  // Recessed shadow-gap baseboard trim along North wall
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(W, 0.09, 0.025), mats.darkWood);
  baseboard.position.set(0, 0.045, -halfD + 0.012);
  shellGroup.add(baseboard);

  // 2A. Nordic Oak Acoustic Slatted Feature Wall (Living Left/Center: x = 0.75m .. 4.35m in 2D)
  const slatStartW = room2DToWorld3D(0.75, 0, envelope).x;
  const slatEndW = room2DToWorld3D(4.35, 0, envelope).x;
  const slatSpan = slatEndW - slatStartW;
  const slatCenterX = (slatStartW + slatEndW) / 2;

  const acousticBack = new THREE.Mesh(
    new THREE.BoxGeometry(slatSpan, H - 0.18, 0.024),
    mats.acousticFelt
  );
  acousticBack.position.set(slatCenterX, H / 2, -halfD + 0.012);
  acousticBack.receiveShadow = true;
  shellGroup.add(acousticBack);

  const slatCount = 34;
  const slatGeo = new THREE.BoxGeometry(0.042, H - 0.18, 0.036);
  for (let i = 0; i < slatCount; i++) {
    const sx = slatStartW + 0.05 + (i / (slatCount - 1)) * (slatSpan - 0.1);
    const rib = new THREE.Mesh(slatGeo, mats.slatWood);
    rib.position.set(sx, H / 2, -halfD + 0.038);
    rib.castShadow = true;
    rib.receiveShadow = true;
    shellGroup.add(rib);
  }

  // Linear warm architectural grazing cove light atop the Oak Slat Wall
  const coveLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: new THREE.Color(0xffb55a),
    emissiveIntensity: 0.2,
    roughness: 0.4,
  });
  const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(slatSpan, 0.024, 0.03), coveLedMat);
  coveStrip.position.set(slatCenterX, H - 0.09, -halfD + 0.06);
  shellGroup.add(coveStrip);

  const coveLight = new THREE.PointLight(0xffb45c, 0.35, 8.8, 1.38);
  coveLight.position.set(slatCenterX, H - 0.42, -halfD + 0.95);
  shellGroup.add(coveLight);

  // Minimalist framed Nordic architectural plaster artwork beside the acoustic slats
  const artX = room2DToWorld3D(4.92, 0, envelope).x;
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.12, 0.04), mats.wood);
  artFrame.position.set(artX, 1.65, -halfD + 0.025);
  artFrame.castShadow = true;
  shellGroup.add(artFrame);
  const artCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.04, 0.046), mats.ceramicCream);
  artCanvas.position.set(artX, 1.65, -halfD + 0.028);
  shellGroup.add(artCanvas);
  const artArch = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24), mats.oatPillow);
  artArch.rotation.x = Math.PI / 2;
  artArch.position.set(artX, 1.68, -halfD + 0.056);
  shellGroup.add(artArch);

  // 2B. Minimalist Scandinavian Kitchen Back Millwork Wall (North-East: x = W-3.7 .. W-0.15)
  const kitStart = room2DToWorld3D(W - 3.65, 0, envelope).x;
  const kitEnd = room2DToWorld3D(W - 0.14, 0, envelope).x;
  const kitSpan = kitEnd - kitStart;

  // Integrated Matte-Oak Tall Fridge & Pantry Tower (left of kitchen run, centered at fridgePos.x = W - 3.15)
  const fridgeX = room2DToWorld3D(W - 3.15, 0, envelope).x;
  const fridgeTower = new THREE.Mesh(new RoundedBoxGeometry(0.92, 2.55, 0.64, 2, 0.012), mats.wood);
  fridgeTower.position.set(fridgeX, 1.275, -halfD + 0.32);
  fridgeTower.castShadow = true;
  fridgeTower.receiveShadow = true;
  shellGroup.add(fridgeTower);

  // Subtle vertical brushed-brass fridge door reveal handle
  const fridgeReveal = new THREE.Mesh(new THREE.BoxGeometry(0.018, 2.4, 0.02), mats.brass);
  fridgeReveal.position.set(fridgeX + 0.02, 1.28, -halfD + 0.642);
  shellGroup.add(fridgeReveal);

  // Lower Kitchen Base Cabinetry (right of fridge tower to East edge)
  const counterStart = fridgeX + 0.48;
  const counterSpan = Math.max(1.8, kitEnd - counterStart);
  const counterCenterX = counterStart + counterSpan / 2;

  const baseCabs = new THREE.Mesh(new THREE.BoxGeometry(counterSpan, 0.86, 0.62), mats.wood);
  baseCabs.position.set(counterCenterX, 0.43, -halfD + 0.31);
  baseCabs.castShadow = true;
  baseCabs.receiveShadow = true;
  shellGroup.add(baseCabs);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(counterSpan + 0.02, 0.045, 0.65),
    mats.travertine
  );
  counterTop.position.set(counterCenterX, 0.882, -halfD + 0.325);
  counterTop.receiveShadow = true;
  shellGroup.add(counterTop);

  // Honed Travertine continuous Backsplash
  const backsplash = new THREE.Mesh(
    new THREE.BoxGeometry(counterSpan, 0.68, 0.03),
    mats.travertine
  );
  backsplash.position.set(counterCenterX, 1.24, -halfD + 0.018);
  backsplash.receiveShadow = true;
  shellGroup.add(backsplash);

  // Upper floating matte-oak wall cabinetry
  const upperCabs = new THREE.Mesh(new THREE.BoxGeometry(counterSpan, 0.96, 0.38), mats.wood);
  upperCabs.position.set(counterCenterX, 2.06, -halfD + 0.19);
  upperCabs.castShadow = true;
  upperCabs.receiveShadow = true;
  shellGroup.add(upperCabs);

  // Built-in 4-Zone Induction Cooktop centered at cooktopPos (W - 0.95)
  const cooktopX = room2DToWorld3D(W - 0.95, 0, envelope).x;
  const cooktopGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.014, 0.5),
    mats.blackSteel
  );
  cooktopGlass.position.set(cooktopX, 0.912, -halfD + 0.34);
  shellGroup.add(cooktopGlass);
  // Subtle induction burner rings
  for (const [bx, bz] of [
    [-0.18, -0.1],
    [0.18, -0.1],
    [-0.18, 0.1],
    [0.18, 0.1],
  ] as [number, number][]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.072, 20), mats.brass);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cooktopX + bx, 0.922, -halfD + 0.34 + bz);
    shellGroup.add(ring);
  }

  // Warm 2700K Under-Cabinet LED Strip glowing down onto limestone backsplash & cooktop!
  const underCabinetLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d1,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.3,
    roughness: 0.3,
  });
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(counterSpan - 0.14, 0.018, 0.032),
    underCabinetLedMat
  );
  ledStrip.position.set(counterCenterX, 1.575, -halfD + 0.32);
  shellGroup.add(ledStrip);

  const underCabinetLight = new THREE.PointLight(0xffb357, 0.4, 5.2, 1.75);
  underCabinetLight.position.set(counterCenterX, 1.48, -halfD + 0.46);
  shellGroup.add(underCabinetLight);

  // Minimalist ceramic canisters along kitchen counter
  const pitcher = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.065, 0.2, 14),
    mats.ceramicCream
  );
  pitcher.position.set(counterStart + 0.34, 1.0, -halfD + 0.24);
  pitcher.castShadow = true;
  shellGroup.add(pitcher);

  // Ensure kitSpan is cleanly framed by a subtle architectural top valance
  const kitchenValance = new THREE.Mesh(
    new THREE.BoxGeometry(kitSpan, H - 2.55, 0.64),
    mats.limewash
  );
  kitchenValance.position.set((kitStart + kitEnd) / 2, 2.55 + (H - 2.55) / 2, -halfD + 0.32);
  shellGroup.add(kitchenValance);

  // 3. PANORAMIC WEST FLOOR-TO-CEILING BLACK-STEEL GLASS FACADE (x = -halfW)
  // Casts razor-crisp architectural window-mullion sunbeams & shadows across herringbone oak!
  const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, D + 0.16), mats.blackSteel);
  headerBeam.position.set(-halfW - 0.05, H - 0.11, 0);
  headerBeam.castShadow = true;
  shellGroup.add(headerBeam);

  const sillBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, D + 0.16), mats.blackSteel);
  sillBeam.position.set(-halfW - 0.05, 0.06, 0);
  sillBeam.castShadow = true;
  shellGroup.add(sillBeam);

  const transomBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, D), mats.blackSteel);
  transomBar.position.set(-halfW - 0.04, 2.38, 0);
  transomBar.castShadow = true;
  shellGroup.add(transomBar);

  // 5 dramatic architectural glass bays separated by 6 slim vertical black-steel mullions
  const bays = 5;
  for (let i = 0; i <= bays; i++) {
    const mz = -halfD + (i / bays) * D;
    const isCorner = i === 0 || i === bays;
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(isCorner ? 0.14 : 0.1, H, isCorner ? 0.12 : 0.068),
      mats.blackSteel
    );
    mullion.position.set(-halfW - 0.04, H / 2, mz);
    mullion.castShadow = true;
    mullion.receiveShadow = true;
    shellGroup.add(mullion);
  }

  // Translucent low-iron architectural glass sheet (castShadow = false so sunlight pours right through!)
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.16, H - 0.26), mats.glass);
  glassPane.rotation.y = Math.PI / 2;
  glassPane.position.set(-halfW - 0.04, H / 2, 0);
  glassPane.castShadow = false;
  shellGroup.add(glassPane);

  // Sheer Belgian Linen floor-to-ceiling curtains neatly gathered at North & South edges of glass wall
  for (const cz of [-halfD + 0.34, halfD - 0.34]) {
    for (let fold = 0; fold < 4; fold++) {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.065, H - 0.16, 10),
        mats.curtain
      );
      drape.position.set(-halfW + 0.12, H / 2, cz + (fold - 1.5) * 0.09);
      drape.castShadow = true;
      shellGroup.add(drape);
    }
  }

  // Cantilevered Exterior Penthouse Timber Balcony Deck + Glass Balustrade outside West Facade
  const balconyDepth = 1.65;
  const balconyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(balconyDepth, 0.12, D + 0.3),
    mats.balconyWood
  );
  balconyDeck.position.set(-halfW - balconyDepth / 2 - 0.08, -0.08, 0);
  balconyDeck.receiveShadow = true;
  shellGroup.add(balconyDeck);

  const railPostGeo = new THREE.BoxGeometry(0.035, 1.05, 0.035);
  for (let i = 0; i <= 4; i++) {
    const rz = -halfD + (i / 4) * D;
    const post = new THREE.Mesh(railPostGeo, mats.blackSteel);
    post.position.set(-halfW - balconyDepth, 0.52, rz);
    shellGroup.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, D + 0.12), mats.blackSteel);
  topRail.position.set(-halfW - balconyDepth, 1.05, 0);
  shellGroup.add(topRail);

  const railGlass = new THREE.Mesh(new THREE.PlaneGeometry(D, 0.96), mats.glass);
  railGlass.rotation.y = Math.PI / 2;
  railGlass.position.set(-halfW - balconyDepth, 0.52, 0);
  shellGroup.add(railGlass);

  // Sculpted Olive Tree Planter bathed in direct sunlight beside the panoramic glass facade
  const oliveTree = buildOliveTreePlanter(mats);
  const oliveWorld = room2DToWorld3D(0.45, Math.min(D - 0.58, 5.95), envelope);
  oliveTree.position.set(oliveWorld.x, 0, oliveWorld.z);
  shellGroup.add(oliveTree);

  // 4. Exterior Panoramic Sky & Copenhagen/Saigon Skyline Backdrop outside the West Facade
  const initialSkyTex = createExteriorSkyTexture('#3b4c73', '#f39b57', false, true);
  const skyMaterial = new THREE.MeshBasicMaterial({
    map: initialSkyTex,
    side: THREE.DoubleSide,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 10.5), skyMaterial);
  skyMesh.rotation.y = Math.PI / 2;
  skyMesh.position.set(-halfW - 4.4, 2.8, 0.2);
  shellGroup.add(skyMesh);

  // 5. Subtle Cutaway Architectural Plinth Curbs on South & East (Isometric Dollhouse frame)
  const southCurb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.14, 0.14), mats.limewash);
  southCurb.position.set(0, 0.07, halfD + 0.07);
  southCurb.receiveShadow = true;
  shellGroup.add(southCurb);

  const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, D + 0.16), mats.limewash);
  eastCurb.position.set(halfW + 0.07, 0.07, 0);
  eastCurb.receiveShadow = true;
  shellGroup.add(eastCurb);

  // 6. Full-Height Walkthrough-Only Ceiling & South/East Enclosures (toggled ON in First-Person POV!)
  const walkthroughEnclosures = new THREE.Group();
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.12, D + 0.2), mats.limewash);
  ceiling.position.set(0, H + 0.06, 0);
  ceiling.receiveShadow = true;
  walkthroughEnclosures.add(ceiling);

  const southFullWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, H, 0.14), mats.limewash);
  southFullWall.position.set(0, H / 2, halfD + 0.07);
  walkthroughEnclosures.add(southFullWall);

  const eastFullWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, H, D + 0.18), mats.limewash);
  eastFullWall.position.set(halfW + 0.07, H / 2, 0);
  walkthroughEnclosures.add(eastFullWall);

  // Subtle architectural recessed brass ceiling downlight trim rings in POV
  for (const dx of [-2.4, 0.0, 2.6]) {
    for (const dz of [-1.4, 1.4]) {
      const trim = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.068, 16), mats.brass);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(dx, H - 0.005, dz);
      walkthroughEnclosures.add(trim);
    }
  }
  walkthroughEnclosures.visible = false;
  shellGroup.add(walkthroughEnclosures);

  // 7. Volumetric Golden Hour / Dawn Translucent Sunbeam Shafts streaming through the glass bays
  const sunbeamGroup = new THREE.Group();
  const sunbeamTex = createSunbeamGradientTexture();
  const sunbeamMat = new THREE.MeshBasicMaterial({
    map: sunbeamTex,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < 4; i++) {
    const bz = -halfD + 1.0 + i * ((D - 2.0) / 3);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.6), sunbeamMat);
    beam.position.set(-halfW + 1.95, 1.42, bz);
    beam.rotation.z = -1.06;
    beam.rotation.y = 0.22;
    sunbeamGroup.add(beam);
  }
  shellGroup.add(sunbeamGroup);

  // 8. Architectural Dining Pavilion Staging (South-East alcove, auto-hides if user places dining table)
  const diningStagingGroup = new THREE.Group();
  const diningTableBuilt = buildFurniture3D('solid-oak-dining-table', mats);
  const diningCenter = room2DToWorld3D(Math.max(5.85, W - 2.45), Math.max(5.5, D - 1.12), envelope);
  diningTableBuilt.group.position.set(diningCenter.x, 0, diningCenter.z);
  diningTableBuilt.group.scale.set(0.86, 1.0, 0.86);
  diningStagingGroup.add(diningTableBuilt.group);
  shellGroup.add(diningStagingGroup);

  return {
    shellGroup,
    walkthroughEnclosures,
    skyMesh,
    skyMaterial,
    sunbeamGroup,
    sunbeamMat,
    underCabinetLight,
    underCabinetLedMat,
    coveLight,
    coveLedMat,
    diningStagingGroup,
  };
}
