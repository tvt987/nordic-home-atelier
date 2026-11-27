import type { MaterialProfile } from './materials';

export type FurnitureId =
  | 'l-shaped-linen-sofa'
  | 'solid-oak-dining-table'
  | 'lounge-armchair'
  | 'fluted-credenza'
  | 'king-platform-bed'
  | 'marble-coffee-table'
  | 'architectural-floor-lamp'
  | 'bookshelf-wall'
  | 'boucle-rug'
  | 'workspace-desk';

export type FurnitureCategory =
  | 'living'
  | 'dining'
  | 'bedroom'
  | 'storage'
  | 'lighting'
  | 'textile'
  | 'study';

export interface FurnitureCatalogItem {
  id: FurnitureId;
  sku: string;
  nameEn: string;
  nameVi: string;
  shortLabelEn: string;
  shortLabelVi: string;
  category: FurnitureCategory;
  widthM: number;
  depthM: number;
  heightM: number;
  basePriceVnd: number;
  materialProfile: MaterialProfile;
  isRug: boolean;
  craftNoteEn: string;
  craftNoteVi: string;
}

export const FURNITURE_CATALOG: readonly FurnitureCatalogItem[] = [
  {
    id: 'l-shaped-linen-sofa',
    sku: 'NA-LIV-01',
    nameEn: 'L-Shaped Linen Sofa',
    nameVi: 'Sofa Góc Chữ L Vải Lanh',
    shortLabelEn: 'L-Sofa',
    shortLabelVi: 'Sofa L',
    category: 'living',
    widthM: 2.8,
    depthM: 1.75,
    heightM: 0.74,
    basePriceVnd: 68_500_000,
    materialProfile: 'wood-and-fabric',
    isRug: false,
    craftNoteEn: 'Low architectural plinth, feather-wrapped high-resilience core',
    craftNoteVi: 'Đế gỗ thấp kiểu Nhật, đệm lông vũ tự nhiên bọc lõi đàn hồi cao',
  },
  {
    id: 'solid-oak-dining-table',
    sku: 'NA-DIN-02',
    nameEn: 'Solid Oak Dining Table',
    nameVi: 'Bàn Ăn Gỗ Nguyên Khối',
    shortLabelEn: 'Dining Table',
    shortLabelVi: 'Bàn Ăn',
    category: 'dining',
    widthM: 2.2,
    depthM: 1.0,
    heightM: 0.75,
    basePriceVnd: 46_000_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: '8-seat beveled slab with mortise-and-tenon Japanese joinery',
    craftNoteVi: 'Mặt gỗ 8 chỗ vát cạnh tinh tế, mộng gỗ Nhật không lộ đinh vít',
  },
  {
    id: 'lounge-armchair',
    sku: 'NA-LIV-03',
    nameEn: 'Lounge Armchair',
    nameVi: 'Ghế Thư Giãn Kiến Trúc',
    shortLabelEn: 'Armchair',
    shortLabelVi: 'Ghế Đơn',
    category: 'living',
    widthM: 0.85,
    depthM: 0.85,
    heightM: 0.72,
    basePriceVnd: 21_500_000,
    materialProfile: 'wood-and-fabric',
    isRug: false,
    craftNoteEn: 'Sculpted cantilevered frame inspired by Danish mid-century form',
    craftNoteVi: 'Khung gỗ uốn cong cảm hứng kiến trúc Bắc Âu giữa thế kỷ',
  },
  {
    id: 'fluted-credenza',
    sku: 'NA-STR-04',
    nameEn: 'Fluted Credenza',
    nameVi: 'Tủ Kệ Nan Gỗ Nguyên Khối',
    shortLabelEn: 'Credenza',
    shortLabelVi: 'Tủ Kệ',
    category: 'storage',
    widthM: 2.0,
    depthM: 0.48,
    heightM: 0.68,
    basePriceVnd: 34_800_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: 'Tambour sliding fluted doors with hidden acoustic cable chase',
    craftNoteVi: 'Cửa trượt nan dọc tiêu âm kèm hộc giấu dây kỹ thuật âm tường',
  },
  {
    id: 'king-platform-bed',
    sku: 'NA-BED-05',
    nameEn: 'King Platform Bed',
    nameVi: 'Giường Nền King Kiểu Nhật',
    shortLabelEn: 'King Bed',
    shortLabelVi: 'Giường King',
    category: 'bedroom',
    widthM: 2.15,
    depthM: 2.0,
    heightM: 0.88,
    basePriceVnd: 52_000_000,
    materialProfile: 'wood-and-fabric',
    isRug: false,
    craftNoteEn: 'Floating recessed timber plinth with upholstered acoustic headboard',
    craftNoteVi: 'Đế gỗ giật cấp tạo hiệu ứng lơ lửng kèm đầu giường bọc nệm tiêu âm',
  },
  {
    id: 'marble-coffee-table',
    sku: 'NA-LIV-06',
    nameEn: 'Marble Coffee Table',
    nameVi: 'Bàn Trà Đá Travertine',
    shortLabelEn: 'Coffee Table',
    shortLabelVi: 'Bàn Trà',
    category: 'living',
    widthM: 1.3,
    depthM: 0.75,
    heightM: 0.34,
    basePriceVnd: 24_200_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: 'Honed Italian Roman travertine monolith over timber cross-plinth',
    craftNoteVi: 'Đá Travertine La Mã mài mờ kết hợp chân đế gỗ chữ thập vững chãi',
  },
  {
    id: 'architectural-floor-lamp',
    sku: 'NA-LGT-07',
    nameEn: 'Architectural Floor Lamp',
    nameVi: 'Đèn Sàn Kiến Trúc Đồng Thau',
    shortLabelEn: 'Floor Lamp',
    shortLabelVi: 'Đèn Sàn',
    category: 'lighting',
    widthM: 0.45,
    depthM: 0.45,
    heightM: 1.62,
    basePriceVnd: 11_800_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: '2700K warm-dimming brushed brass arm with washi-diffused shade',
    craftNoteVi: 'Tay đồng thau xước ánh sáng ấm 2700K kết hợp chao giấy Washi',
  },
  {
    id: 'bookshelf-wall',
    sku: 'NA-STR-08',
    nameEn: 'Bookshelf Wall',
    nameVi: 'Hệ Tủ Sách Kiến Trúc',
    shortLabelEn: 'Bookshelf',
    shortLabelVi: 'Tủ Sách',
    category: 'storage',
    widthM: 2.4,
    depthM: 0.38,
    heightM: 2.25,
    basePriceVnd: 42_600_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: 'Modular floor-to-ceiling vertical library with concealed steel spine',
    craftNoteVi: 'Hệ kệ thư viện kịch trần cốt thép ẩn chịu lực tinh gọn',
  },
  {
    id: 'boucle-rug',
    sku: 'NA-TXT-09',
    nameEn: 'Bouclé Rug',
    nameVi: 'Thảm Dệt Thủ Công Bouclé',
    shortLabelEn: 'Bouclé Rug',
    shortLabelVi: 'Thảm Dệt',
    category: 'textile',
    widthM: 3.0,
    depthM: 2.2,
    heightM: 0.02,
    basePriceVnd: 16_500_000,
    materialProfile: 'fabric-only',
    isRug: true,
    craftNoteEn: 'Hand-loomed undyed New Zealand wool, floor acoustic absorption',
    craftNoteVi: 'Dệt tay từ len New Zealand không tẩy trắng, tăng tiêu âm mặt sàn',
  },
  {
    id: 'workspace-desk',
    sku: 'NA-STD-10',
    nameEn: 'Workspace Desk',
    nameVi: 'Bàn Làm Việc Kiến Trúc Sư',
    shortLabelEn: 'Work Desk',
    shortLabelVi: 'Bàn Studio',
    category: 'study',
    widthM: 1.6,
    depthM: 0.75,
    heightM: 0.74,
    basePriceVnd: 28_900_000,
    materialProfile: 'wood-only',
    isRug: false,
    craftNoteEn: 'Solid timber writing deck with flush leather cable tray & drawer',
    craftNoteVi: 'Mặt gỗ nguyên khối tích hợp khay cáp bọc da & ngăn kéo âm phẳng',
  },
] as const;

export function getFurnitureById(id: FurnitureId): FurnitureCatalogItem {
  const found = FURNITURE_CATALOG.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown furniture catalog id: ${String(id)}`);
  }
  return found;
}
