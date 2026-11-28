using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using NordicAtelier.Domain.Spatial;
using Xunit;

namespace NordicAtelier.Api.Tests;

public sealed class DaylightErgonomicsTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;
    private readonly DaylightErgonomicsService _service = new();

    public DaylightErgonomicsTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    private static DaylightErgonomicsRequest CreateDefaultRequest(bool autoOptimize = false) =>
        new(
            Daylight: new DaylightSolarRequest(
                RoomWidthM: 7.4,
                RoomDepthM: 5.4,
                CeilingHeightM: 3.0,
                WindowToWallRatioPct: 42.0,
                Orientation: "SE",
                GlazingType: "double-low-e",
                Season: "equinox",
                LatitudePreset: "saigon"
            ),
            Kitchen: new NkbaKitchenRequest(
                SinkToCooktopM: 1.85,
                CooktopToFridgeM: 2.15,
                FridgeToSinkM: 2.05,
                IslandObstruction: false,
                IslandEncroachmentCm: 0
            ),
            Acoustics: new SabineAcousticsRequest(
                OakSlatsWallPct: 40,
                BoucleDraperyPct: 65,
                WoolRugFloorPct: 50,
                ExposedMicrocementPct: 25
            ),
            AutoOptimizeKitchen: autoOptimize
        );

    [Fact]
    public async Task HealthEndpoint_ReportsVersion3_0_0()
    {
        var response = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"version\":\"3.0.0\"", body);
    }

    [Fact]
    public async Task DaylightErgonomicsEndpoint_Returns200WithFullPhysicsBundle()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/v1/spatial/daylight-ergonomics",
            CreateDefaultRequest()
        );
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<DaylightErgonomicsResponse>();
        Assert.NotNull(result);
        Assert.Equal(39.96, result.Daylight.FloorAreaM2);
        Assert.Equal(119.88, result.Daylight.RoomVolumeM3);
        Assert.InRange(result.Daylight.DaylightFactorPct, 3.0, 4.2);
        Assert.Equal(4, result.Daylight.DepthContours.Count);
        Assert.Equal("ERGONOMIC PASS", result.Kitchen.Verdict);
        Assert.Null(result.OptimizedKitchen);
        Assert.Equal("Scandinavian Calm", result.Acoustics.Verdict);
        Assert.True(result.Acoustics.InTargetBand);
        Assert.True(result.OverallStudioPass);
    }

    [Fact]
    public async Task DaylightErgonomicsEndpoint_AutoOptimizesBrokenKitchenIntoErgonomicPass()
    {
        var req = CreateDefaultRequest(autoOptimize: true) with
        {
            Kitchen = new NkbaKitchenRequest(
                SinkToCooktopM: 0.95,
                CooktopToFridgeM: 3.45,
                FridgeToSinkM: 3.85,
                IslandObstruction: true,
                IslandEncroachmentCm: 48
            ),
        };

        var response = await _client.PostAsJsonAsync("/api/v1/spatial/daylight-ergonomics", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<DaylightErgonomicsResponse>();
        Assert.NotNull(result);
        Assert.Equal("VIOLATION", result.Kitchen.Verdict);
        Assert.Equal(5, result.Kitchen.ViolationCount);
        Assert.NotNull(result.OptimizedKitchen);
        Assert.Equal("ERGONOMIC PASS", result.OptimizedKitchen.Verdict);
        Assert.True(result.OptimizedKitchen.IsPass);
        Assert.Equal(0, result.OptimizedKitchen.ViolationCount);
        Assert.False(result.OptimizedKitchen.IslandObstruction);
        Assert.Equal(0, result.OptimizedKitchen.IslandEncroachmentCm);
    }

    [Fact]
    public async Task DaylightErgonomicsEndpoint_Returns400ForInvalidOrientationAndGlazing()
    {
        var invalidReq = CreateDefaultRequest() with
        {
            Daylight = new DaylightSolarRequest(7.4, 5.4, 3.0, 42, "NNW", "quad-mythril", "monsoon", "oslo"),
        };

        var response = await _client.PostAsJsonAsync("/api/v1/spatial/daylight-ergonomics", invalidReq);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("Orientation", body);
        Assert.Contains("GlazingType", body);
        Assert.Contains("Season", body);
        Assert.Contains("LatitudePreset", body);
    }

    [Fact]
    public async Task DaylightErgonomicsEndpoint_Returns400ForOutOfRangeDimensionsWwrAndAcoustics()
    {
        var invalidReq = new DaylightErgonomicsRequest(
            Daylight: new DaylightSolarRequest(1.0, 22.0, 1.8, 92.0, "S", "double-low-e", "equinox", "saigon"),
            Kitchen: new NkbaKitchenRequest(0.2, 8.5, 2.0, false, 200),
            Acoustics: new SabineAcousticsRequest(95, -5, 110, 120)
        );

        var response = await _client.PostAsJsonAsync("/api/v1/spatial/daylight-ergonomics", invalidReq);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("RoomWidthM", body);
        Assert.Contains("WindowToWallRatioPct", body);
        Assert.Contains("SinkToCooktopM", body);
        Assert.Contains("OakSlatsWallPct", body);
    }

    [Fact]
    public void DaylightSolar_GlazingUpgradeStrictlySlashesCoolingLoadAndDaylightFactor()
    {
        var single = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 60, "W", "single-clear", "summer-solstice", "saigon")
        );
        var lowE = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 60, "W", "double-low-e", "summer-solstice", "saigon")
        );
        var triple = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 60, "W", "triple-nordic-argon", "summer-solstice", "saigon")
        );

        Assert.True(single.SolarHeatGainWm2 > lowE.SolarHeatGainWm2);
        Assert.True(lowE.SolarHeatGainWm2 > triple.SolarHeatGainWm2);
        Assert.True(single.DaylightFactorPct > lowE.DaylightFactorPct);
        Assert.True(lowE.DaylightFactorPct > triple.DaylightFactorPct);
        Assert.Equal(Math.Round(single.SolarHeatGainWm2 * DaylightErgonomicsService.BtuPerWattHour, 1), single.SolarCoolingLoadBtuM2);
    }

    [Fact]
    public void DaylightSolar_DifferentiatesSaigonTropicalVsCopenhagenNordicWinter()
    {
        var saigon = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 45, "S", "double-low-e", "winter-solstice", "saigon")
        );
        var copenhagen = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 45, "S", "double-low-e", "winter-solstice", "copenhagen")
        );

        Assert.True(saigon.PeakSolarAltitudeDeg > 50.0);
        Assert.True(copenhagen.PeakSolarAltitudeDeg < 15.0);
        Assert.True(saigon.AnnualIlluminanceLux > copenhagen.AnnualIlluminanceLux * 2);
        Assert.True(copenhagen.SunPenetrationDepthM > saigon.SunPenetrationDepthM);
    }

    [Fact]
    public void DaylightSolar_ClassifiesAllThreeWienoldDgpVerdictsAccurately()
    {
        var imperceptible = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 35, "N", "double-low-e", "equinox", "saigon")
        );
        var perceptible = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 45, "S", "double-low-e", "summer-solstice", "copenhagen")
        );
        var disturbing = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 65, "W", "single-clear", "summer-solstice", "saigon")
        );

        Assert.Equal("Imperceptible", imperceptible.GlareVerdict);
        Assert.True(imperceptible.DaylightGlareProbability < 0.35);

        Assert.Equal("Perceptible", perceptible.GlareVerdict);
        Assert.InRange(perceptible.DaylightGlareProbability, 0.35, 0.399);

        Assert.Equal("Disturbing", disturbing.GlareVerdict);
        Assert.True(disturbing.DaylightGlareProbability >= 0.40);
        Assert.Equal("Critical", disturbing.PerformanceGrade);
    }

    [Fact]
    public void DaylightSolar_DepthContoursDecayMonotonicallyAcrossRoomDepth()
    {
        var result = _service.ComputeDaylightSolar(
            new DaylightSolarRequest(7.4, 5.4, 3.0, 42, "SE", "double-low-e", "equinox", "saigon")
        );

        Assert.Equal(4, result.DepthContours.Count);
        Assert.Equal(0.0, result.DepthContours[0].DepthStartM);
        Assert.Equal(5.4, result.DepthContours[3].DepthEndM);
        for (var i = 0; i < 3; i++)
        {
            Assert.True(result.DepthContours[i].EstimatedLux > result.DepthContours[i + 1].EstimatedLux);
        }
    }

    [Fact]
    public void NkbaKitchen_EnforcesExactLegPerimeterAnd30cmObstructionBoundaries()
    {
        var passEdge = _service.EvaluateNkbaKitchen(new NkbaKitchenRequest(1.22, 2.74, 2.04, false, 30));
        Assert.Equal("ERGONOMIC PASS", passEdge.Verdict);
        Assert.Equal(6.00, passEdge.PerimeterM);
        Assert.True(passEdge.ObstructionPass);

        var failLegAndObstruction = _service.EvaluateNkbaKitchen(new NkbaKitchenRequest(1.00, 3.10, 2.00, false, 31));
        Assert.Equal("VIOLATION", failLegAndObstruction.Verdict);
        Assert.Equal(0.22, failLegAndObstruction.Legs[0].DeltaM);
        Assert.Equal(-0.36, failLegAndObstruction.Legs[1].DeltaM);
        Assert.Equal(0.0, failLegAndObstruction.Legs[2].DeltaM);
        Assert.False(failLegAndObstruction.ObstructionPass);
        Assert.Equal(3, failLegAndObstruction.ViolationCount);
    }

    [Fact]
    public void NkbaKitchen_DetectsPerimeterOnlyViolationWhenAllLegsIndividuallyPass()
    {
        var tooCompact = _service.EvaluateNkbaKitchen(new NkbaKitchenRequest(1.25, 1.25, 1.25, false, 0));
        Assert.True(tooCompact.Legs.All(l => l.Pass));
        Assert.False(tooCompact.PerimeterPass);
        Assert.Equal(0.25, tooCompact.PerimeterDeltaM);
        Assert.Equal("VIOLATION", tooCompact.Verdict);

        var tooWide = _service.EvaluateNkbaKitchen(new NkbaKitchenRequest(2.70, 2.70, 2.70, false, 0));
        Assert.True(tooWide.Legs.All(l => l.Pass));
        Assert.False(tooWide.PerimeterPass);
        Assert.Equal(-0.20, tooWide.PerimeterDeltaM);
        Assert.Equal("VIOLATION", tooWide.Verdict);
    }

    [Fact]
    public void NkbaKitchen_OptimizeAlwaysConvergesExtremeInputsToValidErgonomicPass()
    {
        NkbaKitchenRequest[] extremeCases =
        [
            new(0.60, 0.70, 0.65, true, 65),
            new(5.50, 5.20, 4.90, true, 80),
            new(1.22, 1.22, 2.74, true, null),
            new(2.74, 2.74, 2.74, false, 0),
        ];

        foreach (var input in extremeCases)
        {
            var optimized = _service.OptimizeNkbaKitchen(input);
            var audited = _service.EvaluateNkbaKitchen(optimized);
            Assert.Equal("ERGONOMIC PASS", audited.Verdict);
            Assert.True(audited.IsPass);
            Assert.True(audited.TriangleGeometryValid);
            Assert.InRange(audited.PerimeterM, DaylightErgonomicsService.NkbaMinPerimeterM, DaylightErgonomicsService.NkbaMaxPerimeterM);
            Assert.Equal(0, audited.IslandEncroachmentCm);
        }
    }

    [Fact]
    public void SabineAcoustics_MatchesExactSabineFormulaAndThreeComfortBands()
    {
        var calm = _service.ComputeSabineAcoustics(
            7.4, 5.4, 3.0, 42,
            new SabineAcousticsRequest(40, 65, 50, 25)
        );
        var expectedRt60 = Math.Round(
            (DaylightErgonomicsService.SabineConstant * calm.RoomVolumeM3) / calm.TotalAbsorptionSabins,
            2,
            MidpointRounding.AwayFromZero
        );
        Assert.Equal(expectedRt60, calm.Rt60Seconds);
        Assert.Equal("Scandinavian Calm", calm.Verdict);
        Assert.True(calm.InTargetBand);
        Assert.Equal(0.0, calm.DeltaToTargetSeconds);

        var echoic = _service.ComputeSabineAcoustics(
            7.4, 5.4, 3.2, 45,
            new SabineAcousticsRequest(0, 0, 0, 100)
        );
        Assert.Equal("Reverberant", echoic.Verdict);
        Assert.True(echoic.Rt60Seconds > 1.2);

        var dry = _service.ComputeSabineAcoustics(
            7.4, 5.4, 2.8, 35,
            new SabineAcousticsRequest(80, 100, 85, 0)
        );
        Assert.Equal("Over-Damped", dry.Verdict);
        Assert.True(dry.Rt60Seconds < DaylightErgonomicsService.Rt60TargetMinSeconds);
    }

    [Fact]
    public void SabineAcoustics_ItemizesAllFiveContributionsSummingToTotalSabins()
    {
        var result = _service.ComputeSabineAcoustics(
            7.4, 5.4, 3.0, 42,
            new SabineAcousticsRequest(40, 65, 50, 25)
        );

        Assert.Equal(5, result.Contributions.Count);
        var sabinSum = result.Contributions.Sum(c => c.SabinsM2);
        var shareSum = result.Contributions.Sum(c => c.SharePct);
        Assert.InRange(Math.Abs(sabinSum - result.TotalAbsorptionSabins), 0.0, 0.15);
        Assert.InRange(shareSum, 99.5, 100.5);
    }
}
