using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using NordicAtelier.Domain.Boq;
using NordicAtelier.Domain.Catalog;
using NordicAtelier.Domain.Consultations;
using NordicAtelier.Domain.Spatial;
using Xunit;

namespace NordicAtelier.Api.Tests;

/// <summary>
/// Cross-language mathematical parity suite verifying backend .NET 10 domain engines
/// against shared tests/golden_vectors.json (identical fixture read by Frontend Vitest).
/// </summary>
public sealed class GoldenVectorsParityTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    private readonly TurnkeyBoqCalculator _boqCalculator = new();
    private readonly DaylightErgonomicsService _daylightService = new();
    private readonly JsonDocument _golden;

    public GoldenVectorsParityTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
        var repoRoot = FindRepoRoot();
        var path = Path.Combine(repoRoot, "tests", "golden_vectors.json");
        Assert.True(File.Exists(path), $"Expected shared golden_vectors.json at {path}");
        _golden = JsonDocument.Parse(File.ReadAllText(path));
    }

    private static string FindRepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "tests", "golden_vectors.json")))
            {
                return dir.FullName;
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate repository root containing tests/golden_vectors.json");
    }

    [Fact]
    public void GoldenVectors_CurrencyFxMatchesExactMultiCurrencyConversions()
    {
        var fx = _golden.RootElement.GetProperty("currencyFx");
        Assert.Equal(AtelierCatalog.VndPerUsd, fx.GetProperty("vndPerUsd").GetInt64());
        Assert.Equal(AtelierCatalog.VndPerEur, fx.GetProperty("vndPerEur").GetInt64());
        Assert.Equal(AtelierCatalog.VndPerDkk, fx.GetProperty("vndPerDkk").GetInt64());

        foreach (var c in fx.GetProperty("cases").EnumerateArray())
        {
            var amountVnd = c.GetProperty("amountVnd").GetInt64();
            Assert.Equal(c.GetProperty("expectedUsd").GetInt64(), TurnkeyBoqCalculator.ConvertVndToUsd(amountVnd));
            Assert.Equal(c.GetProperty("expectedEur").GetInt64(), TurnkeyBoqCalculator.ConvertVndToEur(amountVnd));
            Assert.Equal(c.GetProperty("expectedDkk").GetInt64(), TurnkeyBoqCalculator.ConvertVndToDkk(amountVnd));
        }
    }

    [Fact]
    public void GoldenVectors_BoqTurnkeyCasesMatchBitForBit()
    {
        foreach (var tc in _golden.RootElement.GetProperty("boqTurnkeyCases").EnumerateArray())
        {
            var roomArea = tc.GetProperty("roomAreaM2").GetDouble();
            var items = tc.GetProperty("furnitureItems").EnumerateArray().Select(f =>
                new BoqFurnitureLineRequest(
                    f.GetProperty("catalogId").GetString()!,
                    f.GetProperty("woodFinishId").GetString()!,
                    f.GetProperty("fabricFinishId").GetString()!,
                    f.GetProperty("quantity").GetInt32()
                )
            ).ToList();

            var s = tc.GetProperty("surfaces");
            var surfaces = new BoqSurfaceSelectionRequest(
                s.GetProperty("flooring").GetString()!,
                s.GetProperty("millwork").GetString()!,
                s.GetProperty("countertop").GetString()!,
                s.GetProperty("acousticWall").GetString()!
            );

            var (result, errors) = _boqCalculator.Calculate(new BoqCalculationRequest(roomArea, items, surfaces));
            Assert.Empty(errors);
            Assert.NotNull(result);

            var exp = tc.GetProperty("expected");
            Assert.Equal(exp.GetProperty("totalFurnitureUnits").GetInt32(), result.TotalFurnitureUnits);
            Assert.Equal(exp.GetProperty("furnitureSubtotalVnd").GetInt64(), result.FurnitureSubtotalVnd);
            Assert.Equal(exp.GetProperty("surfacesSubtotalVnd").GetInt64(), result.SurfacesSubtotalVnd);
            Assert.Equal(exp.GetProperty("combinedSubtotalVnd").GetInt64(), result.CombinedSubtotalVnd);
            Assert.Equal(exp.GetProperty("installationFeeVnd").GetInt64(), result.InstallationFeeVnd);
            Assert.Equal(exp.GetProperty("vatVnd").GetInt64(), result.VatVnd);
            Assert.Equal(exp.GetProperty("grandTotalVnd").GetInt64(), result.GrandTotalVnd);
            Assert.Equal(exp.GetProperty("grandTotalUsd").GetInt64(), result.GrandTotalUsd);
            Assert.Equal(exp.GetProperty("grandTotalEur").GetInt64(), result.GrandTotalEur);
            Assert.Equal(exp.GetProperty("grandTotalDkk").GetInt64(), result.GrandTotalDkk);
            Assert.Equal(exp.GetProperty("depositVnd").GetInt64(), result.DepositVnd);
            Assert.Equal(exp.GetProperty("criticalPathWeeks").GetInt32(), result.LeadTimeCriticalPathWeeks);
        }
    }

    [Fact]
    public void GoldenVectors_BudgetAutoFitCasesMatchFeasibilityAndBounds()
    {
        foreach (var tc in _golden.RootElement.GetProperty("budgetAutoFitCases").EnumerateArray())
        {
            var rec = _boqCalculator.SolveTargetBudgetAutoFit(
                tc.GetProperty("targetBudgetVnd").GetInt64(),
                tc.GetProperty("roomAreaM2").GetDouble()
            );

            Assert.Equal(tc.GetProperty("expectedFeasible").GetBoolean(), rec.Feasible);
            if (tc.TryGetProperty("maxCostVnd", out var maxCost))
            {
                Assert.True(rec.RecommendedCostVnd <= maxCost.GetInt64());
            }
            if (tc.TryGetProperty("minCompositeScore", out var minScore))
            {
                Assert.True(rec.CompositeScore > minScore.GetDouble());
            }
            if (tc.TryGetProperty("expectedAllEssential", out var allEss) && allEss.GetBoolean())
            {
                Assert.Equal("essential", rec.RecommendedSelection.Flooring);
                Assert.Equal("essential", rec.RecommendedSelection.Millwork);
                Assert.Equal("essential", rec.RecommendedSelection.Countertop);
                Assert.Equal("essential", rec.RecommendedSelection.AcousticWall);
            }
        }
    }

    [Fact]
    public void GoldenVectors_NkbaKitchenCasesMatchExactPerimeterAndVerdict()
    {
        foreach (var tc in _golden.RootElement.GetProperty("nkbaCases").EnumerateArray())
        {
            var req = new DaylightErgonomicsRequest(
                Daylight: new DaylightSolarRequest(
                    RoomWidthM: 7.4,
                    RoomDepthM: 5.4,
                    CeilingHeightM: 3.15,
                    WindowToWallRatioPct: 55,
                    Orientation: "W",
                    GlazingType: "triple-nordic-argon",
                    Season: "equinox",
                    LatitudePreset: "copenhagen"
                ),
                Kitchen: new NkbaKitchenRequest(
                    SinkToCooktopM: tc.GetProperty("sinkToCooktopM").GetDouble(),
                    CooktopToFridgeM: tc.GetProperty("cooktopToFridgeM").GetDouble(),
                    FridgeToSinkM: tc.GetProperty("fridgeToSinkM").GetDouble(),
                    IslandObstruction: tc.GetProperty("islandObstruction").GetBoolean(),
                    IslandEncroachmentCm: tc.GetProperty("islandEncroachmentCm").GetInt32()
                ),
                Acoustics: new SabineAcousticsRequest(
                    OakSlatsWallPct: 35,
                    BoucleDraperyPct: 28,
                    WoolRugFloorPct: 32,
                    ExposedMicrocementPct: 20
                )
            );
            var (res, errors) = _daylightService.Evaluate(req);
            Assert.Empty(errors);
            Assert.NotNull(res);
            Assert.Equal(tc.GetProperty("expectedPerimeterM").GetDouble(), res.Kitchen.PerimeterM, 2);
            Assert.Equal(tc.GetProperty("expectedPass").GetBoolean(), res.Kitchen.IsPass);
        }
    }

    [Fact]
    public async Task GoldenVectors_EscrowLockCasesEnforce201Replay200And409Conflict()
    {
        foreach (var tc in _golden.RootElement.GetProperty("escrowLockCases").EnumerateArray())
        {
            var slotId = tc.GetProperty("slotId").GetString()!;
            var loc = tc.GetProperty("studioLocation").GetString()!;
            var start = DateTimeOffset.Parse(tc.GetProperty("slotStartUtc").GetString()!);
            var firstKey = tc.GetProperty("firstKey").GetString()!;
            var contenderKey = tc.GetProperty("contenderKey").GetString()!;

            var payload = new ConsultationReservationRequest(
                SlotId: slotId,
                SlotStartUtc: start,
                StudioLocation: loc,
                ClientName: "Golden Client A",
                ClientEmail: "alpha@nordic-atelier.dk",
                ProposalCode: "NA-2026-09"
            );

            using var r1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve") { Content = JsonContent.Create(payload) };
            r1.Headers.Add("Idempotency-Key", firstKey);
            var resp1 = await _client.SendAsync(r1);
            Assert.Equal((HttpStatusCode)tc.GetProperty("expectedFirstStatus").GetInt32(), resp1.StatusCode);

            using var r2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve") { Content = JsonContent.Create(payload) };
            r2.Headers.Add("Idempotency-Key", firstKey);
            var resp2 = await _client.SendAsync(r2);
            Assert.Equal((HttpStatusCode)tc.GetProperty("expectedReplayStatus").GetInt32(), resp2.StatusCode);

            using var r3 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
            {
                Content = JsonContent.Create(payload with { ClientName = "Mutated Client" })
            };
            r3.Headers.Add("Idempotency-Key", firstKey);
            var resp3 = await _client.SendAsync(r3);
            Assert.Equal((HttpStatusCode)tc.GetProperty("expectedMismatchStatus").GetInt32(), resp3.StatusCode);

            using var r4 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
            {
                Content = JsonContent.Create(payload with { ClientName = "Contender Beta", ClientEmail = "beta@nordic-atelier.dk" })
            };
            r4.Headers.Add("Idempotency-Key", contenderKey);
            var resp4 = await _client.SendAsync(r4);
            Assert.Equal((HttpStatusCode)tc.GetProperty("expectedContenderStatus").GetInt32(), resp4.StatusCode);
        }
    }
}
