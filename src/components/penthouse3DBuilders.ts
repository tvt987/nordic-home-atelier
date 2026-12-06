import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FurnitureId } from '../engines/catalog';
import type { ArchitecturalSurfaceId, NordicPackage3DTheme } from '../engines/designPackages';
import type {
  KitchenIslandState,
  PenthouseEnvelope,
  PenthouseMaterialPalette,
} from '../engines/penthouse3DEngine';
import { room2DToWorld3D } from '../engines/penthouse3DEngine';
import {
  createArchitecturalConcretePbr,
  createArchitecturalWoodPbr,
  createAtmosphericSkyMaterial,
  createBrushedMetalPbr,
  createItalianTravertinePbr,
  createSectionCutawayMaterial,
  createWaterFresnelMaterial,
  type ArchitecturalWoodPreset,
  type PbrTextureStack,
} from '../graphics';
import {
  createFireplaceEmberMaterial,
  createNordicSunShaftMaterial,
} from '../graphics/nordicInteriorShaders';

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

function tagSurface(obj: THREE.Object3D, surfaceKind: ArchitecturalSurfaceId): void {
  obj.userData = { ...obj.userData, surfaceKind };
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

/**
 * Merges static sibling/descendant meshes sharing identical material, surfaceKind,
 * and shadow flags into single draw calls while preserving InstancedMeshes,
 * ShaderMaterials (unless explicitly opted in), and preserveSeparate meshes.
 */
function mergeStaticMeshesByMaterial(
  root: THREE.Group,
  options?: { allowShaderMaterial?: boolean }
): void {
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const relMatrix = new THREE.Matrix4();

  interface Bucket {
    material: THREE.Material;
    surfaceKind: ArchitecturalSurfaceId | undefined;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();
  const allowShader = options?.allowShaderMaterial ?? false;

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (child instanceof THREE.InstancedMesh) return;
    if (Array.isArray(child.material)) return;
    if (!allowShader && child.material instanceof THREE.ShaderMaterial) return;
    if (child.userData?.preserveSeparate) return;

    const surfaceKind = child.userData?.surfaceKind as ArchitecturalSurfaceId | undefined;
    const key = [
      child.material.uuid,
      surfaceKind ?? '',
      child.castShadow ? '1' : '0',
      child.receiveShadow ? '1' : '0',
      String(child.renderOrder),
    ].join('|');

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: child.material,
        surfaceKind,
        castShadow: child.castShadow,
        receiveShadow: child.receiveShadow,
        renderOrder: child.renderOrder,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(child);
  });

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const bakedGeos: THREE.BufferGeometry[] = [];
    for (const mesh of bucket.meshes) {
      let geo = mesh.geometry.clone();
      if (geo.index) {
        const nonIdx = geo.toNonIndexed();
        geo.dispose();
        geo = nonIdx;
      }
      relMatrix.multiplyMatrices(rootInv, mesh.matrixWorld);
      geo.applyMatrix4(relMatrix);

      if (!geo.attributes.normal) {
        geo.computeVertexNormals();
      }
      const posAttr = geo.attributes.position;
      if (posAttr && !geo.attributes.uv) {
        geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
      }
      // Normalize attribute keys so mergeGeometries never rejects differing primitives
      for (const attrName of Object.keys(geo.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          geo.deleteAttribute(attrName);
        }
      }
      bakedGeos.push(geo);
    }

    const merged = mergeGeometries(bakedGeos, false);
    for (const g of bakedGeos) g.dispose();
    if (!merged) continue;

    for (const mesh of bucket.meshes) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
    }

    const combined = new THREE.Mesh(merged, bucket.material);
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    combined.renderOrder = bucket.renderOrder;
    if (bucket.surfaceKind) {
      tagSurface(combined, bucket.surfaceKind);
    }
    root.add(combined);
  }
}

// ---------------------------------------------------------------------------
// 1. Procedural Architectural Canvas + Foundry PBR Texture Stacks
// ---------------------------------------------------------------------------

export interface ProceduralTextureSet {
  herringboneDiffuse: THREE.CanvasTexture;
  herringboneBump: THREE.CanvasTexture;
  limewashDiffuse: THREE.CanvasTexture;
  limewashBump: THREE.CanvasTexture;
  boucleDiffuse: THREE.CanvasTexture;
  boucleBump: THREE.CanvasTexture;
  rugDiffuse: THREE.CanvasTexture;
  artworkDiffuse: THREE.CanvasTexture;
  bounceGlowTex: THREE.CanvasTexture;
  woodPbr: PbrTextureStack;
  travertinePbr: PbrTextureStack;
  brassPbr: PbrTextureStack;
  blackSteelPbr: PbrTextureStack;
  concretePbr: PbrTextureStack;
  dispose: () => void;
}

function createWarmBounceGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 250, 238, 1.0)');
  grad.addColorStop(0.38, 'rgba(255, 214, 156, 0.52)');
  grad.addColorStop(0.75, 'rgba(255, 184, 108, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 184, 108, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWarmBouncePoolMaterial(
  tex: THREE.CanvasTexture,
  hex = 0xffb860,
  opacity = 0.22
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: tex,
    color: new THREE.Color(hex),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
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
  bCtx.fillStyle = '#323232';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(4042);
  const plankW = 32;
  const plankL = 128;

  for (let row = -2; row < 20; row++) {
    for (let col = -2; col < 10; col++) {
      const originX = col * plankL + (row % 2) * (plankL / 2);
      const originY = row * plankW;
      const isHorizontal = (row + col) % 2 === 0;
      const w = isHorizontal ? plankL : plankW;
      const h = isHorizontal ? plankW : plankL;

      const tone = 0.945 + rand() * 0.1;
      const baseColor = rand() > 0.5 ? palette.floorBaseHex : palette.floorAltHex;
      ctx.fillStyle = adjustHexLuminance(baseColor, tone);
      ctx.fillRect(originX + 0.75, originY + 0.75, w - 1.5, h - 1.5);

      ctx.strokeStyle = palette.floorGrainHex;
      ctx.globalAlpha = 0.16 + rand() * 0.11;
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        ctx.beginPath();
        if (isHorizontal) {
          const gy = originY + 3 + (g / 6) * (h - 6) + (rand() - 0.5) * 2;
          ctx.moveTo(originX + 2, gy);
          ctx.bezierCurveTo(
            originX + w * 0.35,
            gy + (rand() - 0.5) * 3,
            originX + w * 0.7,
            gy + (rand() - 0.5) * 3,
            originX + w - 2,
            gy
          );
        } else {
          const gx = originX + 3 + (g / 6) * (w - 6) + (rand() - 0.5) * 2;
          ctx.moveTo(gx, originY + 2);
          ctx.bezierCurveTo(
            gx + (rand() - 0.5) * 3,
            originY + h * 0.35,
            gx + (rand() - 0.5) * 3,
            originY + h * 0.7,
            gx,
            originY + h - 2
          );
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = 'rgba(255,250,240,0.09)';
      ctx.fillRect(originX + 1.5, originY + 1.5, w - 3, 2);

      const bVal = Math.round(176 + rand() * 52);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(originX + 1.5, originY + 1.5, w - 3, h - 3);
    }
  }

  const diffuse = new THREE.CanvasTexture(diffCanvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.RepeatWrapping;
  diffuse.repeat.set(4.4, 3.3);
  diffuse.rotation = Math.PI / 4;
  diffuse.colorSpace = THREE.SRGBColorSpace;
  diffuse.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4.4, 3.3);
  bump.rotation = Math.PI / 4;
  bump.anisotropy = 4;

  return { diffuse, bump };
}

export function createLimewashPlasterTextures(baseHex = '#f2ede4'): {
  diffuse: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rand = mulberry32(7731);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 110; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 34 + rand() * 100;
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    const warm = rand() > 0.48;
    grad.addColorStop(0, warm ? 'rgba(205, 192, 174, 0.16)' : 'rgba(255, 253, 248, 0.18)');
    grad.addColorStop(1, 'rgba(242, 237, 228, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bTone = warm ? 105 : 155;
    const bGrad = bCtx.createRadialGradient(x, y, 4, x, y, r);
    bGrad.addColorStop(0, `rgba(${bTone},${bTone},${bTone},0.35)`);
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const diffuse = new THREE.CanvasTexture(canvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.RepeatWrapping;
  diffuse.repeat.set(2.6, 1.5);
  diffuse.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2.6, 1.5);

  return { diffuse, bump };
}

export function createBoucleTextures(
  fabricHex: string,
  weaveHex: string
): { diffuse: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  const rand = mulberry32(3198);

  ctx.fillStyle = fabricHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 3) {
      if (rand() > 0.36) {
        const hi = rand() > 0.48;
        ctx.fillStyle = hi ? weaveHex : 'rgba(255,253,248,0.48)';
        ctx.globalAlpha = 0.22 + rand() * 0.28;
        ctx.fillRect(x, y, 2.2, 2.2);

        const bv = hi ? 185 : 95;
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  ctx.globalAlpha = 1;

  const diffuse = new THREE.CanvasTexture(canvas);
  diffuse.wrapS = THREE.RepeatWrapping;
  diffuse.wrapT = THREE.RepeatWrapping;
  diffuse.repeat.set(5, 5);
  diffuse.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(5, 5);

  return { diffuse, bump };
}

export function createWoolRugTexture(fabricHex: string, weaveHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(6012);

  ctx.fillStyle = fabricHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? weaveHex : 'rgba(255,252,246,0.36)';
    ctx.globalAlpha = 0.16 + rand() * 0.14;
    ctx.fillRect(0, y, 512, 2.2);
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = weaveHex;
  ctx.globalAlpha = 0.54;
  ctx.lineWidth = 7;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 440, 440);
  // Subtle Scandinavian minimalist cross-line motif
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 175);
  ctx.lineTo(476, 175);
  ctx.moveTo(36, 337);
  ctx.lineTo(476, 337);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createNordicGalleryArtworkTexture(accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3eee4';
  ctx.fillRect(0, 0, 256, 340);

  // Textured warm linen canvas base stroke
  ctx.fillStyle = '#e5dccb';
  ctx.beginPath();
  ctx.ellipse(128, 198, 76, 98, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // Organic Copenhagen architectural arch in muted charcoal-walnut
  ctx.fillStyle = '#2d2824';
  ctx.beginPath();
  ctx.arc(118, 145, 58, Math.PI, 0);
  ctx.lineTo(176, 258);
  ctx.lineTo(60, 258);
  ctx.closePath();
  ctx.fill();

  // Warm accent mineral circle
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(166, 112, 34, 0, Math.PI * 2);
  ctx.fill();

  // Delicate architectural hairline grid ink
  ctx.strokeStyle = 'rgba(40,34,29,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 208, 292);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared Material Palette Container (Powered by Wave 11 Procedural PBR Foundry)
// ---------------------------------------------------------------------------

export interface PenthouseMaterials {
  floor: THREE.MeshStandardMaterial;
  limewash: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  slatWood: THREE.MeshStandardMaterial;
  beamWood: THREE.MeshStandardMaterial;
  fabric: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  hearthStone: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  blackSteel: THREE.MeshStandardMaterial;
  concretePlinth: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  acousticFelt: THREE.MeshStandardMaterial;
  ceramicCream: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  sagePillow: THREE.MeshStandardMaterial;
  oatPillow: THREE.MeshStandardMaterial;
  oliveLeaf: THREE.MeshStandardMaterial;
  fiddleLeaf: THREE.MeshStandardMaterial;
  pineNeedles: THREE.MeshStandardMaterial;
  coastalGranite: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
  balconyWood: THREE.MeshStandardMaterial;
  artwork: THREE.MeshStandardMaterial;
  birchBark: THREE.MeshStandardMaterial;
  textures: ProceduralTextureSet;
  dispose: () => void;
}

function mapPaletteToWoodPbrPreset(id: PenthouseMaterialPalette['id']): ArchitecturalWoodPreset {
  if (id === 'smoked-walnut') return 'walnut-slat';
  if (id === 'japanese-ash') return 'hinoki-cypress';
  return 'smoked-oak';
}

export function createPenthouseMaterials(
  palette: PenthouseMaterialPalette,
  fabricHex: string,
  weaveHex: string,
  pkgTheme?: NordicPackage3DTheme
): PenthouseMaterials {
  const { diffuse: herringboneDiffuse, bump: herringboneBump } = createHerringboneTextures(palette);
  const { diffuse: limewashDiffuse, bump: limewashBump } = createLimewashPlasterTextures(
    pkgTheme?.wallLimewashHex ?? '#f2ede4'
  );
  const { diffuse: boucleDiffuse, bump: boucleBump } = createBoucleTextures(fabricHex, weaveHex);
  const rugDiffuse = createWoolRugTexture(
    pkgTheme?.rugBaseHex ?? '#ede7dc',
    pkgTheme?.rugBorderHex ?? '#cfc5b4'
  );
  const artworkDiffuse = createNordicGalleryArtworkTexture(
    pkgTheme?.accentPillowHex ?? '#6f8470'
  );
  const bounceGlowTex = createWarmBounceGlowTexture();

  // Wave 11 Procedural PBR Foundry stacks (256px for crisp fast init on SwiftShader & GPU!)
  const woodPbr = createArchitecturalWoodPbr({
    size: 256,
    preset: mapPaletteToWoodPbrPreset(palette.id),
    planks: 6,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 2.2,
  });

  const travertinePbr = createItalianTravertinePbr({
    size: 256,
    seed: 108,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 0.62,
  });

  const brassPbr = createBrushedMetalPbr({
    size: 256,
    preset: 'champagne-gold',
    flutedRibs: 0,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.5,
  });

  const blackSteelPbr = createBrushedMetalPbr({
    size: 256,
    preset: 'anodized-obsidian',
    flutedRibs: 0,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.6,
  });

  const concretePbr = createArchitecturalConcretePbr({
    size: 256,
    seed: 214,
    repeatX: 3,
    repeatY: 1,
    normalStrength: 2.0,
  });

  const textures: ProceduralTextureSet = {
    herringboneDiffuse,
    herringboneBump,
    limewashDiffuse,
    limewashBump,
    boucleDiffuse,
    boucleBump,
    rugDiffuse,
    artworkDiffuse,
    bounceGlowTex,
    woodPbr,
    travertinePbr,
    brassPbr,
    blackSteelPbr,
    concretePbr,
    dispose: () => {
      herringboneDiffuse.dispose();
      herringboneBump.dispose();
      limewashDiffuse.dispose();
      limewashBump.dispose();
      boucleDiffuse.dispose();
      boucleBump.dispose();
      rugDiffuse.dispose();
      artworkDiffuse.dispose();
      bounceGlowTex.dispose();
      woodPbr.dispose();
      travertinePbr.dispose();
      brassPbr.dispose();
      blackSteelPbr.dispose();
      concretePbr.dispose();
    },
  };

  // Herringbone floor uses our crisp diagonal parquet diffuse + Foundry wood normal/roughness stack
  const floor = new THREE.MeshStandardMaterial({
    map: herringboneDiffuse,
    bumpMap: herringboneBump,
    bumpScale: 0.015,
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: woodPbr.roughnessMap,
    roughness: 0.62,
    metalness: 0.04,
  });

  const limewash = new THREE.MeshStandardMaterial({
    map: limewashDiffuse,
    bumpMap: limewashBump,
    bumpScale: 0.01,
    roughness: 0.88,
    metalness: 0.0,
  });

  const wood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.millworkHex),
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: woodPbr.roughnessMap,
    roughness: 0.56,
    metalness: 0.05,
  });

  const darkWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.floorGrooveHex).multiplyScalar(0.68),
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.62,
    metalness: 0.06,
  });

  const slatWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.slatHex),
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: woodPbr.roughnessMap,
    roughness: 0.54,
    metalness: 0.04,
  });

  const beamWood = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.beamTintHex ?? palette.accentWoodHex),
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.64,
    metalness: 0.03,
  });

  const fabric = new THREE.MeshStandardMaterial({
    map: boucleDiffuse,
    bumpMap: boucleBump,
    bumpScale: 0.016,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rug = new THREE.MeshStandardMaterial({
    map: rugDiffuse,
    bumpMap: boucleBump,
    bumpScale: 0.018,
    roughness: 0.96,
    metalness: 0.0,
  });

  const travertine = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.travertineTintHex ?? '#f1eae0'),
    map: travertinePbr.map,
    normalMap: travertinePbr.normalMap,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughnessMap: travertinePbr.roughnessMap,
    roughness: 0.44,
    metalness: 0.03,
  });

  const hearthStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.hearthStoneHex ?? '#dfd5c6'),
    map: travertinePbr.map,
    normalMap: travertinePbr.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: travertinePbr.roughnessMap,
    roughness: 0.54,
    metalness: 0.03,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.brassTintHex ?? '#d3aa62'),
    map: brassPbr.map,
    normalMap: brassPbr.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: brassPbr.roughnessMap,
    metalnessMap: brassPbr.metalnessMap,
    roughness: 0.26,
    metalness: 0.92,
  });

  const blackSteel = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.steelTintHex ?? '#212226'),
    map: blackSteelPbr.map,
    normalMap: blackSteelPbr.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: blackSteelPbr.roughnessMap,
    metalnessMap: blackSteelPbr.metalnessMap,
    roughness: 0.34,
    metalness: 0.84,
  });

  const concretePlinth = new THREE.MeshStandardMaterial({
    color: 0x3b3835,
    map: concretePbr.map,
    normalMap: concretePbr.normalMap,
    roughnessMap: concretePbr.roughnessMap,
    roughness: 0.82,
    metalness: 0.05,
  });

  const glass = new THREE.MeshStandardMaterial({
    color: 0xd9ebf8,
    transparent: true,
    opacity: 0.14,
    roughness: 0.08,
    metalness: 0.22,
    depthWrite: false,
  });

  const acousticFelt = new THREE.MeshStandardMaterial({
    color: 0x242220,
    roughness: 0.96,
    metalness: 0.0,
  });

  const ceramicCream = new THREE.MeshStandardMaterial({
    color: 0xf1ebe0,
    roughness: 0.38,
    metalness: 0.04,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: 0xb56b48,
    roughness: 0.78,
    metalness: 0.02,
  });

  const sagePillow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pkgTheme?.accentPillowHex ?? '#6b806c'),
    bumpMap: boucleBump,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.0,
  });

  const oatPillow = new THREE.MeshStandardMaterial({
    color: 0xd9ccba,
    bumpMap: boucleBump,
    bumpScale: 0.012,
    roughness: 0.92,
    metalness: 0.0,
  });

  const oliveLeaf = new THREE.MeshStandardMaterial({
    color: 0x677c5f,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const fiddleLeaf = new THREE.MeshStandardMaterial({
    color: 0x5c8252,
    roughness: 0.44,
    metalness: 0.03,
    side: THREE.DoubleSide,
  });

  const pineNeedles = new THREE.MeshStandardMaterial({
    color: 0x566c65,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Smooth aerial-perspective Nordic fjord granite skerries (zero concrete banding!)
  const coastalGranite = new THREE.MeshStandardMaterial({
    color: 0x7c8083,
    roughness: 0.96,
    metalness: 0.0,
  });

  const curtain = new THREE.MeshStandardMaterial({
    color: 0xf6f1e8,
    roughness: 0.94,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });

  const balconyWood = new THREE.MeshStandardMaterial({
    color: 0x8b735a,
    normalMap: woodPbr.normalMap,
    roughness: 0.78,
    metalness: 0.02,
  });

  const artwork = new THREE.MeshStandardMaterial({
    map: artworkDiffuse,
    roughness: 0.82,
    metalness: 0.0,
  });

  const birchBark = new THREE.MeshStandardMaterial({
    color: 0xdcd3c5,
    roughness: 0.86,
    metalness: 0.0,
  });

  const allMaterials = [
    floor,
    limewash,
    wood,
    darkWood,
    slatWood,
    beamWood,
    fabric,
    rug,
    travertine,
    hearthStone,
    brass,
    blackSteel,
    concretePlinth,
    glass,
    acousticFelt,
    ceramicCream,
    terracotta,
    sagePillow,
    oatPillow,
    oliveLeaf,
    fiddleLeaf,
    pineNeedles,
    coastalGranite,
    curtain,
    balconyWood,
    artwork,
    birchBark,
  ];

  return {
    floor,
    limewash,
    wood,
    darkWood,
    slatWood,
    beamWood,
    fabric,
    rug,
    travertine,
    hearthStone,
    brass,
    blackSteel,
    concretePlinth,
    glass,
    acousticFelt,
    ceramicCream,
    terracotta,
    sagePillow,
    oatPillow,
    oliveLeaf,
    fiddleLeaf,
    pineNeedles,
    coastalGranite,
    curtain,
    balconyWood,
    artwork,
    birchBark,
    textures,
    dispose: () => {
      for (const mat of allMaterials) mat.dispose();
      textures.dispose();
    },
  };
}

/**
 * Hot-swaps wood, fabric, and Nordic Design Package material textures & tints IN PLACE
 * (< 20 ms, ZERO geometry rebuild, ZERO GLSL shader recompilation on SwiftShader or GPU!).
 */
export function updatePenthouseMaterialsInPlace(
  mats: PenthouseMaterials,
  palette: PenthouseMaterialPalette,
  fabricHex: string,
  weaveHex: string,
  pkgTheme?: NordicPackage3DTheme,
  cutawayWallMat?: THREE.ShaderMaterial
): void {
  const { diffuse: nextHerringboneDiff, bump: nextHerringboneBump } =
    createHerringboneTextures(palette);
  const { diffuse: nextLimewashDiff, bump: nextLimewashBump } = createLimewashPlasterTextures(
    pkgTheme?.wallLimewashHex ?? '#f2ede4'
  );
  const { diffuse: nextBoucleDiff, bump: nextBoucleBump } = createBoucleTextures(
    fabricHex,
    weaveHex
  );
  const nextRugDiff = createWoolRugTexture(
    pkgTheme?.rugBaseHex ?? '#ede7dc',
    pkgTheme?.rugBorderHex ?? '#cfc5b4'
  );
  const nextArtDiff = createNordicGalleryArtworkTexture(pkgTheme?.accentPillowHex ?? '#6f8470');

  // Dispose replaced 2D canvas maps cleanly before attaching new ones
  mats.textures.herringboneDiffuse.dispose();
  mats.textures.herringboneBump.dispose();
  mats.textures.limewashDiffuse.dispose();
  mats.textures.limewashBump.dispose();
  mats.textures.boucleDiffuse.dispose();
  mats.textures.boucleBump.dispose();
  mats.textures.rugDiffuse.dispose();
  mats.textures.artworkDiffuse.dispose();

  mats.textures.herringboneDiffuse = nextHerringboneDiff;
  mats.textures.herringboneBump = nextHerringboneBump;
  mats.textures.limewashDiffuse = nextLimewashDiff;
  mats.textures.limewashBump = nextLimewashBump;
  mats.textures.boucleDiffuse = nextBoucleDiff;
  mats.textures.boucleBump = nextBoucleBump;
  mats.textures.rugDiffuse = nextRugDiff;
  mats.textures.artworkDiffuse = nextArtDiff;

  mats.floor.map = nextHerringboneDiff;
  mats.floor.bumpMap = nextHerringboneBump;
  mats.floor.needsUpdate = true;

  mats.limewash.map = nextLimewashDiff;
  mats.limewash.bumpMap = nextLimewashBump;
  mats.limewash.needsUpdate = true;

  mats.fabric.map = nextBoucleDiff;
  mats.fabric.bumpMap = nextBoucleBump;
  mats.fabric.needsUpdate = true;

  mats.rug.map = nextRugDiff;
  mats.rug.bumpMap = nextBoucleBump;
  mats.rug.needsUpdate = true;

  mats.artwork.map = nextArtDiff;
  mats.artwork.needsUpdate = true;

  mats.wood.color.set(palette.millworkHex);
  mats.darkWood.color.set(palette.floorGrooveHex).multiplyScalar(0.68);
  mats.slatWood.color.set(palette.slatHex);
  mats.beamWood.color.set(pkgTheme?.beamTintHex ?? palette.accentWoodHex);
  mats.travertine.color.set(pkgTheme?.travertineTintHex ?? '#f1eae0');
  mats.hearthStone.color.set(pkgTheme?.hearthStoneHex ?? '#dfd5c6');
  mats.brass.color.set(pkgTheme?.brassTintHex ?? '#d3aa62');
  mats.blackSteel.color.set(pkgTheme?.steelTintHex ?? '#212226');
  mats.sagePillow.color.set(pkgTheme?.accentPillowHex ?? '#6b806c');
  mats.sagePillow.bumpMap = nextBoucleBump;
  mats.oatPillow.bumpMap = nextBoucleBump;

  if (cutawayWallMat) {
    (cutawayWallMat.uniforms.uBaseColor?.value as THREE.Color | undefined)?.set(
      pkgTheme?.wallLimewashHex ?? '#f0eae0'
    );
    (cutawayWallMat.uniforms.uRimColor?.value as THREE.Color | undefined)?.set(
      pkgTheme?.brassTintHex ?? '#d4aa63'
    );
  }
}

// ---------------------------------------------------------------------------
// 2. Sculpted Multi-Leaf Architectural Botanicals (ZERO Lollipop Spheres!)
// ---------------------------------------------------------------------------

function createLanceolateLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.018, 0.032, 0, 0.072);
  shape.quadraticCurveTo(-0.018, 0.032, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  // Subtle organic longitudinal arch along leaf blade
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const bend = Math.sin((y / 0.072) * Math.PI) * 0.008;
    pos.setZ(i, bend);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFiddleLeafGeometry(): THREE.BufferGeometry {
  // Violin-shaped Ficus lyrata sculptural blade
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.065, 0.02, 0.055, 0.085, 0.042, 0.12);
  shape.bezierCurveTo(0.095, 0.165, 0.088, 0.24, 0.0, 0.275);
  shape.bezierCurveTo(-0.088, 0.24, -0.095, 0.165, -0.042, 0.12);
  shape.bezierCurveTo(-0.055, 0.085, -0.065, 0.02, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const arch = Math.sin((y / 0.275) * Math.PI) * 0.028 - Math.abs(x) * 0.18;
    pos.setZ(i, arch);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildOliveTreePlanter(mats: PenthouseMaterials): THREE.Group {
  const g = new THREE.Group();
  const rand = mulberry32(4109);

  // Sculpted terracotta-travertine tapered vessel with lip
  const potPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0.255, 0.43),
    new THREE.Vector2(0.22, 0.44),
    new THREE.Vector2(0.21, 0.4),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPoints, 28), mats.terracotta);
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 18), mats.darkWood);
  soil.position.set(0, 0.4, 0);
  g.add(soil);

  // Organic curved gnarled trunk via CatmullRomCurve3 + TubeGeometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.4, 0),
    new THREE.Vector3(0.03, 0.78, -0.02),
    new THREE.Vector3(-0.02, 1.15, 0.03),
    new THREE.Vector3(0.02, 1.48, 0.0),
  ]);
  const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.026, 8, false), mats.darkWood);
  g.add(trunkMesh);

  // 5 organic curved secondary branches radiating outward
  const branchSpecs: THREE.Vector3[][] = [
    [new THREE.Vector3(0.01, 1.06, 0.02), new THREE.Vector3(-0.18, 1.32, 0.12), new THREE.Vector3(-0.34, 1.54, 0.18)],
    [new THREE.Vector3(-0.01, 1.18, 0.01), new THREE.Vector3(0.22, 1.4, -0.08), new THREE.Vector3(0.38, 1.66, -0.16)],
    [new THREE.Vector3(0.0, 1.28, 0.02), new THREE.Vector3(0.08, 1.56, 0.22), new THREE.Vector3(0.16, 1.78, 0.32)],
    [new THREE.Vector3(0.01, 1.36, 0.0), new THREE.Vector3(-0.2, 1.62, -0.18), new THREE.Vector3(-0.32, 1.84, -0.26)],
    [new THREE.Vector3(0.02, 1.44, 0.0), new THREE.Vector3(0.06, 1.74, -0.04), new THREE.Vector3(0.04, 1.98, 0.04)],
  ];

  const tipAnchors: THREE.Vector3[] = [];
  for (const pts of branchSpecs) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const branch = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.011, 6, false), mats.darkWood);
    g.add(branch);
    tipAnchors.push(curve.getPoint(0.55), curve.getPoint(0.8), curve.getPoint(1.0));
  }

  // InstancedMesh of 185 individual curved lanceolate olive leaves (1 draw call!)
  const leafCount = 185;
  const leafGeo = createLanceolateLeafGeometry();
  const leafInst = new THREE.InstancedMesh(leafGeo, mats.oliveLeaf, leafCount);
  const dummy = new THREE.Object3D();
  const cLight = new THREE.Color('#809677');
  const cDeep = new THREE.Color('#52684b');
  const cTmp = new THREE.Color();

  for (let i = 0; i < leafCount; i++) {
    const anchor = tipAnchors[i % tipAnchors.length]!;
    const spread = 0.19;
    const ox = (rand() - 0.5) * spread * 2;
    const oy = (rand() - 0.38) * spread * 1.4;
    const oz = (rand() - 0.5) * spread * 2;
    dummy.position.set(anchor.x + ox, anchor.y + oy, anchor.z + oz);
    dummy.rotation.set(
      (rand() - 0.5) * 1.8,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 1.4
    );
    const s = 0.85 + rand() * 0.65;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    cTmp.copy(cDeep).lerp(cLight, rand());
    leafInst.setColorAt(i, cTmp);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  g.add(leafInst);

  enableShadows(g, true, true);
  soil.castShadow = false;
  mergeStaticMeshesByMaterial(g);
  return g;
}

export function buildFiddleLeafFigPlanter(mats: PenthouseMaterials): THREE.Group {
  const g = new THREE.Group();
  const rand = mulberry32(9917);

  // Fluted honed travertine architectural planter
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.42, 24), mats.travertine);
  pot.position.set(0, 0.21, 0);
  g.add(pot);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), mats.darkWood);
  soil.position.set(0, 0.39, 0);
  g.add(soil);

  const stems: THREE.Vector3[][] = [
    [new THREE.Vector3(0, 0.38, 0), new THREE.Vector3(-0.04, 0.88, 0.03), new THREE.Vector3(-0.08, 1.38, 0.05)],
    [new THREE.Vector3(0.02, 0.4, -0.02), new THREE.Vector3(0.09, 0.82, -0.06), new THREE.Vector3(0.14, 1.24, -0.08)],
    [new THREE.Vector3(-0.02, 0.4, 0.02), new THREE.Vector3(-0.09, 0.72, -0.07), new THREE.Vector3(-0.14, 1.05, -0.1)],
  ];

  const leafSpots: { pos: THREE.Vector3; yaw: number; pitch: number }[] = [];
  for (const pts of stems) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 7, false), mats.darkWood);
    g.add(stemMesh);

    const leavesPerStem = 18;
    for (let k = 0; k < leavesPerStem; k++) {
      const t = 0.28 + (k / (leavesPerStem - 1)) * 0.72;
      leafSpots.push({
        pos: curve.getPoint(t),
        yaw: k * 2.39996 + rand() * 0.4, // golden-angle phyllotaxis!
        pitch: 0.45 + (1 - t) * 0.55 + (rand() - 0.5) * 0.2,
      });
    }
  }

  const fiddleGeo = createFiddleLeafGeometry();
  const leafInst = new THREE.InstancedMesh(fiddleGeo, mats.fiddleLeaf, leafSpots.length);
  const dummy = new THREE.Object3D();
  const cYoung = new THREE.Color('#709864');
  const cMature = new THREE.Color('#3f613d');
  const cTmp = new THREE.Color();

  for (let i = 0; i < leafSpots.length; i++) {
    const sp = leafSpots[i]!;
    dummy.position.copy(sp.pos);
    dummy.rotation.set(sp.pitch, sp.yaw, (rand() - 0.5) * 0.25);
    const sc = 0.78 + rand() * 0.42;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    cTmp.copy(cMature).lerp(cYoung, rand());
    leafInst.setColorAt(i, cTmp);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  g.add(leafInst);

  enableShadows(g, true, true);
  soil.castShadow = false;
  mergeStaticMeshesByMaterial(g);
  return g;
}

function buildCoastalNordicPineShoreline(
  mats: PenthouseMaterials,
  halfW: number
): THREE.Group {
  const shoreGroup = new THREE.Group();
  const rand = mulberry32(7205);

  // Smooth undulating Nordic granite fjord skerries (ZERO concrete banding!)
  const ridgeGeo = new THREE.SphereGeometry(4.4, 20, 12);
  const ridgePositions: [number, number, number, number, number, number][] = [
    [-halfW - 22.0, -3.15, -10.5, 2.2, 0.52, 2.6],
    [-halfW - 26.5, -3.05, 2.2, 2.8, 0.62, 3.4],
    [-halfW - 23.5, -3.15, 13.0, 2.3, 0.5, 2.8],
    [-halfW - 34.0, -2.55, -16.0, 4.2, 0.92, 4.4],
    [-halfW - 36.5, -2.4, 10.5, 4.5, 0.98, 4.6],
  ];
  for (const [rx, ry, rz, sx, sy, sz] of ridgePositions) {
    const rock = new THREE.Mesh(ridgeGeo, mats.coastalGranite);
    rock.position.set(rx, ry, rz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.y = rand() * Math.PI;
    rock.castShadow = false;
    rock.receiveShadow = false;
    shoreGroup.add(rock);
  }

  // Instanced multi-tier Nordic Spruce / Pine trees with distance-blended aerial-perspective mist!
  const treeCoords: [number, number, number, number][] = [];
  for (let i = 0; i < 24; i++) {
    const z = -19.0 + (i / 23) * 38.0 + (rand() - 0.5) * 1.6;
    const x = -halfW - 21.5 - rand() * 15.5;
    const hScale = 0.66 + rand() * 0.64;
    const baseY = -1.65 + (rand() - 0.5) * 0.35;
    treeCoords.push([x, baseY, z, hScale]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.06, 0.12, 2.8, 6);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.darkWood, treeCoords.length);
  const boughGeo = new THREE.ConeGeometry(0.68, 1.12, 9);
  const boughTiers = 5;
  const boughInst = new THREE.InstancedMesh(boughGeo, mats.pineNeedles, treeCoords.length * boughTiers);
  trunkInst.castShadow = false;
  boughInst.castShadow = false;
  const dummy = new THREE.Object3D();
  const cPineNear = new THREE.Color('#4d685d');
  const cPineFarMist = new THREE.Color('#a4a7a2');
  const cTmp = new THREE.Color();

  let bIdx = 0;
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, ty, tz, s] = treeCoords[i]!;
    const distFrac = THREE.MathUtils.clamp((-tx - halfW - 20.0) / 18.0, 0, 1);
    dummy.position.set(tx, ty + 1.4 * s, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    for (let t = 0; t < boughTiers; t++) {
      const frac = t / (boughTiers - 1);
      const radScale = (1.16 - frac * 0.58) * s;
      const yPos = ty + (1.3 + t * 0.68) * s;
      dummy.position.set(tx, yPos, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(radScale, (0.92 - frac * 0.14) * s, radScale);
      dummy.updateMatrix();
      boughInst.setMatrixAt(bIdx, dummy.matrix);
      cTmp.copy(cPineNear).lerp(cPineFarMist, Math.min(0.84, distFrac * 0.68 + frac * 0.16 + rand() * 0.08));
      boughInst.setColorAt(bIdx, cTmp);
      bIdx += 1;
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  boughInst.instanceMatrix.needsUpdate = true;
  if (boughInst.instanceColor) boughInst.instanceColor.needsUpdate = true;

  shoreGroup.add(trunkInst, boughInst);
  mergeStaticMeshesByMaterial(shoreGroup);
  return shoreGroup;
}

// ---------------------------------------------------------------------------
// 3. Sculpted Bespoke 3D Furniture Builders (10 Catalog Items, Instanced Detail)
// ---------------------------------------------------------------------------

export interface BuiltFurniture3D {
  group: THREE.Group;
  floorLampBounceMat?: THREE.MeshBasicMaterial;
  floorLampShadeMat?: THREE.MeshStandardMaterial;
}

function buildNordicWishboneChair(mats: PenthouseMaterials): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.014, 0.01, 0.44, 10);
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
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.042, 0.43, 2, 0.014), mats.oatPillow);
  seat.position.set(0, 0.45, 0);
  g.add(seat);

  const backArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.019, 10, 22, Math.PI),
    mats.wood
  );
  backArc.rotation.x = Math.PI / 2;
  backArc.rotation.z = Math.PI;
  backArc.position.set(0, 0.72, -0.02);
  g.add(backArc);

  for (const side of [-0.21, 0.21]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.29, 8), mats.wood);
    post.position.set(side, 0.58, -0.18);
    g.add(post);
  }
  // Iconic Hans Wegner Y-wishbone backrest splat
  const splat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.018), mats.wood);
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
      // 2.80 x 1.75 x 0.74m — Sculpted Bouclé / Linen Architectural L-Sectional
      const plinthMain = new THREE.Mesh(new RoundedBoxGeometry(2.74, 0.08, 0.92, 2, 0.015), mats.darkWood);
      plinthMain.position.set(0, 0.09, -0.4);
      group.add(plinthMain);

      const plinthChaise = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.08, 1.69, 2, 0.015), mats.darkWood);
      plinthChaise.position.set(-0.86, 0.09, 0.0);
      group.add(plinthChaise);

      const footGeo = new THREE.CylinderGeometry(0.024, 0.018, 0.07, 10);
      for (const [fx, fz] of [
        [-1.3, -0.78],
        [1.3, -0.78],
        [-1.3, 0.78],
        [-0.4, 0.78],
        [1.3, 0.0],
      ] as [number, number][]) {
        const foot = new THREE.Mesh(footGeo, mats.brass);
        foot.position.set(fx, 0.035, fz);
        group.add(foot);
      }

      const chaiseSeat = new THREE.Mesh(
        new RoundedBoxGeometry(1.04, 0.24, 1.56, 4, 0.065),
        mats.fabric
      );
      chaiseSeat.position.set(-0.85, 0.25, 0.08);
      group.add(chaiseSeat);

      const midSeat = new THREE.Mesh(
        new RoundedBoxGeometry(0.84, 0.24, 0.88, 4, 0.065),
        mats.fabric
      );
      midSeat.position.set(0.09, 0.25, -0.26);
      group.add(midSeat);

      const rightSeat = new THREE.Mesh(
        new RoundedBoxGeometry(0.84, 0.24, 0.88, 4, 0.065),
        mats.fabric
      );
      rightSeat.position.set(0.94, 0.25, -0.26);
      group.add(rightSeat);

      const backrest = new THREE.Mesh(
        new RoundedBoxGeometry(2.78, 0.56, 0.24, 4, 0.068),
        mats.fabric
      );
      backrest.position.set(0, 0.44, -0.74);
      group.add(backrest);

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

      for (const px of [-0.82, 0.06, 0.9]) {
        const backPillow = new THREE.Mesh(
          new RoundedBoxGeometry(0.76, 0.34, 0.16, 4, 0.058),
          mats.fabric
        );
        backPillow.position.set(px, 0.52, -0.56);
        backPillow.rotation.x = -0.18;
        group.add(backPillow);
      }

      const p1 = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.34, 0.13, 3, 0.05), mats.sagePillow);
      p1.position.set(-1.02, 0.5, -0.44);
      p1.rotation.set(-0.22, 0.42, 0.08);
      group.add(p1);

      const p2 = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.32, 0.12, 3, 0.05), mats.terracotta);
      p2.position.set(1.02, 0.49, -0.44);
      p2.rotation.set(-0.2, -0.38, -0.06);
      group.add(p2);

      const p3 = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.28, 0.11, 3, 0.045), mats.oatPillow);
      p3.position.set(0.32, 0.47, -0.44);
      p3.rotation.set(-0.24, -0.14, 0.05);
      group.add(p3);

      const blanket = new THREE.Mesh(
        new RoundedBoxGeometry(0.68, 0.042, 0.48, 3, 0.018),
        mats.oatPillow
      );
      blanket.position.set(-0.85, 0.38, 0.54);
      group.add(blanket);

      enableShadows(group, true, true);
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'marble-coffee-table': {
      // 1.30 x 0.75 x 0.34m — Honed Veined Italian Travertine Monolith Table + Sculpted Styling
      const top = new THREE.Mesh(
        new RoundedBoxGeometry(1.3, 0.065, 0.75, 4, 0.022),
        mats.travertine
      );
      top.position.set(0, 0.31, 0);
      group.add(top);

      // Fluted solid travertine cylinder plinth columns (iconic Norm Architects monolith silhouette)
      for (const lx of [-0.36, 0.36]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.28, 24), mats.travertine);
        col.position.set(lx, 0.14, 0);
        group.add(col);
      }
      const brassRail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.022, 0.04), mats.brass);
      brassRail.position.set(0, 0.14, 0);
      group.add(brassRail);

      // Stacked Copenhagen monographs + ceramic bowl + warm beeswax candle
      const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.028, 0.23), mats.ceramicCream);
      book1.position.set(-0.32, 0.356, 0.05);
      book1.rotation.y = 0.08;
      group.add(book1);
      const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.18), mats.darkWood);
      book2.position.set(-0.31, 0.381, 0.04);
      book2.rotation.y = -0.07;
      group.add(book2);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.075, 0.07, 22), mats.terracotta);
      bowl.position.set(0.26, 0.376, -0.06);
      group.add(bowl);

      // Brass candle holder + beeswax pillar
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), mats.brass);
      tray.position.set(0.02, 0.348, 0.14);
      group.add(tray);
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 16), mats.ceramicCream);
      candle.position.set(0.02, 0.405, 0.14);
      group.add(candle);

      enableShadows(group, true, true);
      book1.castShadow = false;
      book2.castShadow = false;
      bowl.castShadow = false;
      tray.castShadow = false;
      candle.castShadow = false;
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'lounge-armchair': {
      // 0.85 x 0.85 x 0.72m — Sculpted Eames / Wegner Bentwood Lounge Chair
      const legGeo = new THREE.CylinderGeometry(0.02, 0.013, 0.52, 10);
      for (const [lx, lz] of [
        [-0.36, -0.34],
        [0.36, -0.34],
        [-0.36, 0.32],
        [0.36, 0.32],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(legGeo, mats.wood);
        leg.position.set(lx, 0.26, lz);
        leg.rotation.z = lx < 0 ? 0.06 : -0.06;
        group.add(leg);
      }

      // Bentwood curved plywood shell backing
      const backShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.35, 0.44, 22, 1, true, Math.PI * 0.72, Math.PI * 0.56),
        mats.wood
      );
      backShell.position.set(0, 0.56, 0.06);
      backShell.rotation.x = -0.18;
      group.add(backShell);

      for (const sx of [-0.36, 0.36]) {
        const arm = new THREE.Mesh(new RoundedBoxGeometry(0.062, 0.046, 0.72, 3, 0.018), mats.wood);
        arm.position.set(sx, 0.53, -0.01);
        group.add(arm);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.68), mats.wood);
        rail.position.set(sx, 0.26, -0.01);
        group.add(rail);
      }

      const seat = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.16, 0.66, 4, 0.055), mats.fabric);
      seat.position.set(0, 0.34, 0.04);
      seat.rotation.x = -0.08;
      group.add(seat);

      const back = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.4, 0.15, 4, 0.055), mats.fabric);
      back.position.set(0, 0.56, -0.22);
      back.rotation.x = -0.22;
      group.add(back);

      enableShadows(group, true, true);
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'fluted-credenza': {
      // 2.00 x 0.48 x 0.68m — Fluted Tambour Timber Credenza (InstancedMesh for 22 ribs = 1 draw call!)
      const body = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.48, 0.45, 2, 0.016), mats.wood);
      body.position.set(0, 0.42, -0.01);
      group.add(body);

      const topPlate = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.026, 0.42), mats.travertine);
      topPlate.position.set(0, 0.67, -0.01);
      group.add(topPlate);

      const slatGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8);
      const slatInst = new THREE.InstancedMesh(slatGeo, mats.slatWood, 22);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 22; i++) {
        const sx = -0.92 + (i / 21) * 1.84;
        dummy.position.set(sx, 0.42, 0.22);
        dummy.updateMatrix();
        slatInst.setMatrixAt(i, dummy.matrix);
      }
      slatInst.instanceMatrix.needsUpdate = true;
      group.add(slatInst);

      const legGeo = new THREE.CylinderGeometry(0.02, 0.013, 0.18, 8);
      for (const [lx, lz] of [
        [-0.86, -0.17],
        [0.86, -0.17],
        [-0.86, 0.17],
        [0.86, 0.17],
      ] as [number, number][]) {
        const leg = new THREE.Mesh(legGeo, mats.brass);
        leg.position.set(lx, 0.09, lz);
        group.add(leg);
      }

      // Sculptural lathe stoneware vessel + brass orb
      const vasePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.07, 0),
        new THREE.Vector2(0.092, 0.11),
        new THREE.Vector2(0.048, 0.22),
        new THREE.Vector2(0.058, 0.26),
      ];
      const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 20), mats.ceramicCream);
      vase.position.set(-0.56, 0.68, 0);
      group.add(vase);

      const brassOrb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 14), mats.brass);
      brassOrb.position.set(0.62, 0.75, 0.02);
      group.add(brassOrb);

      enableShadows(group, true, true);
      vase.castShadow = false;
      brassOrb.castShadow = false;
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'architectural-floor-lamp': {
      // 0.45 x 0.45 x 1.62m — Brushed Brass & Glowing 2700K Washi Floor Lamp
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.048, 24), mats.travertine);
      base.position.set(0, 0.024, 0);
      group.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.055, 16), mats.brass);
      collar.position.set(0, 0.068, 0);
      group.add(collar);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 1.38, 12), mats.brass);
      stem.position.set(0, 0.76, 0);
      group.add(stem);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.28, 10), mats.brass);
      arm.rotation.z = -Math.PI / 3;
      arm.position.set(0.1, 1.48, 0);
      group.add(arm);

      const floorLampShadeMat = new THREE.MeshStandardMaterial({
        color: 0xfbf4e6,
        emissive: new THREE.Color(0xffb454),
        emissiveIntensity: 0.32,
        roughness: 0.68,
        metalness: 0.02,
      });
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.23, 0.25, 26, 1, false),
        floorLampShadeMat
      );
      shade.position.set(0.16, 1.47, 0);
      group.add(shade);

      const brassFinial = new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), mats.brass);
      brassFinial.position.set(0.16, 1.61, 0);
      group.add(brassFinial);

      const floorLampBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xffb55e, 0.22);
      const floorLampPool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), floorLampBounceMat);
      floorLampPool.rotation.x = -Math.PI / 2;
      floorLampPool.position.set(0.16, 0.015, 0);
      floorLampPool.renderOrder = 2;
      floorLampPool.userData = { preserveSeparate: true };
      group.add(floorLampPool);

      enableShadows(group, true, true);
      shade.castShadow = false;
      brassFinial.castShadow = false;
      floorLampPool.castShadow = false;
      floorLampPool.receiveShadow = false;
      mergeStaticMeshesByMaterial(group);
      return { group, floorLampBounceMat, floorLampShadeMat };
    }

    case 'bookshelf-wall': {
      // 2.40 x 0.38 x 2.25m — Open Architectural Timber Library Divider (Instanced books!)
      const w = 2.4;
      const d = 0.38;
      const h = 2.22;

      for (const ux of [-w / 2 + 0.02, -0.4, 0.4, w / 2 - 0.02]) {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.036, h, d), mats.wood);
        upright.position.set(ux, h / 2, 0);
        group.add(upright);
      }

      const shelfYs = [0.06, 0.48, 0.9, 1.32, 1.74, 2.18];
      for (const sy of shelfYs) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, d), mats.wood);
        shelf.position.set(0, sy, 0);
        group.add(shelf);
      }

      const rand = mulberry32(2026);
      const bookMatrices: { pos: [number, number, number]; scale: [number, number, number]; color: string }[] = [];
      const bookColors = ['#efe9de', '#d8cbb8', '#6f8470', '#b66c49', '#4f3a2c'];

      for (let s = 1; s < shelfYs.length - 1; s++) {
        const baseY = shelfYs[s]! + 0.016;
        for (const bayX of [-0.78, 0.0, 0.78]) {
          if (rand() > 0.28) {
            const count = 4 + Math.floor(rand() * 4);
            let cursor = bayX - 0.22;
            for (let b = 0; b < count; b++) {
              const bw = 0.028 + rand() * 0.02;
              const bh = 0.21 + rand() * 0.09;
              bookMatrices.push({
                pos: [cursor + bw / 2, baseY + bh / 2, 0],
                scale: [bw, bh, 0.22],
                color: bookColors[Math.floor(rand() * bookColors.length)]!,
              });
              cursor += bw + 0.008;
            }
          } else {
            const pot = new THREE.Mesh(
              new THREE.CylinderGeometry(0.055, 0.07, 0.19, 16),
              rand() > 0.5 ? mats.ceramicCream : mats.terracotta
            );
            pot.position.set(bayX, baseY + 0.095, 0);
            group.add(pot);
          }
        }
      }

      if (bookMatrices.length > 0) {
        const unitBox = new THREE.BoxGeometry(1, 1, 1);
        const bookInst = new THREE.InstancedMesh(unitBox, mats.ceramicCream, bookMatrices.length);
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();
        for (let i = 0; i < bookMatrices.length; i++) {
          const bm = bookMatrices[i]!;
          dummy.position.set(...bm.pos);
          dummy.scale.set(...bm.scale);
          dummy.updateMatrix();
          bookInst.setMatrixAt(i, dummy.matrix);
          col.set(bm.color);
          bookInst.setColorAt(i, col);
        }
        bookInst.instanceMatrix.needsUpdate = true;
        if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
        group.add(bookInst);
      }

      enableShadows(group, true, true);
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'boucle-rug': {
      const pad = new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.016, 2.2, 2, 0.007), mats.rug);
      pad.position.set(0, 0.008, 0);
      pad.castShadow = false;
      pad.receiveShadow = true;
      group.add(pad);
      return { group };
    }

    case 'solid-oak-dining-table': {
      const top = new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.048, 1.0, 3, 0.014), mats.wood);
      top.position.set(0, 0.73, 0);
      group.add(top);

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

      for (const cx of [-0.52, 0.52]) {
        const northChair = buildNordicWishboneChair(mats);
        northChair.position.set(cx, 0, -0.62);
        group.add(northChair);

        const southChair = buildNordicWishboneChair(mats);
        southChair.position.set(cx, 0, 0.62);
        southChair.rotation.y = Math.PI;
        group.add(southChair);
      }

      const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 18), mats.ceramicCream);
      vessel.position.set(0, 0.86, 0);
      group.add(vessel);

      enableShadows(group, true, true);
      vessel.castShadow = false;
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'king-platform-bed': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 2.0), mats.wood);
      base.position.set(0, 0.14, 0);
      group.add(base);

      const recessedKick = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.07, 1.72), mats.darkWood);
      recessedKick.position.set(0, 0.035, 0);
      group.add(recessedKick);

      const headboard = new THREE.Mesh(new RoundedBoxGeometry(2.15, 0.72, 0.12, 3, 0.03), mats.fabric);
      headboard.position.set(0, 0.56, -0.94);
      group.add(headboard);

      const mattress = new THREE.Mesh(new RoundedBoxGeometry(1.92, 0.24, 1.84, 4, 0.05), mats.ceramicCream);
      mattress.position.set(0, 0.34, 0.05);
      group.add(mattress);

      const duvet = new THREE.Mesh(new RoundedBoxGeometry(1.98, 0.14, 1.28, 4, 0.05), mats.fabric);
      duvet.position.set(0, 0.42, 0.34);
      group.add(duvet);

      const endThrow = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.06, 0.42, 3, 0.025), mats.sagePillow);
      endThrow.position.set(0, 0.48, 0.72);
      group.add(endThrow);

      for (const px of [-0.48, 0.48]) {
        const pillow = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.16, 0.38, 3, 0.05), mats.oatPillow);
        pillow.position.set(px, 0.52, -0.68);
        pillow.rotation.x = 0.2;
        group.add(pillow);
      }

      enableShadows(group, true, true);
      mergeStaticMeshesByMaterial(group);
      return { group };
    }

    case 'workspace-desk': {
      const top = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.042, 0.75, 2, 0.012), mats.wood);
      top.position.set(0, 0.72, 0);
      group.add(top);

      const blotter = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.008, 0.42), mats.darkWood);
      blotter.position.set(-0.1, 0.745, 0.06);
      group.add(blotter);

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

      const chair = buildNordicWishboneChair(mats);
      chair.position.set(-0.08, 0, 0.48);
      chair.rotation.y = Math.PI;
      group.add(chair);

      enableShadows(group, true, true);
      mergeStaticMeshesByMaterial(group);
      return { group };
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Sculpted Kitchen Island + Brushed Brass Dome Luminaires
// ---------------------------------------------------------------------------

export interface KitchenIslandRefs {
  group: THREE.Group;
  pendantBounceMat: THREE.MeshBasicMaterial;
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

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.1, d - 0.12), mats.darkWood);
  plinth.position.set(0, 0.05, 0);
  group.add(plinth);

  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h - 0.1, d, 3, 0.018), mats.travertine);
  body.position.set(0, 0.1 + (h - 0.1) / 2, 0);
  tagSurface(body, 'kitchen-island');
  group.add(body);

  const cabinetInset = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, d - 0.16), mats.wood);
  cabinetInset.position.set(-w / 2 + 0.01, 0.48, 0);
  group.add(cabinetInset);

  const sinkLocalZ = -d / 2 + 0.55;
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.58), mats.blackSteel);
  sinkBasin.position.set(-0.04, h + 0.002, sinkLocalZ);
  group.add(sinkBasin);

  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.24, 14), mats.brass);
  faucetStem.position.set(0.24, h + 0.12, sinkLocalZ);
  group.add(faucetStem);

  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, h + 0.24, sinkLocalZ),
    new THREE.Vector3(0.22, h + 0.34, sinkLocalZ),
    new THREE.Vector3(0.08, h + 0.34, sinkLocalZ),
    new THREE.Vector3(0.04, h + 0.26, sinkLocalZ),
  ]);
  const faucetArc = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 16, 0.011, 10, false), mats.brass);
  group.add(faucetArc);

  const board = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.03, 0.32, 2, 0.008), mats.wood);
  board.position.set(0, h + 0.018, 0.34);
  group.add(board);

  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.07, 20), mats.ceramicCream);
  fruitBowl.position.set(0.02, h + 0.04, 0.74);
  group.add(fruitBowl);

  // 3 sculpted Nordic bar stools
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
    const footrest = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 8, 18), mats.brass);
    footrest.rotation.x = Math.PI / 2;
    footrest.position.set(0, 0.22, 0);
    stool.add(footrest);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.06, 20), mats.fabric);
    cushion.position.set(0, 0.66, 0);
    stool.add(cushion);
    stool.position.set(w / 2 + 0.24, 0, sz);
    group.add(stool);
  }

  // Twin Brushed Brass Nordic Dome Pendant Luminaires above island!
  const pendantBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });

  for (const pz of [-0.46, 0.52]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1.08, 8), mats.blackSteel);
    cord.position.set(0, 2.62, pz);
    cord.castShadow = false;
    group.add(cord);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mats.brass
    );
    dome.position.set(0, 2.02, pz);
    tagSurface(dome, 'pendant');
    group.add(dome);

    const diffuser = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), pendantBulbMat);
    diffuser.position.set(0, 2.04, pz);
    diffuser.castShadow = false;
    tagSurface(diffuser, 'pendant');
    group.add(diffuser);
  }

  const pendantBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xffba66, 0.24);
  const islandGlowPool = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.42, d + 0.42), pendantBounceMat);
  islandGlowPool.rotation.x = -Math.PI / 2;
  islandGlowPool.position.set(0, h + 0.006, 0.02);
  islandGlowPool.renderOrder = 2;
  islandGlowPool.userData = { preserveSeparate: true };
  group.add(islandGlowPool);

  enableShadows(group, true, true);
  islandGlowPool.castShadow = false;
  islandGlowPool.receiveShadow = false;
  // Keep small countertop accents & pendant cords/bulbs out of shadow pass
  board.castShadow = false;
  fruitBowl.castShadow = false;
  sinkBasin.castShadow = false;
  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material === pendantBulbMat) {
      child.castShadow = false;
    }
  });
  mergeStaticMeshesByMaterial(group);
  return { group, pendantBounceMat, pendantBulbMat };
}

// ---------------------------------------------------------------------------
// 5. Copenhagen Architectural Loft Shell (3 Walls, Vaulted Timber Beams,
//    Travertine Fireplace Hearth, 5 Custom GLSL Shaders & Fjord Horizon)
// ---------------------------------------------------------------------------

export interface PenthouseShellRefs {
  shellGroup: THREE.Group;
  vaultedCeilingGroup: THREE.Group;
  cutawayWallMat: THREE.ShaderMaterial;
  skyMat: THREE.ShaderMaterial;
  fjordWaterMat: THREE.ShaderMaterial;
  sunbeamGroup: THREE.Group;
  sunbeamMat: THREE.ShaderMaterial;
  fireplaceEmberMat: THREE.ShaderMaterial;
  fireplaceBounceMat: THREE.MeshBasicMaterial;
  loungeBounceMat: THREE.MeshBasicMaterial;
  loungePendantBulbMat: THREE.MeshStandardMaterial;
  underCabinetBounceMat: THREE.MeshBasicMaterial;
  underCabinetLedMat: THREE.MeshStandardMaterial;
  coveBounceMat: THREE.MeshBasicMaterial;
  coveLedMat: THREE.MeshStandardMaterial;
  diningStagingGroup: THREE.Group;
  pickableSurfaces: THREE.Object3D[];
}

export function buildPenthouseShell(
  envelope: PenthouseEnvelope,
  mats: PenthouseMaterials,
  pkgTheme?: NordicPackage3DTheme
): PenthouseShellRefs {
  const shellGroup = new THREE.Group();
  const pickableSurfaces: THREE.Object3D[] = [];
  const W = envelope.widthM;
  const D = envelope.depthM;
  const H = envelope.ceilingHeightM;
  const halfW = W / 2;
  const halfD = D / 2;

  // 1. HERRINGBONE OAK PARQUET FLOOR SLAB
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), mats.floor);
  floorMesh.position.set(0, -0.07, 0);
  floorMesh.receiveShadow = true;
  floorMesh.castShadow = false;
  tagSurface(floorMesh, 'floor');
  pickableSurfaces.push(floorMesh);
  shellGroup.add(floorMesh);

  const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.34, 0.22, D + 0.34), mats.concretePlinth);
  subPlinth.position.set(0, -0.19, 0);
  shellGroup.add(subPlinth);

  // 2. NORTH ARCHITECTURAL SPINE WALL (z = -halfD)
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.22, H, 0.2), mats.limewash);
  northWall.position.set(0, H / 2, -halfD - 0.1);
  northWall.receiveShadow = true;
  northWall.castShadow = true;
  tagSurface(northWall, 'walls');
  pickableSurfaces.push(northWall);
  shellGroup.add(northWall);

  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(W, 0.09, 0.025), mats.darkWood);
  baseboard.position.set(0, 0.045, -halfD + 0.012);
  shellGroup.add(baseboard);

  // 2A. Acoustic Oak Slatted Feature Wall (38 vertical slats as 1 InstancedMesh!)
  const slatStartW = room2DToWorld3D(0.55, 0, envelope).x;
  const slatEndW = room2DToWorld3D(3.55, 0, envelope).x;
  const slatSpan = slatEndW - slatStartW;
  const slatCenterX = (slatStartW + slatEndW) / 2;

  const acousticBack = new THREE.Mesh(new THREE.BoxGeometry(slatSpan, H - 0.18, 0.026), mats.acousticFelt);
  acousticBack.position.set(slatCenterX, H / 2, -halfD + 0.013);
  acousticBack.receiveShadow = true;
  tagSurface(acousticBack, 'slat-wall');
  pickableSurfaces.push(acousticBack);
  shellGroup.add(acousticBack);

  const slatCount = 38;
  const slatGeo = new THREE.BoxGeometry(0.036, H - 0.18, 0.036);
  const slatInst = new THREE.InstancedMesh(slatGeo, mats.slatWood, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const sx = slatStartW + 0.04 + (i / (slatCount - 1)) * (slatSpan - 0.08);
    dummy.position.set(sx, H / 2, -halfD + 0.038);
    dummy.updateMatrix();
    slatInst.setMatrixAt(i, dummy.matrix);
  }
  slatInst.instanceMatrix.needsUpdate = true;
  slatInst.castShadow = true;
  slatInst.receiveShadow = true;
  tagSurface(slatInst, 'slat-wall');
  pickableSurfaces.push(slatInst);
  shellGroup.add(slatInst);

  const coveLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: new THREE.Color(0xffb55a),
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(slatSpan, 0.024, 0.03), coveLedMat);
  coveStrip.position.set(slatCenterX, H - 0.09, -halfD + 0.06);
  shellGroup.add(coveStrip);

  const coveBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xffb45c, 0.22);
  const coveWash = new THREE.Mesh(new THREE.PlaneGeometry(slatSpan, 1.35), coveBounceMat);
  coveWash.position.set(slatCenterX, H - 0.72, -halfD + 0.058);
  coveWash.renderOrder = 2;
  coveWash.userData = { preserveSeparate: true };
  shellGroup.add(coveWash);

  // 2B. SCULPTED HONED TRAVERTINE FIREPLACE HEARTH + ANIMATED GLSL EMBER GLOW!
  const fpX = room2DToWorld3D(4.65, 0, envelope).x;
  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(fpX, 0, -halfD + 0.24);

  // Full-height carved travertine chimney breast
  const chimneyBreast = new THREE.Mesh(new RoundedBoxGeometry(1.56, H, 0.46, 3, 0.02), mats.hearthStone);
  chimneyBreast.position.set(0, H / 2, 0);
  tagSurface(chimneyBreast, 'fireplace');
  pickableSurfaces.push(chimneyBreast);
  hearthGroup.add(chimneyBreast);

  // Low cantilevered stone bench hearth plinth
  const hearthBench = new THREE.Mesh(new RoundedBoxGeometry(2.04, 0.26, 0.62, 3, 0.018), mats.travertine);
  hearthBench.position.set(0, 0.13, 0.06);
  tagSurface(hearthBench, 'fireplace');
  hearthGroup.add(hearthBench);

  // Recessed black-steel architectural firebox opening
  const fireboxFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.08), mats.blackSteel);
  fireboxFrame.position.set(0, 0.56, 0.21);
  hearthGroup.add(fireboxFrame);

  // Stacked white-bark Scandinavian birch firewood logs inside firebox
  for (let l = 0; l < 4; l++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.34, 10), mats.birchBark);
    log.rotation.z = Math.PI / 2 + (l % 2 === 0 ? 0.14 : -0.18);
    log.rotation.y = (l - 1.5) * 0.28;
    log.position.set((l - 1.5) * 0.14, 0.35 + (l % 2) * 0.035, 0.22);
    hearthGroup.add(log);
  }

  // Custom GLSL Animated Fireplace Ember & Flame Radiance Shader (#1 interior custom shader!)
  const fireplaceEmberMat = createFireplaceEmberMaterial();
  const emberPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.44), fireplaceEmberMat);
  emberPlane.position.set(0, 0.53, 0.258);
  hearthGroup.add(emberPlane);

  const fireplaceBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xff8e3c, 0.3);
  const hearthGlowPool = new THREE.Mesh(new THREE.CircleGeometry(1.45, 28), fireplaceBounceMat);
  hearthGlowPool.rotation.x = -Math.PI / 2;
  hearthGlowPool.position.set(0, 0.016, 0.68);
  hearthGlowPool.renderOrder = 2;
  hearthGlowPool.userData = { preserveSeparate: true };
  hearthGroup.add(hearthGlowPool);

  // Framed Nordic abstract artwork mounted gracefully above the travertine fireplace mantel
  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.2, 0.045), mats.wood);
  artFrame.position.set(0, 1.94, 0.245);
  hearthGroup.add(artFrame);
  const artCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.1), mats.artwork);
  artCanvas.position.set(0, 1.94, 0.27);
  hearthGroup.add(artCanvas);

  enableShadows(hearthGroup, true, true);
  emberPlane.castShadow = false;
  hearthGlowPool.castShadow = false;
  hearthGlowPool.receiveShadow = false;
  artFrame.castShadow = false;
  artCanvas.castShadow = false;
  hearthGroup.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material === mats.birchBark) {
      child.castShadow = false;
    }
  });
  mergeStaticMeshesByMaterial(hearthGroup);
  shellGroup.add(hearthGroup);

  // Architectural Multi-Leaf Fiddle-Leaf Fig Planter beside Fireplace & Kitchen Transition
  const fiddleFig = buildFiddleLeafFigPlanter(mats);
  const figPos = room2DToWorld3D(5.78, 0.62, envelope);
  fiddleFig.position.set(figPos.x, 0, figPos.z);
  shellGroup.add(fiddleFig);

  // 2C. Scandinavian Kitchen Back Millwork Wall (North-East, merged by material)
  const kitchenMillworkGroup = new THREE.Group();
  const kitStart = room2DToWorld3D(W - 3.55, 0, envelope).x;
  const kitEnd = room2DToWorld3D(W - 0.14, 0, envelope).x;
  const kitSpan = kitEnd - kitStart;

  const fridgeX = room2DToWorld3D(W - 3.15, 0, envelope).x;
  const fridgeTower = new THREE.Mesh(new RoundedBoxGeometry(0.92, 2.55, 0.64, 2, 0.012), mats.wood);
  fridgeTower.position.set(fridgeX, 1.275, -halfD + 0.32);
  fridgeTower.castShadow = true;
  fridgeTower.receiveShadow = true;
  tagSurface(fridgeTower, 'slat-wall');
  kitchenMillworkGroup.add(fridgeTower);

  const fridgeReveal = new THREE.Mesh(new THREE.BoxGeometry(0.018, 2.4, 0.02), mats.brass);
  fridgeReveal.position.set(fridgeX + 0.02, 1.28, -halfD + 0.642);
  kitchenMillworkGroup.add(fridgeReveal);

  const counterStart = fridgeX + 0.48;
  const counterSpan = Math.max(1.8, kitEnd - counterStart);
  const counterCenterX = counterStart + counterSpan / 2;

  const baseCabs = new THREE.Mesh(new THREE.BoxGeometry(counterSpan, 0.86, 0.62), mats.wood);
  baseCabs.position.set(counterCenterX, 0.43, -halfD + 0.31);
  baseCabs.castShadow = true;
  baseCabs.receiveShadow = true;
  tagSurface(baseCabs, 'slat-wall');
  kitchenMillworkGroup.add(baseCabs);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(counterSpan + 0.02, 0.045, 0.65), mats.travertine);
  counterTop.position.set(counterCenterX, 0.882, -halfD + 0.325);
  counterTop.receiveShadow = true;
  tagSurface(counterTop, 'kitchen-island');
  kitchenMillworkGroup.add(counterTop);

  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(counterSpan, 0.68, 0.03), mats.travertine);
  backsplash.position.set(counterCenterX, 1.24, -halfD + 0.018);
  backsplash.receiveShadow = true;
  tagSurface(backsplash, 'kitchen-island');
  kitchenMillworkGroup.add(backsplash);

  const upperCabs = new THREE.Mesh(new THREE.BoxGeometry(counterSpan, 0.96, 0.38), mats.wood);
  upperCabs.position.set(counterCenterX, 2.06, -halfD + 0.19);
  upperCabs.castShadow = true;
  upperCabs.receiveShadow = true;
  tagSurface(upperCabs, 'slat-wall');
  kitchenMillworkGroup.add(upperCabs);

  const cooktopX = room2DToWorld3D(W - 0.95, 0, envelope).x;
  const cooktopGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.014, 0.5), mats.blackSteel);
  cooktopGlass.position.set(cooktopX, 0.912, -halfD + 0.34);
  kitchenMillworkGroup.add(cooktopGlass);

  for (const [bx, bz] of [
    [-0.18, -0.1],
    [0.18, -0.1],
    [-0.18, 0.1],
    [0.18, 0.1],
  ] as [number, number][]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.072, 20), mats.brass);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cooktopX + bx, 0.922, -halfD + 0.34 + bz);
    kitchenMillworkGroup.add(ring);
  }

  const underCabinetLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d1,
    emissive: new THREE.Color(0xffb454),
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(counterSpan - 0.14, 0.018, 0.032), underCabinetLedMat);
  ledStrip.position.set(counterCenterX, 1.575, -halfD + 0.32);
  kitchenMillworkGroup.add(ledStrip);

  const underCabinetBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xffb357, 0.24);
  const counterWash = new THREE.Mesh(new THREE.PlaneGeometry(counterSpan - 0.08, 0.58), underCabinetBounceMat);
  counterWash.rotation.x = -Math.PI / 2;
  counterWash.position.set(counterCenterX, 0.908, -halfD + 0.325);
  counterWash.renderOrder = 2;
  counterWash.userData = { preserveSeparate: true };
  kitchenMillworkGroup.add(counterWash);

  const kitchenValance = new THREE.Mesh(new THREE.BoxGeometry(kitSpan, H - 2.55, 0.64), mats.limewash);
  kitchenValance.position.set((kitStart + kitEnd) / 2, 2.55 + (H - 2.55) / 2, -halfD + 0.32);
  kitchenMillworkGroup.add(kitchenValance);

  mergeStaticMeshesByMaterial(kitchenMillworkGroup);
  shellGroup.add(kitchenMillworkGroup);

  // 3. PANORAMIC WEST BLACK-STEEL MULLIONED ATELIER WINDOWS + BALCONY (merged by material!)
  const westFacadeGroup = new THREE.Group();

  const headerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, D + 0.2), mats.blackSteel);
  headerBeam.position.set(-halfW - 0.05, H - 0.12, 0);
  headerBeam.castShadow = true;
  headerBeam.receiveShadow = true;
  westFacadeGroup.add(headerBeam);

  const sillBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, D + 0.2), mats.blackSteel);
  sillBeam.position.set(-halfW - 0.05, 0.06, 0);
  sillBeam.castShadow = true;
  sillBeam.receiveShadow = true;
  westFacadeGroup.add(sillBeam);

  const transomBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, D), mats.blackSteel);
  transomBar.position.set(-halfW - 0.04, 2.38, 0);
  transomBar.castShadow = true;
  transomBar.receiveShadow = true;
  westFacadeGroup.add(transomBar);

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
    westFacadeGroup.add(mullion);
  }

  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.16, H - 0.26), mats.glass);
  glassPane.rotation.y = Math.PI / 2;
  glassPane.position.set(-halfW - 0.04, H / 2, 0);
  glassPane.castShadow = false;
  westFacadeGroup.add(glassPane);

  // Sheer Belgian linen pleated drapes framing North & South sides of panoramic facade
  for (const cz of [-halfD + 0.34, halfD - 0.34]) {
    for (let fold = 0; fold < 4; fold++) {
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, H - 0.16, 10), mats.curtain);
      drape.position.set(-halfW + 0.14, H / 2, cz + (fold - 1.5) * 0.088);
      drape.castShadow = false;
      westFacadeGroup.add(drape);
    }
  }

  // Cantilevered Exterior Nordic Timber Balcony + Glass Balustrade
  const balconyDepth = 1.75;
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(balconyDepth, 0.12, D + 0.36), mats.balconyWood);
  balconyDeck.position.set(-halfW - balconyDepth / 2 - 0.08, -0.08, 0);
  balconyDeck.receiveShadow = true;
  westFacadeGroup.add(balconyDeck);

  const railPostGeo = new THREE.BoxGeometry(0.036, 1.06, 0.036);
  for (let i = 0; i <= 4; i++) {
    const rz = -halfD + (i / 4) * D;
    const post = new THREE.Mesh(railPostGeo, mats.blackSteel);
    post.position.set(-halfW - balconyDepth, 0.52, rz);
    post.castShadow = false;
    westFacadeGroup.add(post);
  }
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, D + 0.14), mats.blackSteel);
  topRail.position.set(-halfW - balconyDepth, 1.06, 0);
  topRail.castShadow = false;
  westFacadeGroup.add(topRail);

  const railGlass = new THREE.Mesh(new THREE.PlaneGeometry(D, 0.96), mats.glass);
  railGlass.rotation.y = Math.PI / 2;
  railGlass.position.set(-halfW - balconyDepth, 0.52, 0);
  railGlass.castShadow = false;
  westFacadeGroup.add(railGlass);

  mergeStaticMeshesByMaterial(westFacadeGroup);
  shellGroup.add(westFacadeGroup);

  // Sculpted Multi-Leaf Architectural Olive Tree bathed in sunlight beside glass facade
  const oliveTree = buildOliveTreePlanter(mats);
  const oliveWorld = room2DToWorld3D(0.55, Math.min(D - 0.65, 5.85), envelope);
  oliveTree.position.set(oliveWorld.x, 0, oliveWorld.z);
  shellGroup.add(oliveTree);

  // 4. EXTERIOR NORDIC SKY DOME (AtmosphericSkyGLSL #2) + COASTAL FJORD WATER (WaterFresnelGLSL #3) + PINE RIDGE
  const skyMat = createAtmosphericSkyMaterial(0.42);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(52, 32, 20), skyMat);
  skyDome.renderOrder = -2;
  shellGroup.add(skyDome);

  const fjordWaterMat = createWaterFresnelMaterial({
    waveScale: 0.34,
    waveSpeed: 0.65,
    shorelineZ: -halfW - 14.0,
    shorelineWidth: 2.8,
  });
  const fjordPlane = new THREE.Mesh(new THREE.PlaneGeometry(90, 90, 24, 24), fjordWaterMat);
  fjordPlane.rotation.x = -Math.PI / 2;
  fjordPlane.position.set(-halfW - 22, -2.35, 0);
  shellGroup.add(fjordPlane);

  const coastalShoreline = buildCoastalNordicPineShoreline(mats, halfW);
  shellGroup.add(coastalShoreline);

  // 5. ARCHITECTURAL SECTION CUTAWAY SHELL (SectionCutawayGLSL #4) — East & South Walls!
  // Smoothly slices cleanly with solid charcoal poché fill & brushed-brass bevel cut rim in Dollhouse Cutaway!
  const cutawayWallMat = createSectionCutawayMaterial({
    baseColorHex: pkgTheme?.wallLimewashHex ?? '#f0eae0',
    pocheColorHex: '#242220',
    rimColorHex: pkgTheme?.brassTintHex ?? '#d4aa63',
    rimWidth: 0.14,
    cutHeight: H + 1.0,
    cutEnabled: false,
  });

  const eastWallCutaway = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, D + 0.22), cutawayWallMat);
  eastWallCutaway.position.set(halfW + 0.09, H / 2, 0);
  eastWallCutaway.castShadow = true;
  eastWallCutaway.receiveShadow = true;
  tagSurface(eastWallCutaway, 'walls');
  pickableSurfaces.push(eastWallCutaway);
  shellGroup.add(eastWallCutaway);

  const southWallCutaway = new THREE.Mesh(new THREE.BoxGeometry(W + 0.22, H, 0.18), cutawayWallMat);
  southWallCutaway.position.set(0, H / 2, halfD + 0.09);
  southWallCutaway.castShadow = true;
  southWallCutaway.receiveShadow = true;
  tagSurface(southWallCutaway, 'walls');
  pickableSurfaces.push(southWallCutaway);
  shellGroup.add(southWallCutaway);

  // 6. VAULTED TIMBER-BEAM CEILING + SEALED TRIANGULAR GABLES + LOUNGE BRASS PENDANT (Retracted in Cutaway!)
  const vaultedCeilingGroup = new THREE.Group();

  // Gently vaulted Scandinavian plaster roof planes rising to a 3.68m central ridge
  const ridgeLift = 0.56;
  const slopeSpan = Math.hypot(W / 2 + 0.24, ridgeLift);
  const slopeAngle = Math.atan2(ridgeLift, W / 2);

  const westRoof = new THREE.Mesh(new THREE.BoxGeometry(slopeSpan, 0.14, D + 0.44), mats.limewash);
  westRoof.position.set(-W / 4, H + ridgeLift / 2 + 0.04, 0);
  westRoof.rotation.z = slopeAngle;
  westRoof.receiveShadow = true;
  vaultedCeilingGroup.add(westRoof);

  const eastRoof = new THREE.Mesh(new THREE.BoxGeometry(slopeSpan, 0.14, D + 0.44), mats.limewash);
  eastRoof.position.set(W / 4, H + ridgeLift / 2 + 0.04, 0);
  eastRoof.rotation.z = -slopeAngle;
  eastRoof.receiveShadow = true;
  vaultedCeilingGroup.add(eastRoof);

  // Solid triangular gable infill walls sealing North & South vaulted roof peaks (ZERO sky leaks!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfW - 0.18, 0);
  gableShape.lineTo(0, ridgeLift + 0.14);
  gableShape.lineTo(halfW + 0.18, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });

  const northGable = new THREE.Mesh(gableGeo, mats.limewash);
  northGable.position.set(0, H - 0.04, -halfD - 0.21);
  northGable.receiveShadow = true;
  vaultedCeilingGroup.add(northGable);

  const southGable = new THREE.Mesh(gableGeo.clone(), mats.limewash);
  southGable.position.set(0, H - 0.04, halfD - 0.01);
  southGable.receiveShadow = true;
  vaultedCeilingGroup.add(southGable);

  // Slim West eave soffit fascia trim sealing the window header junction
  const westEaveFascia = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, D + 0.4), mats.blackSteel);
  westEaveFascia.position.set(-halfW - 0.06, H + 0.02, 0);
  vaultedCeilingGroup.add(westEaveFascia);

  // Exposed laminated Scandinavian Oak Collar Beams & Ridge Timber Beam
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, D + 0.12), mats.beamWood);
  ridgeBeam.position.set(0, H + ridgeLift - 0.1, 0);
  ridgeBeam.castShadow = false;
  ridgeBeam.receiveShadow = true;
  vaultedCeilingGroup.add(ridgeBeam);

  const beamCount = 5;
  for (let i = 0; i < beamCount; i++) {
    const bz = -halfD + 0.65 + (i / (beamCount - 1)) * (D - 1.3);
    // Horizontal collar beam tying vaulted loft walls
    const collar = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.13), mats.beamWood);
    collar.position.set(0, H - 0.04, bz);
    collar.castShadow = false;
    collar.receiveShadow = true;
    vaultedCeilingGroup.add(collar);

    // Subtle brass structural tie-plate accent at beam center
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.145), mats.brass);
    plate.position.set(0, H - 0.04, bz);
    vaultedCeilingGroup.add(plate);
  }

  // Sculpted Brushed Brass Nordic Multi-Tier Lounge Pendant suspended over living lounge
  const loungePendantBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e5,
    emissive: new THREE.Color(0xffb860),
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const lpX = -halfW * 0.28;
  const lpZ = -0.18;
  const lpCord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.05, 8), mats.blackSteel);
  lpCord.position.set(lpX, H - 0.45, lpZ);
  vaultedCeilingGroup.add(lpCord);

  // PH5-inspired layered Copenhagen spun-brass pendant shades
  const upperShade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.14, 28, 1, true), mats.brass);
  upperShade.position.set(lpX, H - 0.96, lpZ);
  tagSurface(upperShade, 'pendant');
  vaultedCeilingGroup.add(upperShade);

  const lowerShade = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.09, 24, 1, true), mats.brass);
  lowerShade.position.set(lpX, H - 1.04, lpZ);
  tagSurface(lowerShade, 'pendant');
  vaultedCeilingGroup.add(lowerShade);

  const loungeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), loungePendantBulbMat);
  loungeBulb.position.set(lpX, H - 1.03, lpZ);
  tagSurface(loungeBulb, 'pendant');
  vaultedCeilingGroup.add(loungeBulb);

  const loungeBounceMat = createWarmBouncePoolMaterial(mats.textures.bounceGlowTex, 0xffbc6b, 0.26);
  const loungeGlowPool = new THREE.Mesh(new THREE.CircleGeometry(1.85, 28), loungeBounceMat);
  loungeGlowPool.rotation.x = -Math.PI / 2;
  loungeGlowPool.position.set(lpX, 0.02, lpZ);
  loungeGlowPool.renderOrder = 2;
  loungeGlowPool.userData = { preserveSeparate: true };
  shellGroup.add(loungeGlowPool);

  mergeStaticMeshesByMaterial(vaultedCeilingGroup);
  vaultedCeilingGroup.traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData?.surfaceKind === 'pendant') {
      pickableSurfaces.push(child);
    }
  });
  shellGroup.add(vaultedCeilingGroup);

  // 7. VOLUMETRIC GOLDEN NORDIC SUN-SHAFT BEAMS (VolumetricSunShaftGLSL #5 — merged into 1 draw call!)
  const sunbeamGroup = new THREE.Group();
  const sunbeamMat = createNordicSunShaftMaterial();
  for (let i = 0; i < 4; i++) {
    const bz = -halfD + 0.95 + i * ((D - 1.9) / 3);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 4.9), sunbeamMat);
    beam.position.set(-halfW + 1.98, 1.48, bz);
    beam.rotation.z = -1.04;
    beam.rotation.y = 0.2;
    beam.renderOrder = 3;
    sunbeamGroup.add(beam);
  }
  mergeStaticMeshesByMaterial(sunbeamGroup, { allowShaderMaterial: true });
  shellGroup.add(sunbeamGroup);

  // 8. Dining Pavilion Staging (South-East alcove, auto-hides if user places dining table)
  const diningStagingGroup = new THREE.Group();
  const diningTableBuilt = buildFurniture3D('solid-oak-dining-table', mats);
  const diningCenter = room2DToWorld3D(Math.max(5.85, W - 2.45), Math.max(5.45, D - 1.12), envelope);
  diningTableBuilt.group.position.set(diningCenter.x, 0, diningCenter.z);
  diningTableBuilt.group.scale.set(0.86, 1.0, 0.86);
  diningStagingGroup.add(diningTableBuilt.group);
  shellGroup.add(diningStagingGroup);

  return {
    shellGroup,
    vaultedCeilingGroup,
    cutawayWallMat,
    skyMat,
    fjordWaterMat,
    sunbeamGroup,
    sunbeamMat,
    fireplaceEmberMat,
    fireplaceBounceMat,
    loungeBounceMat,
    loungePendantBulbMat,
    underCabinetBounceMat,
    underCabinetLedMat,
    coveBounceMat,
    coveLedMat,
    diningStagingGroup,
    pickableSurfaces,
  };
}
