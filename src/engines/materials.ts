export type WoodFinishId = 'smoked-walnut' | 'danish-white-oak' | 'japanese-ash';
export type FabricFinishId = 'belgian-oat-linen' | 'ivory-boucle' | 'cognac-saddle-leather';
export type MaterialProfile = 'wood-only' | 'fabric-only' | 'wood-and-fabric';

export interface WoodFinish {
  id: WoodFinishId;
  code: string;
  nameEn: string;
  nameVi: string;
  originEn: string;
  originVi: string;
  finishNoteEn: string;
  finishNoteVi: string;
  vocRating: string;
  leadWeeks: number;
  multiplier: number;
  swatchHex: string;
  grainHex: string;
  cadFillHex: string;
  cadStrokeHex: string;
}

export interface FabricFinish {
  id: FabricFinishId;
  code: string;
  nameEn: string;
  nameVi: string;
  compositionEn: string;
  compositionVi: string;
  martindaleEn: string;
  martindaleVi: string;
  leadWeeks: number;
  multiplier: number;
  swatchHex: string;
  weaveHex: string;
  cadFillHex: string;
  cadStrokeHex: string;
}

export const WOOD_FINISHES: readonly WoodFinish[] = [
  {
    id: 'danish-white-oak',
    code: 'WD-OAK-01',
    nameEn: 'Danish White Oak',
    nameVi: 'Gỗ Sồi Trắng Đan Mạch',
    originEn: 'FSC Kiln-Dried European Oak',
    originVi: 'Gỗ Sồi Châu Âu Sấy Lò Chuẩn FSC',
    finishNoteEn: 'Traditional lye & natural white oil',
    finishNoteVi: 'Xử lý kiềm trắng & dầu lau tự nhiên',
    vocRating: '0 g/L VOC',
    leadWeeks: 4,
    multiplier: 1.0,
    swatchHex: '#c9b18f',
    grainHex: '#a98e68',
    cadFillHex: '#dfceb4',
    cadStrokeHex: '#8d7350',
  },
  {
    id: 'japanese-ash',
    code: 'WD-ASH-02',
    nameEn: 'Japanese Ash',
    nameVi: 'Gỗ Tần Bì Hokkaido',
    originEn: 'Hokkaido Tamo Ash Quarter-Sawn',
    originVi: 'Gỗ Tần Bì Tamo Xẻ Xuyên Tâm Nhật Bản',
    finishNoteEn: 'Hand-rubbed clear beeswax satin',
    finishNoteVi: 'Đánh sáp ong mờ thủ công tinh khiết',
    vocRating: '0 g/L VOC',
    leadWeeks: 5,
    multiplier: 1.08,
    swatchHex: '#dfd1b6',
    grainHex: '#bfa982',
    cadFillHex: '#ebe1cc',
    cadStrokeHex: '#9c8663',
  },
  {
    id: 'smoked-walnut',
    code: 'WD-WAL-03',
    nameEn: 'Smoked Walnut',
    nameVi: 'Gỗ Óc Chó Hun Khói',
    originEn: 'FAS American Black Walnut',
    originVi: 'Gỗ Óc Chó Đen Bắc Mỹ Hạng FAS',
    finishNoteEn: 'Ammonia-fumed matte tung oil',
    finishNoteVi: 'Hun khói tự nhiên & dầu trẩu mờ sâu',
    vocRating: '0 g/L VOC',
    leadWeeks: 6,
    multiplier: 1.18,
    swatchHex: '#593d2b',
    grainHex: '#3c271a',
    cadFillHex: '#826149',
    cadStrokeHex: '#432d1f',
  },
] as const;

export const FABRIC_FINISHES: readonly FabricFinish[] = [
  {
    id: 'belgian-oat-linen',
    code: 'TX-LIN-01',
    nameEn: 'Belgian Oat Linen',
    nameVi: 'Vải Lanh Yến Mạch Bỉ',
    compositionEn: '100% Stonewashed Belgian Flax, 540 gsm',
    compositionVi: '100% Sợi Lanh Bỉ Giặt Đá, 540 gsm',
    martindaleEn: '65,000 Martindale cycles',
    martindaleVi: 'Độ bền ma sát 65.000 vòng',
    leadWeeks: 4,
    multiplier: 1.0,
    swatchHex: '#ded6c7',
    weaveHex: '#c2b7a4',
    cadFillHex: '#e7e0d3',
    cadStrokeHex: '#9d9381',
  },
  {
    id: 'ivory-boucle',
    code: 'TX-BOU-02',
    nameEn: 'Ivory Bouclé',
    nameVi: 'Vải Dệt Bouclé Ngà Voi',
    compositionEn: '70% Alpaca-Wool Blend, 30% Cotton, 680 gsm',
    compositionVi: '70% Len Alpaca Tự Nhiên, 30% Cotton, 680 gsm',
    martindaleEn: '85,000 Martindale cycles',
    martindaleVi: 'Độ bền ma sát 85.000 vòng',
    leadWeeks: 5,
    multiplier: 1.12,
    swatchHex: '#f1ede4',
    weaveHex: '#d5cdc0',
    cadFillHex: '#f5f1e9',
    cadStrokeHex: '#b2a898',
  },
  {
    id: 'cognac-saddle-leather',
    code: 'TX-LEA-03',
    nameEn: 'Cognac Saddle Leather',
    nameVi: 'Da Bò Thảo Mộc Cognac',
    compositionEn: 'Full-Grain Vegetable-Tanned Aniline, 1.8mm',
    compositionVi: 'Da Bò Nguyên Tấm Thuộc Thảo Mộc, dày 1.8mm',
    martindaleEn: 'Heirloom Patina Grade A+',
    martindaleVi: 'Chuẩn Patina Di Sản Hạng A+',
    leadWeeks: 6,
    multiplier: 1.28,
    swatchHex: '#985530',
    weaveHex: '#733d1f',
    cadFillHex: '#b6754e',
    cadStrokeHex: '#6c3a1d',
  },
] as const;

export const DEFAULT_WOOD_ID: WoodFinishId = 'smoked-walnut';
export const DEFAULT_FABRIC_ID: FabricFinishId = 'belgian-oat-linen';

export function getWoodFinish(id: WoodFinishId): WoodFinish {
  return WOOD_FINISHES.find((w) => w.id === id) ?? WOOD_FINISHES[0]!;
}

export function getFabricFinish(id: FabricFinishId): FabricFinish {
  return FABRIC_FINISHES.find((f) => f.id === id) ?? FABRIC_FINISHES[0]!;
}

export function computeMaterialMultiplier(
  woodId: WoodFinishId,
  fabricId: FabricFinishId,
  profile: MaterialProfile
): number {
  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);
  if (profile === 'wood-only') return wood.multiplier;
  if (profile === 'fabric-only') return fabric.multiplier;
  return Math.round(wood.multiplier * fabric.multiplier * 10000) / 10000;
}

export function computeCombinedLeadWeeks(woodId: WoodFinishId, fabricId: FabricFinishId): number {
  return Math.max(getWoodFinish(woodId).leadWeeks, getFabricFinish(fabricId).leadWeeks);
}
