using NordicAtelier.Domain.Catalog;

namespace NordicAtelier.Domain.Boq;

public sealed class TurnkeyBoqCalculator
{
    public const double InstallationRate = 0.06;
    public const double VatRate = 0.08;
    public const double DepositRate = 0.30;
    public const double MinRoomAreaM2 = 9.0;
    public const double MaxRoomAreaM2 = 250.0;

    private static readonly string[] ValidTiers = ["essential", "atelier", "collector"];

    public static long RoundVndTo100k(double amount) =>
        (long)Math.Round(amount / 100_000.0, MidpointRounding.AwayFromZero) * 100_000L;

    public static long RoundVndTo10k(double amount) =>
        (long)Math.Round(amount / 10_000.0, MidpointRounding.AwayFromZero) * 10_000L;

    public static long ConvertVndToUsd(long amountVnd) =>
        (long)Math.Round(amountVnd / (double)AtelierCatalog.VndPerUsd, MidpointRounding.AwayFromZero);

    public static long ConvertVndToEur(long amountVnd) =>
        (long)Math.Round(amountVnd / (double)AtelierCatalog.VndPerEur, MidpointRounding.AwayFromZero);

    public static long ConvertVndToDkk(long amountVnd) =>
        (long)Math.Round(amountVnd / (double)AtelierCatalog.VndPerDkk, MidpointRounding.AwayFromZero);

    public (BoqCalculationResult? Result, IReadOnlyList<string> Errors) Calculate(BoqCalculationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        var errors = new List<string>();
        if (double.IsNaN(request.RoomAreaM2) || request.RoomAreaM2 < MinRoomAreaM2 || request.RoomAreaM2 > MaxRoomAreaM2)
        {
            errors.Add($"RoomAreaM2 must be between {MinRoomAreaM2} and {MaxRoomAreaM2}.");
        }

        if (request.TargetSurfaceBudgetVnd is < 0)
        {
            errors.Add("TargetSurfaceBudgetVnd must be non-negative.");
        }

        var furnitureLines = new List<PricedFurnitureLine>();
        var furnitureItems = request.FurnitureItems ?? [];
        var totalUnits = 0;
        long furnitureSubtotalVnd = 0;
        double furnitureCarbon = 0;
        var maxFurnitureLeadWeeks = 0;

        foreach (var line in furnitureItems)
        {
            if (line.Quantity <= 0)
            {
                errors.Add($"Quantity for '{line.CatalogId}' must be at least 1.");
                continue;
            }

            if (!AtelierCatalog.TryGetFurniture(line.CatalogId, out var item) || item is null)
            {
                errors.Add($"Unknown furniture CatalogId '{line.CatalogId}'.");
                continue;
            }

            if (!AtelierCatalog.TryGetWood(line.WoodFinishId, out var wood) || wood is null)
            {
                errors.Add($"Unknown WoodFinishId '{line.WoodFinishId}'.");
                continue;
            }

            if (!AtelierCatalog.TryGetFabric(line.FabricFinishId, out var fabric) || fabric is null)
            {
                errors.Add($"Unknown FabricFinishId '{line.FabricFinishId}'.");
                continue;
            }

            var multiplier = item.MaterialProfile switch
            {
                "wood-only" => wood.Multiplier,
                "fabric-only" => fabric.Multiplier,
                _ => Math.Round(wood.Multiplier * fabric.Multiplier, 4, MidpointRounding.AwayFromZero),
            };

            var unitPriceVnd = RoundVndTo100k(item.BasePriceVnd * multiplier);
            var lineTotalVnd = unitPriceVnd * line.Quantity;
            var lineCarbon = Math.Round(item.EmbodiedCarbonKgCo2e * line.Quantity, 1);
            var leadWeeks = item.MaterialProfile switch
            {
                "wood-only" => wood.LeadWeeks,
                "fabric-only" => fabric.LeadWeeks,
                _ => Math.Max(wood.LeadWeeks, fabric.LeadWeeks),
            };

            totalUnits += line.Quantity;
            furnitureSubtotalVnd += lineTotalVnd;
            furnitureCarbon += lineCarbon;
            maxFurnitureLeadWeeks = Math.Max(maxFurnitureLeadWeeks, leadWeeks);

            furnitureLines.Add(new PricedFurnitureLine(
                Sku: item.Sku,
                CatalogId: item.Id,
                NameEn: item.NameEn,
                WoodFinishId: wood.Id,
                FabricFinishId: fabric.Id,
                Multiplier: multiplier,
                Quantity: line.Quantity,
                UnitPriceVnd: unitPriceVnd,
                LineTotalVnd: lineTotalVnd,
                LineTotalUsd: ConvertVndToUsd(lineTotalVnd),
                EmbodiedCarbonKgCo2e: lineCarbon,
                LeadTimeWeeks: leadWeeks
            ));
        }

        var surfaceSelection = request.Surfaces ?? new BoqSurfaceSelectionRequest();
        var (surfaceEval, surfaceErrors) = EvaluateSurfaces(surfaceSelection, request.RoomAreaM2);
        errors.AddRange(surfaceErrors);

        if (errors.Count > 0 || surfaceEval is null)
        {
            return (null, errors);
        }

        var combinedSubtotalVnd = furnitureSubtotalVnd + surfaceEval.TotalCostVnd;
        var installationFeeVnd = combinedSubtotalVnd > 0 ? RoundVndTo100k(combinedSubtotalVnd * InstallationRate) : 0L;
        var taxableVnd = combinedSubtotalVnd + installationFeeVnd;
        var vatVnd = taxableVnd > 0 ? RoundVndTo100k(taxableVnd * VatRate) : 0L;
        var grandTotalVnd = combinedSubtotalVnd + installationFeeVnd + vatVnd;
        var depositVnd = grandTotalVnd > 0 ? RoundVndTo100k(grandTotalVnd * DepositRate) : 0L;

        var totalCarbon = Math.Round(furnitureCarbon + surfaceEval.TotalCarbonKgCo2e, 1);
        var criticalPathWeeks = Math.Max(maxFurnitureLeadWeeks, surfaceEval.CriticalPathWeeks);

        BudgetAutoFitRecommendation? autoFit = null;
        if (request.TargetSurfaceBudgetVnd.HasValue)
        {
            autoFit = SolveTargetBudgetAutoFit(request.TargetSurfaceBudgetVnd.Value, request.RoomAreaM2);
        }

        var result = new BoqCalculationResult(
            RoomAreaM2: Math.Round(request.RoomAreaM2, 2),
            FurnitureLines: furnitureLines,
            SurfaceLines: surfaceEval.Lines,
            TotalFurnitureUnits: totalUnits,
            FurnitureSubtotalVnd: furnitureSubtotalVnd,
            SurfacesSubtotalVnd: surfaceEval.TotalCostVnd,
            CombinedSubtotalVnd: combinedSubtotalVnd,
            InstallationFeeVnd: installationFeeVnd,
            VatVnd: vatVnd,
            GrandTotalVnd: grandTotalVnd,
            GrandTotalUsd: ConvertVndToUsd(grandTotalVnd),
            DepositVnd: depositVnd,
            DepositUsd: ConvertVndToUsd(depositVnd),
            TotalEmbodiedCarbonKgCo2e: totalCarbon,
            LeadTimeCriticalPathWeeks: criticalPathWeeks,
            AverageSurfaceDurability: surfaceEval.DurabilityRating,
            BudgetAutoFit: autoFit,
            GrandTotalEur: ConvertVndToEur(grandTotalVnd),
            GrandTotalDkk: ConvertVndToDkk(grandTotalVnd),
            DepositEur: ConvertVndToEur(depositVnd),
            DepositDkk: ConvertVndToDkk(depositVnd)
        );

        return (result, errors);
    }

    public BudgetAutoFitRecommendation SolveTargetBudgetAutoFit(long targetBudgetVnd, double roomAreaM2)
    {
        var safeBudget = Math.Max(0L, targetBudgetVnd);
        SurfaceEvaluationInternal? best = null;
        BoqSurfaceSelectionRequest? bestSelection = null;

        foreach (var flooring in ValidTiers)
        {
            foreach (var millwork in ValidTiers)
            {
                foreach (var countertop in ValidTiers)
                {
                    foreach (var acousticWall in ValidTiers)
                    {
                        var candidate = new BoqSurfaceSelectionRequest(flooring, millwork, countertop, acousticWall);
                        var (eval, _) = EvaluateSurfaces(candidate, roomAreaM2);
                        if (eval is null || eval.TotalCostVnd > safeBudget)
                        {
                            continue;
                        }

                        if (best is null || IsStrictlyBetter(eval, best))
                        {
                            best = eval;
                            bestSelection = candidate;
                        }
                    }
                }
            }
        }

        var feasible = best is not null && bestSelection is not null;
        if (!feasible)
        {
            bestSelection = new BoqSurfaceSelectionRequest("essential", "essential", "essential", "essential");
            best = EvaluateSurfaces(bestSelection, roomAreaM2).Eval!;
        }

        return new BudgetAutoFitRecommendation(
            Feasible: feasible,
            TargetBudgetVnd: safeBudget,
            RecommendedCostVnd: best!.TotalCostVnd,
            BudgetDeltaVnd: safeBudget - best.TotalCostVnd,
            CompositeScore: best.CompositeScore,
            TotalCarbonKgCo2e: best.TotalCarbonKgCo2e,
            LeadTimeCriticalPathWeeks: best.CriticalPathWeeks,
            RecommendedSelection: bestSelection!
        );
    }

    private static bool IsStrictlyBetter(SurfaceEvaluationInternal candidate, SurfaceEvaluationInternal currentBest)
    {
        if (candidate.CompositeScore > currentBest.CompositeScore + 1e-9)
        {
            return true;
        }
        if (Math.Abs(candidate.CompositeScore - currentBest.CompositeScore) <= 1e-9)
        {
            if (candidate.TotalCarbonKgCo2e < currentBest.TotalCarbonKgCo2e - 1e-9)
            {
                return true;
            }
            if (Math.Abs(candidate.TotalCarbonKgCo2e - currentBest.TotalCarbonKgCo2e) <= 1e-9)
            {
                return candidate.TotalCostVnd < currentBest.TotalCostVnd;
            }
        }
        return false;
    }

    private static (SurfaceEvaluationInternal? Eval, IReadOnlyList<string> Errors) EvaluateSurfaces(
        BoqSurfaceSelectionRequest selection,
        double roomAreaM2)
    {
        var errors = new List<string>();
        var tiersBySurface = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["flooring"] = selection.Flooring,
            ["millwork"] = selection.Millwork,
            ["countertop"] = selection.Countertop,
            ["acousticWall"] = selection.AcousticWall,
        };

        var lines = new List<PricedSurfaceLine>(4);
        long totalCostVnd = 0;
        double totalCarbon = 0;
        var criticalPathWeeks = 0;
        double weightedDurability = 0;
        double weightedAesthetic = 0;

        foreach (var category in AtelierCatalog.SurfaceCategories)
        {
            var requestedTier = tiersBySurface[category.Id];
            if (!AtelierCatalog.TryGetSurfaceOption(category.Id, requestedTier, out var opt) || opt is null)
            {
                errors.Add($"Invalid tier '{requestedTier}' for surface '{category.Id}'. Valid values: essential, atelier, collector.");
                continue;
            }

            var effectiveArea = Math.Round(roomAreaM2 * category.AreaFactor, 2);
            var lineCostVnd = RoundVndTo10k(effectiveArea * opt.CostPerM2Vnd);
            var lineCarbon = Math.Round(effectiveArea * opt.EmbodiedCarbonKgPerM2, 1);

            totalCostVnd += lineCostVnd;
            totalCarbon += lineCarbon;
            criticalPathWeeks = Math.Max(criticalPathWeeks, opt.LeadTimeWeeks);
            weightedDurability += opt.DurabilityRating * category.WeightScore;
            weightedAesthetic += opt.AestheticRating * category.WeightScore;

            lines.Add(new PricedSurfaceLine(
                SurfaceId: category.Id,
                Tier: opt.Tier,
                Sku: opt.Sku,
                NameEn: opt.NameEn,
                EffectiveAreaM2: effectiveArea,
                CostPerM2Vnd: opt.CostPerM2Vnd,
                LineTotalVnd: lineCostVnd,
                LineTotalUsd: ConvertVndToUsd(lineCostVnd),
                EmbodiedCarbonKgCo2e: lineCarbon,
                LeadTimeWeeks: opt.LeadTimeWeeks,
                DurabilityRating: opt.DurabilityRating,
                AestheticRating: opt.AestheticRating
            ));
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var durability = Math.Round(weightedDurability, 1);
        var aesthetic = Math.Round(weightedAesthetic, 1);
        var composite = Math.Round(aesthetic * 0.55 + durability * 0.45, 2);

        return (
            new SurfaceEvaluationInternal(
                Lines: lines,
                TotalCostVnd: totalCostVnd,
                TotalCarbonKgCo2e: Math.Round(totalCarbon, 1),
                CriticalPathWeeks: criticalPathWeeks,
                DurabilityRating: durability,
                AestheticRating: aesthetic,
                CompositeScore: composite
            ),
            errors
        );
    }

    private sealed record SurfaceEvaluationInternal(
        IReadOnlyList<PricedSurfaceLine> Lines,
        long TotalCostVnd,
        double TotalCarbonKgCo2e,
        int CriticalPathWeeks,
        double DurabilityRating,
        double AestheticRating,
        double CompositeScore
    );
}
