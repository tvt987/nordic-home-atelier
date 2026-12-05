namespace NordicAtelier.Domain.Catalog;

public sealed record FurnitureCatalogItem(
    string Id,
    string Sku,
    string NameEn,
    string NameVi,
    string Category,
    int WidthMm,
    int DepthMm,
    int HeightMm,
    int ClearanceMm,
    long BasePriceVnd,
    double EmbodiedCarbonKgCo2e,
    string MaterialProfile,
    bool IsRug
);

public sealed record WoodFinishOption(
    string Id,
    string Code,
    string NameEn,
    double Multiplier,
    int LeadWeeks
);

public sealed record FabricFinishOption(
    string Id,
    string Code,
    string NameEn,
    double Multiplier,
    int LeadWeeks
);

public sealed record SurfaceCategoryDefinition(
    string Id,
    string Code,
    string NameEn,
    double AreaFactor,
    double WeightScore
);

public sealed record SurfaceFinishOption(
    string Id,
    string SurfaceId,
    string Tier,
    string Sku,
    string NameEn,
    long CostPerM2Vnd,
    double EmbodiedCarbonKgPerM2,
    int LeadTimeWeeks,
    double DurabilityRating,
    double AestheticRating,
    string SwatchHex
);

public static class AtelierCatalog
{
    public const int DefaultCorridorClearanceMm = 800;
    public const long VndPerUsd = 25_400;
    public const long VndPerEur = 27_600;
    public const long VndPerDkk = 3_700;

    public static IReadOnlyList<FurnitureCatalogItem> Furniture { get; } =
    [
        new("l-shaped-linen-sofa", "NA-LIV-01", "L-Shaped Linen Sofa", "Sofa Góc Chữ L Vải Lanh", "living", 2800, 1750, 740, 800, 68_500_000, 94.0, "wood-and-fabric", false),
        new("solid-oak-dining-table", "NA-DIN-02", "Solid Oak Dining Table", "Bàn Ăn Gỗ Nguyên Khối", "dining", 2200, 1000, 750, 800, 46_000_000, 62.5, "wood-only", false),
        new("lounge-armchair", "NA-LIV-03", "Lounge Armchair", "Ghế Thư Giãn Kiến Trúc", "living", 850, 850, 720, 800, 21_500_000, 28.0, "wood-and-fabric", false),
        new("fluted-credenza", "NA-STR-04", "Fluted Credenza", "Tủ Kệ Nan Gỗ Nguyên Khối", "storage", 2000, 480, 680, 800, 34_800_000, 51.0, "wood-only", false),
        new("king-platform-bed", "NA-BED-05", "King Platform Bed", "Giường Nền King Kiểu Nhật", "bedroom", 2150, 2000, 880, 800, 52_000_000, 86.0, "wood-and-fabric", false),
        new("marble-coffee-table", "NA-LIV-06", "Marble Coffee Table", "Bàn Trà Đá Travertine", "living", 1300, 750, 340, 800, 24_200_000, 48.0, "wood-only", false),
        new("architectural-floor-lamp", "NA-LGT-07", "Architectural Floor Lamp", "Đèn Sàn Kiến Trúc Đồng Thau", "lighting", 450, 450, 1620, 800, 11_800_000, 12.4, "wood-only", false),
        new("bookshelf-wall", "NA-STR-08", "Bookshelf Wall", "Hệ Tủ Sách Kiến Trúc", "storage", 2400, 380, 2250, 800, 42_600_000, 68.5, "wood-only", false),
        new("boucle-rug", "NA-TXT-09", "Bouclé Rug", "Thảm Dệt Thủ Công Bouclé", "textile", 3000, 2200, 20, 0, 16_500_000, 24.0, "fabric-only", true),
        new("workspace-desk", "NA-STD-10", "Workspace Desk", "Bàn Làm Việc Kiến Trúc Sư", "study", 1600, 750, 740, 800, 28_900_000, 39.0, "wood-only", false),
    ];

    public static IReadOnlyList<WoodFinishOption> WoodFinishes { get; } =
    [
        new("danish-white-oak", "WD-OAK-01", "Danish White Oak", 1.00, 4),
        new("japanese-ash", "WD-ASH-02", "Japanese Ash", 1.08, 5),
        new("smoked-walnut", "WD-WAL-03", "Smoked Walnut", 1.18, 6),
    ];

    public static IReadOnlyList<FabricFinishOption> FabricFinishes { get; } =
    [
        new("belgian-oat-linen", "TX-LIN-01", "Belgian Oat Linen", 1.00, 4),
        new("ivory-boucle", "TX-BOU-02", "Ivory Bouclé", 1.12, 5),
        new("cognac-saddle-leather", "TX-LEA-03", "Cognac Saddle Leather", 1.28, 6),
    ];

    public static IReadOnlyList<SurfaceCategoryDefinition> SurfaceCategories { get; } =
    [
        new("flooring", "SRF-01", "Flooring", 1.00, 0.34),
        new("millwork", "SRF-02", "Millwork & Cabinetry", 0.42, 0.28),
        new("countertop", "SRF-03", "Countertop & Stone", 0.18, 0.18),
        new("acousticWall", "SRF-04", "Acoustic Wall Finish", 1.15, 0.20),
    ];

    public static IReadOnlyList<SurfaceFinishOption> SurfaceFinishes { get; } =
    [
        // Flooring
        new("floor-engineered-ash", "flooring", "essential", "FLR-T1-ASH", "Engineered Nordic Ash", 1_650_000, 11.5, 2, 7.4, 7.3, "#dfd3be"),
        new("floor-smoked-danish-oak", "flooring", "atelier", "FLR-T2-OAK", "Smoked Danish Oak", 2_950_000, 14.2, 4, 8.8, 8.9, "#9d7c59"),
        new("floor-chevron-walnut", "flooring", "collector", "FLR-T3-CHV", "Chevron Herringbone Walnut", 4_850_000, 18.6, 6, 9.5, 9.8, "#5c3f2c"),

        // Millwork
        new("mill-birch-linoleum", "millwork", "essential", "MLW-T1-BRC", "Matte Birch & Forbo Linoleum", 3_400_000, 16.0, 3, 7.6, 7.5, "#d7cab6"),
        new("mill-hokkaido-ash", "millwork", "atelier", "MLW-T2-ASH", "Quarter-Sawn Hokkaido Ash", 5_800_000, 19.4, 5, 8.9, 9.1, "#c8b291"),
        new("mill-fluted-fumed-oak", "millwork", "collector", "MLW-T3-OAK", "Fluted Solid Fumed Oak & Brass", 9_200_000, 25.8, 8, 9.7, 9.9, "#4f3a2b"),

        // Countertop
        new("stone-sintered", "countertop", "essential", "STN-T1-SNT", "Nordic Sintered Stone", 4_200_000, 34.0, 2, 8.5, 7.7, "#e7e1d6"),
        new("stone-roman-travertine", "countertop", "atelier", "STN-T2-TRV", "Honed Roman Travertine", 7_400_000, 26.5, 5, 8.6, 9.3, "#d7cab6"),
        new("stone-honed-calacatta", "countertop", "collector", "STN-T3-CAL", "Honed Calacatta Viola", 13_500_000, 41.0, 7, 9.1, 9.9, "#ede6de"),

        // Acoustic Wall
        new("wall-mineral-limewash", "acousticWall", "essential", "WAL-T1-LIM", "Mineral Limewash Plaster", 780_000, 4.2, 1, 7.5, 8.1, "#efe9df"),
        new("wall-hemp-microcement", "acousticWall", "atelier", "WAL-T2-MIC", "Hemp-Lime Acoustic Plaster", 1_650_000, 6.8, 3, 8.7, 9.0, "#ded5c5"),
        new("wall-acoustic-timber-slats", "acousticWall", "collector", "WAL-T3-SLT", "Acoustic Oak Slats & Wool Felt", 3_250_000, 10.4, 6, 9.4, 9.7, "#8f6e50"),
    ];

    private static readonly Dictionary<string, FurnitureCatalogItem> FurnitureById =
        Furniture.ToDictionary(x => x.Id, StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<string, WoodFinishOption> WoodById =
        WoodFinishes.ToDictionary(x => x.Id, StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<string, FabricFinishOption> FabricById =
        FabricFinishes.ToDictionary(x => x.Id, StringComparer.OrdinalIgnoreCase);

    private static readonly Dictionary<(string SurfaceId, string Tier), SurfaceFinishOption> SurfaceByKey =
        SurfaceFinishes.ToDictionary(x => (x.SurfaceId.ToLowerInvariant(), x.Tier.ToLowerInvariant()));

    public static bool TryGetFurniture(string id, out FurnitureCatalogItem? item) =>
        FurnitureById.TryGetValue(id, out item);

    public static bool TryGetWood(string id, out WoodFinishOption? wood) =>
        WoodById.TryGetValue(id, out wood);

    public static bool TryGetFabric(string id, out FabricFinishOption? fabric) =>
        FabricById.TryGetValue(id, out fabric);

    public static bool TryGetSurfaceOption(string surfaceId, string tier, out SurfaceFinishOption? option) =>
        SurfaceByKey.TryGetValue((surfaceId.ToLowerInvariant(), tier.ToLowerInvariant()), out option);
}
