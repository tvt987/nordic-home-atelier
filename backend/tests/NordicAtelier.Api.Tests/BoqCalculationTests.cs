using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using NordicAtelier.Domain.Boq;
using Xunit;

namespace NordicAtelier.Api.Tests;

public sealed class BoqCalculationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    private readonly TurnkeyBoqCalculator _calculator = new();

    public BoqCalculationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task BoqCalculate_CombinesFurnitureMultipliersSurfacesInstallVatAndDepositAccurately()
    {
        var req = new BoqCalculationRequest(
            RoomAreaM2: 40.0,
            FurnitureItems:
            [
                new BoqFurnitureLineRequest("lounge-armchair", "danish-white-oak", "belgian-oat-linen", 2),
                new BoqFurnitureLineRequest("solid-oak-dining-table", "smoked-walnut", "belgian-oat-linen", 1),
            ],
            Surfaces: new BoqSurfaceSelectionRequest(
                Flooring: "atelier",
                Millwork: "atelier",
                Countertop: "atelier",
                AcousticWall: "essential"
            )
        );

        var response = await _client.PostAsJsonAsync("/api/v1/boq/calculate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<BoqCalculationResult>();
        Assert.NotNull(result);
        Assert.Equal(3, result.TotalFurnitureUnits);
        // 2 * 21.5M + round100k(46M * 1.18 = 54.28M -> 54.3M) = 97,300,000
        Assert.Equal(97_300_000L, result.FurnitureSubtotalVnd);
        Assert.True(result.SurfacesSubtotalVnd > 0);
        Assert.Equal(result.FurnitureSubtotalVnd + result.SurfacesSubtotalVnd, result.CombinedSubtotalVnd);
        Assert.Equal(
            result.CombinedSubtotalVnd + result.InstallationFeeVnd + result.VatVnd,
            result.GrandTotalVnd
        );
        Assert.Equal(TurnkeyBoqCalculator.RoundVndTo100k(result.GrandTotalVnd * 0.30), result.DepositVnd);
        Assert.Equal(TurnkeyBoqCalculator.ConvertVndToUsd(result.GrandTotalVnd), result.GrandTotalUsd);
        Assert.True(result.TotalEmbodiedCarbonKgCo2e > 0);
    }

    [Fact]
    public void BoqCalculate_ComputesCriticalPathLeadTimeAsMaxAcrossFurnitureAndSurfaces()
    {
        var req = new BoqCalculationRequest(
            RoomAreaM2: 36.0,
            FurnitureItems:
            [
                new BoqFurnitureLineRequest("lounge-armchair", "danish-white-oak", "belgian-oat-linen", 1), // 4 wks
            ],
            Surfaces: new BoqSurfaceSelectionRequest(
                Flooring: "essential",    // 2 wks
                Millwork: "collector",    // 8 wks -> critical path
                Countertop: "atelier",    // 5 wks
                AcousticWall: "essential" // 1 wk
            )
        );

        var (result, errors) = _calculator.Calculate(req);
        Assert.Empty(errors);
        Assert.NotNull(result);
        Assert.Equal(8, result.LeadTimeCriticalPathWeeks);
    }

    [Fact]
    public void BoqCalculate_ScalesSurfaceAreaFactorsAndCarbonDeterministically()
    {
        var req40 = new BoqCalculationRequest(40.0, [], new BoqSurfaceSelectionRequest("essential", "essential", "essential", "essential"));
        var req80 = new BoqCalculationRequest(80.0, [], new BoqSurfaceSelectionRequest("essential", "essential", "essential", "essential"));

        var (r40, _) = _calculator.Calculate(req40);
        var (r80, _) = _calculator.Calculate(req80);

        Assert.NotNull(r40);
        Assert.NotNull(r80);
        Assert.Equal(r40.SurfacesSubtotalVnd * 2, r80.SurfacesSubtotalVnd);
        Assert.Equal(Math.Round(r40.TotalEmbodiedCarbonKgCo2e * 2, 1), r80.TotalEmbodiedCarbonKgCo2e);
    }

    [Fact]
    public async Task BoqCalculate_IncludesTargetBudgetAutoFitSolverRecommendation()
    {
        var req = new BoqCalculationRequest(
            RoomAreaM2: 40.0,
            FurnitureItems: [],
            Surfaces: new BoqSurfaceSelectionRequest("collector", "collector", "collector", "collector"),
            TargetSurfaceBudgetVnd: 260_000_000
        );

        var response = await _client.PostAsJsonAsync("/api/v1/boq/calculate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<BoqCalculationResult>();
        Assert.NotNull(result);
        Assert.NotNull(result.BudgetAutoFit);
        Assert.True(result.BudgetAutoFit.Feasible);
        Assert.True(result.BudgetAutoFit.RecommendedCostVnd <= 260_000_000L);
        Assert.Equal(260_000_000L - result.BudgetAutoFit.RecommendedCostVnd, result.BudgetAutoFit.BudgetDeltaVnd);
        Assert.True(result.BudgetAutoFit.CompositeScore > 7.5);
    }

    [Fact]
    public void BoqBudgetAutoFit_SelectsAllCollectorWhenBudgetExceedsCeiling()
    {
        var rec = _calculator.SolveTargetBudgetAutoFit(900_000_000L, 40.0);
        Assert.True(rec.Feasible);
        Assert.Equal("collector", rec.RecommendedSelection.Flooring);
        Assert.Equal("collector", rec.RecommendedSelection.Millwork);
        Assert.Equal("collector", rec.RecommendedSelection.Countertop);
        Assert.Equal("collector", rec.RecommendedSelection.AcousticWall);
        Assert.True(rec.BudgetDeltaVnd > 0);
    }

    [Fact]
    public void BoqBudgetAutoFit_ReturnsInfeasibleWithNegativeDeltaWhenBelowEssentialFloor()
    {
        var rec = _calculator.SolveTargetBudgetAutoFit(50_000_000L, 40.0);
        Assert.False(rec.Feasible);
        Assert.True(rec.BudgetDeltaVnd < 0);
        Assert.Equal("essential", rec.RecommendedSelection.Flooring);
        Assert.Equal("essential", rec.RecommendedSelection.Millwork);
        Assert.Equal("essential", rec.RecommendedSelection.Countertop);
        Assert.Equal("essential", rec.RecommendedSelection.AcousticWall);
    }

    [Fact]
    public void BoqCalculate_AppliesWoodAndFabricCombinedMultiplierOnlyToUpholsteredPieces()
    {
        // Sofa is wood-and-fabric -> 1.18 * 1.28 = 1.5104
        // Rug is fabric-only -> 1.28
        // Desk is wood-only -> 1.18
        var req = new BoqCalculationRequest(
            RoomAreaM2: 30.0,
            FurnitureItems:
            [
                new BoqFurnitureLineRequest("l-shaped-linen-sofa", "smoked-walnut", "cognac-saddle-leather", 1),
                new BoqFurnitureLineRequest("boucle-rug", "smoked-walnut", "cognac-saddle-leather", 1),
                new BoqFurnitureLineRequest("workspace-desk", "smoked-walnut", "cognac-saddle-leather", 1),
            ]
        );

        var (result, errors) = _calculator.Calculate(req);
        Assert.Empty(errors);
        Assert.NotNull(result);
        Assert.Equal(1.5104, result.FurnitureLines.Single(l => l.CatalogId == "l-shaped-linen-sofa").Multiplier);
        Assert.Equal(1.28, result.FurnitureLines.Single(l => l.CatalogId == "boucle-rug").Multiplier);
        Assert.Equal(1.18, result.FurnitureLines.Single(l => l.CatalogId == "workspace-desk").Multiplier);
    }

    [Fact]
    public async Task BoqCalculate_RejectsInvalidTierOrRoomAreaWith400()
    {
        var req = new BoqCalculationRequest(
            RoomAreaM2: 2.0, // below min 9 m²
            FurnitureItems: [],
            Surfaces: new BoqSurfaceSelectionRequest("platinum-invalid", "atelier", "atelier", "essential")
        );

        var response = await _client.PostAsJsonAsync("/api/v1/boq/calculate", req);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public void BoqCalculate_RoundingFollows100kVndArchitecturalScheduleRules()
    {
        Assert.Equal(5_300_000L, TurnkeyBoqCalculator.RoundVndTo100k(5_340_000));
        Assert.Equal(5_400_000L, TurnkeyBoqCalculator.RoundVndTo100k(5_350_000));
        Assert.Equal(1000L, TurnkeyBoqCalculator.ConvertVndToUsd(25_400_000));
    }
}
