import { describe, expect, it } from 'vitest';
import { FURNITURE_CATALOG, getFurnitureById } from '../catalog';
import {
  computeCombinedLeadWeeks,
  computeMaterialMultiplier,
  FABRIC_FINISHES,
  getFabricFinish,
  getWoodFinish,
  WOOD_FINISHES,
} from '../materials';
import {
  buildBomFromPlacedRoom,
  calculateBomSummary,
  computeUnitPriceVnd,
  convertVndToUsd,
  exportBomToUtf8Csv,
  formatCurrency,
  makeBomEntryKey,
  VND_PER_USD,
} from '../pricing';
import { buildQrPathData, buildQrSvgDocument } from '../qrSvg';
import {
  analyzeRoomLayout,
  ARCHITECTURAL_PRESETS,
  clampAllItemsToRoom,
  clampItemToRoom,
  clampRoomDimensions,
  computeAabbOverlap,
  computeEdgeClearance,
  exportFloorplanSvg,
  findAutoPlacePosition,
  getEffectiveSize,
  getItemBoundingBox,
  MIN_WALKWAY_CLEARANCE_M,
  nudgeItem,
  rotateItem90,
  snapToGrid,
  type PlacedFurniture,
} from '../roomPlanner';
import {
  buildVietQrEmvPayload,
  crc16CcittFalse,
  formatTransferMemo,
  VIETQR_BANK_INFO,
} from '../vietqr';

describe('Room Planner — Dimensions, Area & Circulation Math', () => {
  it('clamps room dimensions strictly within 3.0–9.0m width and 3.0–8.0m depth', () => {
    expect(clampRoomDimensions({ widthM: 1.5, depthM: 2.2 })).toEqual({ widthM: 3.0, depthM: 3.0 });
    expect(clampRoomDimensions({ widthM: 12.4, depthM: 9.8 })).toEqual({ widthM: 9.0, depthM: 8.0 });
    expect(clampRoomDimensions({ widthM: 6.45, depthM: 4.85 })).toEqual({ widthM: 6.45, depthM: 4.85 });
  });

  it('computes exact m² floor area, solid footprint, and circulation ratio', () => {
    const items: PlacedFurniture[] = [
      { instanceId: 's1', catalogId: 'l-shaped-linen-sofa', xM: 0.5, yM: 0.5, rotation: 0 }, // 2.8 x 1.75 = 4.90 m²
      { instanceId: 'r1', catalogId: 'boucle-rug', xM: 1.0, yM: 1.0, rotation: 0 }, // 3.0 x 2.2 = 6.60 m² (floor layer)
    ];
    const metrics = analyzeRoomLayout({ widthM: 6.0, depthM: 5.0 }, items);
    expect(metrics.areaM2).toBe(30);
    expect(metrics.solidFootprintM2).toBe(4.9);
    expect(metrics.rugFootprintM2).toBe(6.6);
    expect(metrics.freeAreaM2).toBe(25.1);
    expect(metrics.circulationRatioPct).toBeCloseTo(83.67, 1);
    expect(metrics.circulationStatus).toBe('optimal');
  });

  it('flags room as congested when solid footprint exceeds 55% of room area', () => {
    const items: PlacedFurniture[] = [
      { instanceId: 'b1', catalogId: 'king-platform-bed', xM: 0.0, yM: 0.0, rotation: 0 }, // 4.30 m²
      { instanceId: 's1', catalogId: 'l-shaped-linen-sofa', xM: 0.0, yM: 2.1, rotation: 0 }, // 4.90 m² (total 9.20 on 3x4=12m² -> free 23.3%)
    ];
    const metrics = analyzeRoomLayout({ widthM: 3.0, depthM: 4.0 }, items);
    expect(metrics.circulationRatioPct).toBeLessThan(45);
    expect(metrics.circulationStatus).toBe('congested');
  });

  it('snaps coordinates cleanly to 5cm architectural grid', () => {
    expect(snapToGrid(1.23)).toBe(1.25);
    expect(snapToGrid(1.21)).toBe(1.2);
    expect(snapToGrid(0.02)).toBe(0);
  });
});

describe('Room Planner — Bounding-Box Collision, Clearance & Clamping', () => {
  it('detects solid AABB overlap collisions accurately and computes overlap area', () => {
    const sofa: PlacedFurniture = {
      instanceId: 'a',
      catalogId: 'l-shaped-linen-sofa',
      xM: 1.0,
      yM: 1.0,
      rotation: 0,
    };
    const coffee: PlacedFurniture = {
      instanceId: 'b',
      catalogId: 'marble-coffee-table',
      xM: 2.0,
      yM: 2.25, // overlaps sofa bottom (2.75) by 0.50m along depth, width 1.30m
      rotation: 0,
    };
    const metrics = analyzeRoomLayout({ widthM: 7.0, depthM: 5.0 }, [sofa, coffee]);
    expect(metrics.collisions).toHaveLength(1);
    expect(metrics.collisions[0]?.overlapAreaM2).toBeCloseTo(0.65, 2);
    expect(metrics.collidingInstanceIds).toEqual(expect.arrayContaining(['a', 'b']));
    expect(metrics.circulationStatus).toBe('congested');
  });

  it('does NOT report a collision when furniture sits on top of a floor-layer Bouclé Rug', () => {
    const items: PlacedFurniture[] = [
      { instanceId: 'rug', catalogId: 'boucle-rug', xM: 1.0, yM: 1.0, rotation: 0 },
      { instanceId: 'sofa', catalogId: 'l-shaped-linen-sofa', xM: 1.2, yM: 1.1, rotation: 0 },
    ];
    const metrics = analyzeRoomLayout({ widthM: 7.0, depthM: 5.0 }, items);
    expect(metrics.collisions).toHaveLength(0);
    expect(metrics.clearanceWarnings).toHaveLength(0);
  });

  it('triggers walkway clearance warning when solid items are closer than 60cm', () => {
    const desk: PlacedFurniture = {
      instanceId: 'desk',
      catalogId: 'workspace-desk', // 1.60 x 0.75
      xM: 1.0,
      yM: 1.0,
      rotation: 0,
    };
    const chair: PlacedFurniture = {
      instanceId: 'chair',
      catalogId: 'lounge-armchair', // 0.85 x 0.85
      xM: 1.0,
      yM: 2.15, // gap = 2.15 - 1.75 = 0.40m < 0.60m
      rotation: 0,
    };
    const metrics = analyzeRoomLayout({ widthM: 6.0, depthM: 5.0 }, [desk, chair]);
    expect(metrics.collisions).toHaveLength(0);
    expect(metrics.clearanceWarnings).toHaveLength(1);
    expect(metrics.clearanceWarnings[0]?.gapM).toBeCloseTo(0.4, 2);
    expect(metrics.tightInstanceIds).toEqual(expect.arrayContaining(['desk', 'chair']));
  });

  it('passes walkway check when gap is >= 60cm', () => {
    const desk: PlacedFurniture = {
      instanceId: 'desk',
      catalogId: 'workspace-desk',
      xM: 1.0,
      yM: 1.0,
      rotation: 0,
    };
    const chair: PlacedFurniture = {
      instanceId: 'chair',
      catalogId: 'lounge-armchair',
      xM: 1.0,
      yM: 1.75 + MIN_WALKWAY_CLEARANCE_M, // exact 0.60m
      rotation: 0,
    };
    const metrics = analyzeRoomLayout({ widthM: 6.0, depthM: 5.0 }, [desk, chair]);
    expect(metrics.collisions).toHaveLength(0);
    expect(metrics.clearanceWarnings).toHaveLength(0);
  });

  it('treats exact touching edges (zero overlap) as non-overlapping with 0m clearance', () => {
    const a = getItemBoundingBox({
      instanceId: 'a',
      catalogId: 'lounge-armchair',
      xM: 1.0,
      yM: 1.0,
      rotation: 0,
    });
    const b = getItemBoundingBox({
      instanceId: 'b',
      catalogId: 'lounge-armchair',
      xM: 1.85,
      yM: 1.0,
      rotation: 0,
    });
    expect(computeAabbOverlap(a, b)).toBeNull();
    expect(computeEdgeClearance(a, b).gapM).toBe(0);
  });

  it('clamps furniture strictly inside room walls on negative or oversized coordinates', () => {
    const room = { widthM: 5.0, depthM: 4.0 };
    const neg = clampItemToRoom(
      { instanceId: 'i1', catalogId: 'fluted-credenza', xM: -1.4, yM: -0.5, rotation: 0 },
      room
    );
    expect(neg.xM).toBe(0);
    expect(neg.yM).toBe(0);

    const over = clampItemToRoom(
      { instanceId: 'i2', catalogId: 'fluted-credenza', xM: 9.0, yM: 8.0, rotation: 0 },
      room
    );
    expect(over.xM).toBe(3.0); // 5.0 - 2.0
    expect(over.yM).toBe(3.52); // 4.0 - 0.48
  });

  it('re-clamps all placed items inside walls when room dimensions shrink', () => {
    const placed: PlacedFurniture[] = [
      { instanceId: 'p1', catalogId: 'bookshelf-wall', xM: 5.0, yM: 4.5, rotation: 0 },
    ];
    const shrunk = clampAllItemsToRoom(placed, { widthM: 4.0, depthM: 3.5 });
    expect(shrunk[0]?.xM).toBe(1.6); // 4.0 - 2.4
    expect(shrunk[0]?.yM).toBe(3.12); // 3.5 - 0.38
  });

  it('nudges items smoothly and respects wall boundaries', () => {
    const room = { widthM: 5.0, depthM: 4.0 };
    const start: PlacedFurniture = {
      instanceId: 'n1',
      catalogId: 'architectural-floor-lamp',
      xM: 0.1,
      yM: 0.2,
      rotation: 0,
    };
    const nudgedRight = nudgeItem(start, 0.25, 0.15, room);
    expect(nudgedRight.xM).toBe(0.35);
    expect(nudgedRight.yM).toBe(0.35);

    const nudgedLeftPastWall = nudgeItem(start, -0.5, 0, room);
    expect(nudgedLeftPastWall.xM).toBe(0);
  });
});

describe('Room Planner — 90° Rotation Geometry, Auto-Placement & Presets', () => {
  it('swaps effective width and depth at 90° and 270° and restores at 180° and 0°', () => {
    expect(getEffectiveSize('solid-oak-dining-table', 0)).toEqual({ widthM: 2.2, depthM: 1.0 });
    expect(getEffectiveSize('solid-oak-dining-table', 90)).toEqual({ widthM: 1.0, depthM: 2.2 });
    expect(getEffectiveSize('solid-oak-dining-table', 180)).toEqual({ widthM: 2.2, depthM: 1.0 });
    expect(getEffectiveSize('solid-oak-dining-table', 270)).toEqual({ widthM: 1.0, depthM: 2.2 });
  });

  it('cycles rotation 0 -> 90 -> 180 -> 270 -> 0 while clamping inside room boundaries', () => {
    const room = { widthM: 5.0, depthM: 4.0 };
    let item: PlacedFurniture = {
      instanceId: 'rot1',
      catalogId: 'fluted-credenza', // 2.00 x 0.48
      xM: 2.8,
      yM: 3.4,
      rotation: 0,
    };

    item = rotateItem90(item, room);
    expect(item.rotation).toBe(90);
    const box90 = getItemBoundingBox(item);
    expect(box90.width).toBe(0.48);
    expect(box90.depth).toBe(2.0);
    expect(box90.right).toBeLessThanOrEqual(room.widthM);
    expect(box90.bottom).toBeLessThanOrEqual(room.depthM);

    item = rotateItem90(item, room);
    expect(item.rotation).toBe(180);
    item = rotateItem90(item, room);
    expect(item.rotation).toBe(270);
    item = rotateItem90(item, room);
    expect(item.rotation).toBe(0);
  });

  it('validates all 3 architectural presets have zero collisions and zero <60cm walkway warnings', () => {
    expect(ARCHITECTURAL_PRESETS).toHaveLength(3);
    for (const preset of ARCHITECTURAL_PRESETS) {
      const metrics = analyzeRoomLayout(preset.dimensions, preset.items);
      expect(metrics.collisions, `Preset ${preset.id} collisions`).toHaveLength(0);
      expect(metrics.clearanceWarnings, `Preset ${preset.id} clearance warnings`).toHaveLength(0);
      expect(metrics.circulationRatioPct).toBeGreaterThanOrEqual(60);
      for (const item of preset.items) {
        const box = getItemBoundingBox(item);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(preset.dimensions.widthM + 0.001);
        expect(box.bottom).toBeLessThanOrEqual(preset.dimensions.depthM + 0.001);
      }
    }
  });

  it('auto-places new furniture into a clean non-colliding open spot when space exists', () => {
    const room = { widthM: 7.0, depthM: 5.0 };
    const existing: PlacedFurniture[] = [
      { instanceId: 's1', catalogId: 'l-shaped-linen-sofa', xM: 0.25, yM: 0.25, rotation: 0 },
    ];
    const pos = findAutoPlacePosition('lounge-armchair', room, existing);
    const placed: PlacedFurniture = {
      instanceId: 'c1',
      catalogId: 'lounge-armchair',
      xM: pos.xM,
      yM: pos.yM,
      rotation: 0,
    };
    const metrics = analyzeRoomLayout(room, [...existing, placed]);
    expect(metrics.collisions).toHaveLength(0);
    expect(metrics.clearanceWarnings).toHaveLength(0);
  });

  it('catalog contains all 10 bespoke furniture pieces with positive dimensions and base prices', () => {
    expect(FURNITURE_CATALOG).toHaveLength(10);
    for (const item of FURNITURE_CATALOG) {
      expect(item.widthM).toBeGreaterThan(0);
      expect(item.depthM).toBeGreaterThan(0);
      expect(item.basePriceVnd).toBeGreaterThan(0);
      expect(getFurnitureById(item.id).sku).toBe(item.sku);
    }
  });
});

describe('Material Finish Pricing, BOM Calculation & Export Engines', () => {
  it('provides 3 wood finishes and 3 fabric finishes with accurate pricing multipliers', () => {
    expect(WOOD_FINISHES).toHaveLength(3);
    expect(FABRIC_FINISHES).toHaveLength(3);
    expect(getWoodFinish('danish-white-oak').multiplier).toBe(1.0);
    expect(getWoodFinish('japanese-ash').multiplier).toBe(1.08);
    expect(getWoodFinish('smoked-walnut').multiplier).toBe(1.18);
    expect(getFabricFinish('belgian-oat-linen').multiplier).toBe(1.0);
    expect(getFabricFinish('ivory-boucle').multiplier).toBe(1.12);
    expect(getFabricFinish('cognac-saddle-leather').multiplier).toBe(1.28);
  });

  it('computes material multiplier per piece composition profile', () => {
    expect(computeMaterialMultiplier('smoked-walnut', 'cognac-saddle-leather', 'wood-only')).toBe(
      1.18
    );
    expect(computeMaterialMultiplier('smoked-walnut', 'cognac-saddle-leather', 'fabric-only')).toBe(
      1.28
    );
    expect(
      computeMaterialMultiplier('smoked-walnut', 'ivory-boucle', 'wood-and-fabric')
    ).toBeCloseTo(1.3216, 4);
    expect(computeCombinedLeadWeeks('danish-white-oak', 'cognac-saddle-leather')).toBe(6);
  });

  it('adjusts piece unit price by selected Wood & Fabric finish and converts VND to USD', () => {
    const oakLinenSofa = computeUnitPriceVnd(
      'l-shaped-linen-sofa',
      'danish-white-oak',
      'belgian-oat-linen'
    );
    const walnutLeatherSofa = computeUnitPriceVnd(
      'l-shaped-linen-sofa',
      'smoked-walnut',
      'cognac-saddle-leather'
    );
    expect(oakLinenSofa).toBe(68_500_000);
    expect(walnutLeatherSofa).toBeGreaterThan(oakLinenSofa);
    expect(convertVndToUsd(VND_PER_USD * 100)).toBe(100);
    expect(formatCurrency(25_400_000, 'USD', 'en')).toBe('$1,000');
    expect(formatCurrency(25_400_000, 'VND', 'en')).toBe('25,400,000 VNĐ');
  });

  it('aggregates room layout items into BOM lines with 6% installation, 8% VAT, and 30% deposit', () => {
    const placed: PlacedFurniture[] = [
      { instanceId: 'a1', catalogId: 'lounge-armchair', xM: 0.5, yM: 0.5, rotation: 0 },
      { instanceId: 'a2', catalogId: 'lounge-armchair', xM: 2.5, yM: 0.5, rotation: 0 },
      { instanceId: 'd1', catalogId: 'solid-oak-dining-table', xM: 1.0, yM: 2.5, rotation: 0 },
    ];
    const entries = buildBomFromPlacedRoom(placed, 'danish-white-oak', 'belgian-oat-linen');
    expect(entries).toHaveLength(2);
    const summary = calculateBomSummary(entries);
    expect(summary.totalUnits).toBe(3);
    expect(summary.subtotalVnd).toBe(21_500_000 * 2 + 46_000_000); // 89,000,000
    expect(summary.installationFeeVnd).toBe(5_300_000); // round100k(5,340,000)
    expect(summary.vatVnd).toBe(7_500_000); // round100k((89M + 5.3M)*0.08 = 7,544,000)
    expect(summary.grandTotalVnd).toBe(89_000_000 + 5_300_000 + 7_500_000);
    expect(summary.depositVnd).toBe(30_500_000); // round100k(101.8M * 0.3 = 30,540,000)
  });

  it('handles empty BOM cart cleanly with zeroed totals', () => {
    const summary = calculateBomSummary([]);
    expect(summary.totalUnits).toBe(0);
    expect(summary.subtotalVnd).toBe(0);
    expect(summary.grandTotalVnd).toBe(0);
    expect(summary.depositVnd).toBe(0);
  });

  it('exports BOM CSV starting with UTF-8 BOM (\\uFEFF) and valid RFC 4180 escaping', () => {
    const summary = calculateBomSummary([
      {
        key: makeBomEntryKey('fluted-credenza', 'smoked-walnut', 'belgian-oat-linen'),
        catalogId: 'fluted-credenza',
        woodId: 'smoked-walnut',
        fabricId: 'belgian-oat-linen',
        quantity: 2,
      },
    ]);
    const csv = exportBomToUtf8Csv({
      proposalCode: 'NA-2026-88',
      projectTitle: 'Thao Dien, Penthouse "A"',
      summary,
      lang: 'vi',
    });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('NA-STR-04');
    expect(csv).toContain('Tủ Kệ Nan Gỗ Nguyên Khối');
    expect(csv).toContain('"Thao Dien, Penthouse ""A"" — Lắp đặt kiến trúc (6%)"');
    expect(csv).toContain('DEPOSIT-30');
  });

  it('exports self-contained SVG floorplan blueprint and safely XML-escapes titles', () => {
    const preset = ARCHITECTURAL_PRESETS[0]!;
    const metrics = analyzeRoomLayout(preset.dimensions, preset.items);
    const svg = exportFloorplanSvg({
      title: 'Villa <script>alert(1)</script> & Loft',
      room: preset.dimensions,
      items: preset.items,
      woodId: preset.defaultWoodId,
      fabricId: preset.defaultFabricId,
      metrics,
    });
    expect(svg.startsWith('<?xml version="1.0"')).toBe(true);
    expect(svg).toContain('<svg ');
    expect(svg).toContain('NA-LIV-01');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Loft');
  });
});

describe('VietQR EMVCo NAPAS 247 & Offline QR SVG Engine', () => {
  it('computes standard CRC-16/CCITT-FALSE check value for "123456789"', () => {
    expect(crc16CcittFalse('123456789')).toBe('29B1');
  });

  it('builds valid Techcombank VietQR payload with exact BIN, account, amount & valid CRC', () => {
    const payload = buildVietQrEmvPayload(30_500_000, 'NA-2026-09');
    expect(payload).toContain(VIETQR_BANK_INFO.bankBin);
    expect(payload).toContain(VIETQR_BANK_INFO.accountNumber);
    expect(payload).toContain('A000000727');
    expect(payload).toContain('QRIBFTTA');
    expect(payload).toContain('540830500000');
    expect(payload).toContain('NORDIC NA-2026-09');
    const body = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(crc16CcittFalse(body)).toBe(crc);
  });

  it('sanitizes transfer memo to uppercase ASCII <= 40 chars', () => {
    expect(formatTransferMemo('na#2026/phòng khách!!')).toBe('NORDIC NA2026PHNG KHCH');
  });

  it('renders offline QR SVG matrix path and standalone SVG without innerHTML', () => {
    const payload = buildVietQrEmvPayload(15_000_000, 'NA-TEST');
    const matrix = buildQrPathData(payload);
    expect(matrix.moduleCount).toBeGreaterThanOrEqual(21);
    expect(matrix.pathData.startsWith('M')).toBe(true);
    const doc = buildQrSvgDocument(payload);
    expect(doc).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(doc).toContain('<path d="M');
  });
});
