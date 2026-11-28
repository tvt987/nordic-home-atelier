import { FURNITURE_CATALOG, getFurnitureById, type FurnitureId } from './catalog';
import { getFabricFinish, getWoodFinish, type FabricFinishId, type WoodFinishId } from './materials';

export type RotationDeg = 0 | 90 | 180 | 270;

export interface RoomDimensions {
  widthM: number;
  depthM: number;
}

export interface PlacedFurniture {
  instanceId: string;
  catalogId: FurnitureId;
  xM: number;
  yM: number;
  rotation: RotationDeg;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  depth: number;
  right: number;
  bottom: number;
  cx: number;
  cy: number;
}

export interface CollisionPair {
  aId: string;
  bId: string;
  overlapAreaM2: number;
  overlapRect: { x: number; y: number; width: number; depth: number };
}

export interface ClearanceWarning {
  aId: string;
  bId: string;
  gapM: number;
  line: { x1: number; y1: number; x2: number; y2: number };
}

export type CirculationStatus = 'optimal' | 'balanced' | 'congested';

export interface RoomMetrics {
  areaM2: number;
  solidFootprintM2: number;
  rugFootprintM2: number;
  freeAreaM2: number;
  circulationRatioPct: number;
  circulationStatus: CirculationStatus;
  collisions: CollisionPair[];
  clearanceWarnings: ClearanceWarning[];
  collidingInstanceIds: string[];
  tightInstanceIds: string[];
}

export interface ArchitecturalPreset {
  id: 'thao-dien-penthouse' | 'kyoto-minimalist-bedroom' | 'nordic-executive-study';
  nameEn: string;
  nameVi: string;
  subtitleEn: string;
  subtitleVi: string;
  dimensions: RoomDimensions;
  defaultWoodId: WoodFinishId;
  defaultFabricId: FabricFinishId;
  items: PlacedFurniture[];
}

export const ROOM_LIMITS = {
  minWidth: 3.0,
  maxWidth: 9.0,
  minDepth: 3.0,
  maxDepth: 8.0,
} as const;

export const MIN_WALKWAY_CLEARANCE_M = 0.6;
export const GRID_SNAP_M = 0.05;
const EPSILON = 0.001;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function clampRoomDimensions(dims: RoomDimensions): RoomDimensions {
  const widthM = round2(Math.min(ROOM_LIMITS.maxWidth, Math.max(ROOM_LIMITS.minWidth, dims.widthM)));
  const depthM = round2(Math.min(ROOM_LIMITS.maxDepth, Math.max(ROOM_LIMITS.minDepth, dims.depthM)));
  return { widthM, depthM };
}

export function snapToGrid(valueM: number, stepM = GRID_SNAP_M): number {
  if (stepM <= 0) return round3(valueM);
  return round3(Math.round(valueM / stepM) * stepM);
}

export function normalizeRotation(deg: number): RotationDeg {
  const normalized = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export function getEffectiveSize(
  catalogId: FurnitureId,
  rotation: RotationDeg
): { widthM: number; depthM: number } {
  const item = getFurnitureById(catalogId);
  if (rotation === 90 || rotation === 270) {
    return { widthM: item.depthM, depthM: item.widthM };
  }
  return { widthM: item.widthM, depthM: item.depthM };
}

export function getItemBoundingBox(item: PlacedFurniture): BoundingBox {
  const { widthM, depthM } = getEffectiveSize(item.catalogId, item.rotation);
  const x = round3(item.xM);
  const y = round3(item.yM);
  const right = round3(x + widthM);
  const bottom = round3(y + depthM);
  return {
    x,
    y,
    width: widthM,
    depth: depthM,
    right,
    bottom,
    cx: round3(x + widthM / 2),
    cy: round3(y + depthM / 2),
  };
}

export function clampItemToRoom(item: PlacedFurniture, room: RoomDimensions): PlacedFurniture {
  const safeRoom = clampRoomDimensions(room);
  const { widthM, depthM } = getEffectiveSize(item.catalogId, item.rotation);
  const maxX = Math.max(0, round3(safeRoom.widthM - widthM));
  const maxY = Math.max(0, round3(safeRoom.depthM - depthM));
  const xM = round3(Math.min(maxX, Math.max(0, item.xM)));
  const yM = round3(Math.min(maxY, Math.max(0, item.yM)));
  return { ...item, xM, yM };
}

export function clampAllItemsToRoom(
  items: readonly PlacedFurniture[],
  room: RoomDimensions
): PlacedFurniture[] {
  return items.map((item) => clampItemToRoom(item, room));
}

export function rotateItem90(item: PlacedFurniture, room: RoomDimensions): PlacedFurniture {
  const before = getItemBoundingBox(item);
  const nextRotation = normalizeRotation(item.rotation + 90);
  const nextSize = getEffectiveSize(item.catalogId, nextRotation);
  const centeredX = snapToGrid(before.cx - nextSize.widthM / 2);
  const centeredY = snapToGrid(before.cy - nextSize.depthM / 2);
  return clampItemToRoom(
    {
      ...item,
      rotation: nextRotation,
      xM: centeredX,
      yM: centeredY,
    },
    room
  );
}

export function nudgeItem(
  item: PlacedFurniture,
  dxM: number,
  dyM: number,
  room: RoomDimensions
): PlacedFurniture {
  return clampItemToRoom(
    {
      ...item,
      xM: round3(item.xM + dxM),
      yM: round3(item.yM + dyM),
    },
    room
  );
}

export function computeAabbOverlap(
  a: BoundingBox,
  b: BoundingBox
): { x: number; y: number; width: number; depth: number; areaM2: number } | null {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.right, b.right);
  const y2 = Math.min(a.bottom, b.bottom);
  const width = round3(x2 - x1);
  const depth = round3(y2 - y1);

  if (width <= EPSILON || depth <= EPSILON) {
    return null;
  }

  return {
    x: round3(x1),
    y: round3(y1),
    width,
    depth,
    areaM2: round3(width * depth),
  };
}

export function computeEdgeClearance(
  a: BoundingBox,
  b: BoundingBox
): { gapM: number; line: { x1: number; y1: number; x2: number; y2: number } } {
  const horizontalGap = Math.max(0, a.x - b.right, b.x - a.right);
  const verticalGap = Math.max(0, a.y - b.bottom, b.y - a.bottom);
  const gapM = round3(Math.hypot(horizontalGap, verticalGap));

  let x1 = a.cx;
  let x2 = b.cx;
  if (a.right <= b.x) {
    x1 = a.right;
    x2 = b.x;
  } else if (b.right <= a.x) {
    x1 = a.x;
    x2 = b.right;
  } else {
    const midX = (Math.max(a.x, b.x) + Math.min(a.right, b.right)) / 2;
    x1 = midX;
    x2 = midX;
  }

  let y1 = a.cy;
  let y2 = b.cy;
  if (a.bottom <= b.y) {
    y1 = a.bottom;
    y2 = b.y;
  } else if (b.bottom <= a.y) {
    y1 = a.y;
    y2 = b.bottom;
  } else {
    const midY = (Math.max(a.y, b.y) + Math.min(a.bottom, b.bottom)) / 2;
    y1 = midY;
    y2 = midY;
  }

  return {
    gapM,
    line: {
      x1: round3(x1),
      y1: round3(y1),
      x2: round3(x2),
      y2: round3(y2),
    },
  };
}

export function analyzeRoomLayout(
  room: RoomDimensions,
  items: readonly PlacedFurniture[]
): RoomMetrics {
  const safeRoom = clampRoomDimensions(room);
  const areaM2 = round2(safeRoom.widthM * safeRoom.depthM);

  const solidEntries: { item: PlacedFurniture; box: BoundingBox }[] = [];
  let solidFootprintM2 = 0;
  let rugFootprintM2 = 0;

  for (const placed of items) {
    const def = getFurnitureById(placed.catalogId);
    const box = getItemBoundingBox(placed);
    const pieceArea = box.width * box.depth;
    if (def.isRug) {
      rugFootprintM2 += pieceArea;
    } else {
      solidFootprintM2 += pieceArea;
      solidEntries.push({ item: placed, box });
    }
  }

  const collisions: CollisionPair[] = [];
  const clearanceWarnings: ClearanceWarning[] = [];
  const collidingSet = new Set<string>();
  const tightSet = new Set<string>();

  for (let i = 0; i < solidEntries.length; i += 1) {
    const entryA = solidEntries[i]!;
    for (let j = i + 1; j < solidEntries.length; j += 1) {
      const entryB = solidEntries[j]!;
      const overlap = computeAabbOverlap(entryA.box, entryB.box);
      if (overlap) {
        collisions.push({
          aId: entryA.item.instanceId,
          bId: entryB.item.instanceId,
          overlapAreaM2: overlap.areaM2,
          overlapRect: {
            x: overlap.x,
            y: overlap.y,
            width: overlap.width,
            depth: overlap.depth,
          },
        });
        collidingSet.add(entryA.item.instanceId);
        collidingSet.add(entryB.item.instanceId);
      } else {
        const clearance = computeEdgeClearance(entryA.box, entryB.box);
        if (clearance.gapM < MIN_WALKWAY_CLEARANCE_M - EPSILON) {
          clearanceWarnings.push({
            aId: entryA.item.instanceId,
            bId: entryB.item.instanceId,
            gapM: clearance.gapM,
            line: clearance.line,
          });
          tightSet.add(entryA.item.instanceId);
          tightSet.add(entryB.item.instanceId);
        }
      }
    }
  }

  const clampedSolid = round2(Math.min(areaM2, solidFootprintM2));
  const freeAreaM2 = round2(Math.max(0, areaM2 - clampedSolid));
  const circulationRatioPct = areaM2 > 0 ? round2((freeAreaM2 / areaM2) * 100) : 0;

  let circulationStatus: CirculationStatus = 'optimal';
  if (circulationRatioPct < 45 || collisions.length > 0) {
    circulationStatus = 'congested';
  } else if (circulationRatioPct < 60 || clearanceWarnings.length > 0) {
    circulationStatus = 'balanced';
  }

  return {
    areaM2,
    solidFootprintM2: round2(solidFootprintM2),
    rugFootprintM2: round2(rugFootprintM2),
    freeAreaM2,
    circulationRatioPct,
    circulationStatus,
    collisions,
    clearanceWarnings,
    collidingInstanceIds: Array.from(collidingSet),
    tightInstanceIds: Array.from(tightSet),
  };
}

export function findAutoPlacePosition(
  catalogId: FurnitureId,
  room: RoomDimensions,
  existingItems: readonly PlacedFurniture[]
): { xM: number; yM: number } {
  const safeRoom = clampRoomDimensions(room);
  const def = getFurnitureById(catalogId);
  const maxX = Math.max(0, round3(safeRoom.widthM - def.widthM));
  const maxY = Math.max(0, round3(safeRoom.depthM - def.depthM));

  if (def.isRug) {
    return {
      xM: snapToGrid(maxX / 2),
      yM: snapToGrid(maxY / 2),
    };
  }

  const solidBoxes = existingItems
    .filter((it) => !getFurnitureById(it.catalogId).isRug)
    .map((it) => getItemBoundingBox(it));

  const step = 0.25;
  let fallbackCollisionFree: { xM: number; yM: number } | null = null;

  for (let y = 0.25; y <= maxY + EPSILON; y += step) {
    const cy = Math.min(maxY, snapToGrid(y));
    for (let x = 0.25; x <= maxX + EPSILON; x += step) {
      const cx = Math.min(maxX, snapToGrid(x));
      const candidateBox: BoundingBox = {
        x: cx,
        y: cy,
        width: def.widthM,
        depth: def.depthM,
        right: round3(cx + def.widthM),
        bottom: round3(cy + def.depthM),
        cx: round3(cx + def.widthM / 2),
        cy: round3(cy + def.depthM / 2),
      };

      const hasOverlap = solidBoxes.some((b) => computeAabbOverlap(candidateBox, b) !== null);
      if (hasOverlap) continue;

      if (!fallbackCollisionFree) {
        fallbackCollisionFree = { xM: cx, yM: cy };
      }

      const hasTightClearance = solidBoxes.some(
        (b) => computeEdgeClearance(candidateBox, b).gapM < MIN_WALKWAY_CLEARANCE_M - EPSILON
      );
      if (!hasTightClearance) {
        return { xM: cx, yM: cy };
      }
    }
  }

  if (fallbackCollisionFree) {
    return fallbackCollisionFree;
  }

  return {
    xM: snapToGrid(maxX / 2),
    yM: snapToGrid(maxY / 2),
  };
}

export const ARCHITECTURAL_PRESETS: readonly ArchitecturalPreset[] = [
  {
    id: 'thao-dien-penthouse',
    nameEn: 'Thao Dien Penthouse Living',
    nameVi: 'Phòng Khách Penthouse Thảo Điền',
    subtitleEn: '7.4 × 5.4m — Open riverside living lounge with herringbone oak & bouclé axis',
    subtitleVi: '7.4 × 5.4m — Không gian tiếp khách ven sông sàn gỗ sồi xương cá & bouclé',
    dimensions: { widthM: 7.4, depthM: 5.4 },
    defaultWoodId: 'danish-white-oak',
    defaultFabricId: 'ivory-boucle',
    items: [
      { instanceId: 'td-rug-1', catalogId: 'boucle-rug', xM: 1.4, yM: 1.5, rotation: 0 },
      { instanceId: 'td-sofa-1', catalogId: 'l-shaped-linen-sofa', xM: 0.7, yM: 0.65, rotation: 0 },
      { instanceId: 'td-coffee-1', catalogId: 'marble-coffee-table', xM: 1.65, yM: 3.1, rotation: 0 },
      { instanceId: 'td-chair-1', catalogId: 'lounge-armchair', xM: 4.3, yM: 2.8, rotation: 270 },
      { instanceId: 'td-cred-1', catalogId: 'fluted-credenza', xM: 1.3, yM: 4.7, rotation: 0 },
      { instanceId: 'td-lamp-1', catalogId: 'architectural-floor-lamp', xM: 4.25, yM: 0.75, rotation: 0 },
      { instanceId: 'td-shelf-1', catalogId: 'bookshelf-wall', xM: 6.8, yM: 1.5, rotation: 90 },
    ],
  },
  {
    id: 'kyoto-minimalist-bedroom',
    nameEn: 'Kyoto Minimalist Bedroom',
    nameVi: 'Phòng Ngủ Tối Giản Kyoto',
    subtitleEn: '5.4 × 4.6m — Quiet timber sanctuary with acoustic platform plinth',
    subtitleVi: '5.4 × 4.6m — Không gian nghỉ dưỡng gỗ Tần Bì thanh tịnh kiểu Nhật',
    dimensions: { widthM: 5.4, depthM: 4.6 },
    defaultWoodId: 'japanese-ash',
    defaultFabricId: 'ivory-boucle',
    items: [
      { instanceId: 'ky-rug-1', catalogId: 'boucle-rug', xM: 1.2, yM: 0.7, rotation: 0 },
      { instanceId: 'ky-bed-1', catalogId: 'king-platform-bed', xM: 1.6, yM: 0.3, rotation: 0 },
      { instanceId: 'ky-lamp-1', catalogId: 'architectural-floor-lamp', xM: 0.5, yM: 0.45, rotation: 0 },
      { instanceId: 'ky-chair-1', catalogId: 'lounge-armchair', xM: 4.35, yM: 2.65, rotation: 270 },
      { instanceId: 'ky-cred-1', catalogId: 'fluted-credenza', xM: 1.65, yM: 3.95, rotation: 0 },
    ],
  },
  {
    id: 'nordic-executive-study',
    nameEn: 'Nordic Executive Study',
    nameVi: 'Phòng Làm Việc Giám Đốc Bắc Âu',
    subtitleEn: '5.6 × 4.4m — Danish white oak architectural library & quiet reading nook',
    subtitleVi: '5.6 × 4.4m — Thư viện gỗ Sồi Đan Mạch và góc đọc sách riêng tư',
    dimensions: { widthM: 5.6, depthM: 4.4 },
    defaultWoodId: 'danish-white-oak',
    defaultFabricId: 'cognac-saddle-leather',
    items: [
      { instanceId: 'ns-rug-1', catalogId: 'boucle-rug', xM: 1.3, yM: 1.15, rotation: 0 },
      { instanceId: 'ns-shelf-1', catalogId: 'bookshelf-wall', xM: 1.6, yM: 0.2, rotation: 0 },
      { instanceId: 'ns-desk-1', catalogId: 'workspace-desk', xM: 2.0, yM: 1.5, rotation: 0 },
      { instanceId: 'ns-chair-1', catalogId: 'lounge-armchair', xM: 0.45, yM: 2.8, rotation: 90 },
      { instanceId: 'ns-lamp-1', catalogId: 'architectural-floor-lamp', xM: 4.45, yM: 1.6, rotation: 0 },
      { instanceId: 'ns-cred-1', catalogId: 'fluted-credenza', xM: 2.45, yM: 3.7, rotation: 0 },
    ],
  },
] as const;

export function getPresetById(id: ArchitecturalPreset['id']): ArchitecturalPreset {
  return ARCHITECTURAL_PRESETS.find((p) => p.id === id) ?? ARCHITECTURAL_PRESETS[0]!;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Exports a self-contained architectural blueprint SVG document with metric grid,
 * room dimensions, title block, and safely XML-escaped furniture labels.
 */
export function exportFloorplanSvg(options: {
  title: string;
  room: RoomDimensions;
  items: readonly PlacedFurniture[];
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  metrics: RoomMetrics;
}): string {
  const { title, room, items, woodId, fabricId, metrics } = options;
  const safeRoom = clampRoomDimensions(room);
  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);

  const scale = 100; // 100px per meter
  const padLeft = 72;
  const padTop = 76;
  const padRight = 64;
  const padBottom = 112;

  const roomPxW = Math.round(safeRoom.widthM * scale);
  const roomPxH = Math.round(safeRoom.depthM * scale);
  const svgW = padLeft + roomPxW + padRight;
  const svgH = padTop + roomPxH + padBottom;

  const orderedItems = [...items].sort((a, b) => {
    const aRug = getFurnitureById(a.catalogId).isRug ? 0 : 1;
    const bRug = getFurnitureById(b.catalogId).isRug ? 0 : 1;
    return aRug - bRug;
  });

  const gridLines: string[] = [];
  for (let x = 0; x <= safeRoom.widthM + 0.001; x += 0.5) {
    const px = padLeft + Math.round(x * scale);
    const major = Math.abs(x - Math.round(x)) < 0.01;
    gridLines.push(
      `<line x1="${px}" y1="${padTop}" x2="${px}" y2="${padTop + roomPxH}" stroke="${major ? '#c8bfb2' : '#e5ddd2'}" stroke-width="${major ? 1 : 0.6}" />`
    );
  }
  for (let y = 0; y <= safeRoom.depthM + 0.001; y += 0.5) {
    const py = padTop + Math.round(y * scale);
    const major = Math.abs(y - Math.round(y)) < 0.01;
    gridLines.push(
      `<line x1="${padLeft}" y1="${py}" x2="${padLeft + roomPxW}" y2="${py}" stroke="${major ? '#c8bfb2' : '#e5ddd2'}" stroke-width="${major ? 1 : 0.6}" />`
    );
  }

  const itemRects = orderedItems.map((placed) => {
    const def = getFurnitureById(placed.catalogId);
    const box = getItemBoundingBox(placed);
    const px = padLeft + box.x * scale;
    const py = padTop + box.y * scale;
    const pw = box.width * scale;
    const ph = box.depth * scale;
    const fill = def.materialProfile === 'wood-only' ? wood.cadFillHex : fabric.cadFillHex;
    const stroke = def.isRug ? fabric.cadStrokeHex : wood.cadStrokeHex;
    const dash = def.isRug ? ' stroke-dasharray="6 4"' : '';

    return [
      `<g>`,
      `<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" rx="3" fill="${fill}" fill-opacity="${def.isRug ? '0.45' : '0.92'}" stroke="${stroke}" stroke-width="1.6"${dash}/>`,
      `<text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 - 4).toFixed(1)}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="600" fill="#1c1917">${escapeXml(def.shortLabelEn)}</text>`,
      `<text x="${(px + pw / 2).toFixed(1)}" y="${(py + ph / 2 + 10).toFixed(1)}" text-anchor="middle" font-family="monospace" font-size="9" fill="#5c554c">${box.width.toFixed(2)}x${box.depth.toFixed(2)}m (${def.sku})</text>`,
      `</g>`,
    ].join('');
  });

  const safeTitle = escapeXml(title.trim() || 'Nordic Atelier Floorplan');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">`,
    `<rect width="${svgW}" height="${svgH}" fill="#f6f3ee"/>`,
    `<text x="${padLeft}" y="34" font-family="Georgia, serif" font-size="22" font-weight="600" fill="#1c1917">NORDIC ATELIER — ${safeTitle}</text>`,
    `<text x="${padLeft}" y="54" font-family="monospace" font-size="11" fill="#5c554c">AREA ${metrics.areaM2.toFixed(2)} m2 | CIRCULATION ${metrics.circulationRatioPct.toFixed(1)}% | FINISH: ${escapeXml(wood.nameEn)} / ${escapeXml(fabric.nameEn)}</text>`,
    `<rect x="${padLeft}" y="${padTop}" width="${roomPxW}" height="${roomPxH}" fill="#fffdf9" stroke="#1c1917" stroke-width="3.5"/>`,
    ...gridLines,
    ...itemRects,
    `<line x1="${padLeft}" y1="${padTop + roomPxH + 22}" x2="${padLeft + roomPxW}" y2="${padTop + roomPxH + 22}" stroke="#7c5335" stroke-width="1.2"/>`,
    `<text x="${padLeft + roomPxW / 2}" y="${padTop + roomPxH + 38}" text-anchor="middle" font-family="monospace" font-size="11" fill="#1c1917">${(safeRoom.widthM * 1000).toFixed(0)} mm (${safeRoom.widthM.toFixed(2)} m)</text>`,
    `<text x="${padLeft}" y="${svgH - 24}" font-family="monospace" font-size="10" fill="#5c554c">SCALE 1:100 | 1 GRID SQUARE = 500 mm | ITEMS: ${items.length} | CATALOG COUNT: ${FURNITURE_CATALOG.length} | GENERATED BY NORDIC ATELIER</text>`,
    '</svg>',
  ].join('\n');
}
