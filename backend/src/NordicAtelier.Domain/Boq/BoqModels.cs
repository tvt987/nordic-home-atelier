namespace NordicAtelier.Domain.Boq;

public sealed record BoqFurnitureLineRequest(
    string CatalogId,
    string WoodFinishId,
    string FabricFinishId,
    int Quantity
);

public sealed record BoqSurfaceSelectionRequest(
    string Flooring = "atelier",
    string Millwork = "atelier",
    string Countertop = "atelier",
    string AcousticWall = "essential"
);

public sealed record BoqCalculationRequest(
    double RoomAreaM2,
    IReadOnlyList<BoqFurnitureLineRequest> FurnitureItems,
    BoqSurfaceSelectionRequest? Surfaces = null,
    long? TargetSurfaceBudgetVnd = null
);

public sealed record PricedFurnitureLine(
    string Sku,
    string CatalogId,
    string NameEn,
    string WoodFinishId,
    string FabricFinishId,
    double Multiplier,
    int Quantity,
    long UnitPriceVnd,
    long LineTotalVnd,
    long LineTotalUsd,
    double EmbodiedCarbonKgCo2e,
    int LeadTimeWeeks
);

public sealed record PricedSurfaceLine(
    string SurfaceId,
    string Tier,
    string Sku,
    string NameEn,
    double EffectiveAreaM2,
    long CostPerM2Vnd,
    long LineTotalVnd,
    long LineTotalUsd,
    double EmbodiedCarbonKgCo2e,
    int LeadTimeWeeks,
    double DurabilityRating,
    double AestheticRating
);

public sealed record BudgetAutoFitRecommendation(
    bool Feasible,
    long TargetBudgetVnd,
    long RecommendedCostVnd,
    long BudgetDeltaVnd,
    double CompositeScore,
    double TotalCarbonKgCo2e,
    int LeadTimeCriticalPathWeeks,
    BoqSurfaceSelectionRequest RecommendedSelection
);

public sealed record BoqCalculationResult(
    double RoomAreaM2,
    IReadOnlyList<PricedFurnitureLine> FurnitureLines,
    IReadOnlyList<PricedSurfaceLine> SurfaceLines,
    int TotalFurnitureUnits,
    long FurnitureSubtotalVnd,
    long SurfacesSubtotalVnd,
    long CombinedSubtotalVnd,
    long InstallationFeeVnd,
    long VatVnd,
    long GrandTotalVnd,
    long GrandTotalUsd,
    long DepositVnd,
    long DepositUsd,
    double TotalEmbodiedCarbonKgCo2e,
    int LeadTimeCriticalPathWeeks,
    double AverageSurfaceDurability,
    BudgetAutoFitRecommendation? BudgetAutoFit,
    long GrandTotalEur = 0,
    long GrandTotalDkk = 0,
    long DepositEur = 0,
    long DepositDkk = 0
);
