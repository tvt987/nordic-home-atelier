using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using NordicAtelier.Domain.Spatial;
using Xunit;

namespace NordicAtelier.Api.Tests;

public sealed class SpatialValidationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public SpatialValidationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyServiceMetadata()
    {
        var response = await _client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"status\":\"healthy\"", body);
        Assert.Contains("nordic-atelier-api", body);
    }

    [Fact]
    public async Task CatalogFurnitureEndpoint_ReturnsAllTenScandinavianPiecesAndSurfaceTiers()
    {
        var response = await _client.GetAsync("/api/v1/catalog/furniture");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var json = await response.Content.ReadAsStringAsync();
        Assert.Contains("l-shaped-linen-sofa", json);
        Assert.Contains("workspace-desk", json);
        Assert.Contains("\"clearanceMm\":800", json);
        Assert.Contains("floor-smoked-danish-oak", json);
        Assert.Contains("stone-roman-travertine", json);
    }

    [Fact]
    public async Task FloorplanValidate_ValidSpaciousLayout_PassesWithOptimalStatus()
    {
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 7400,
            RoomDepthMm: 5400,
            Pieces:
            [
                new PlacedPieceInput("rug-1", "boucle-rug", 1400, 1500, 0),
                new PlacedPieceInput("sofa-1", "l-shaped-linen-sofa", 700, 650, 0),
                new PlacedPieceInput("coffee-1", "marble-coffee-table", 1650, 3250, 0), // gap 850mm >= 800mm
                new PlacedPieceInput("chair-1", "lounge-armchair", 4600, 2800, 270),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.True(result.IsValid);
        Assert.True(result.CirculationPass);
        Assert.Equal("optimal", result.CirculationStatus);
        Assert.Empty(result.Collisions);
        Assert.Empty(result.WallOverflows);
        Assert.Empty(result.ClearanceViolations);
        Assert.Equal(39.96, result.RoomAreaM2);
        Assert.Equal(6.6, result.RugFootprintM2);
        Assert.True(result.FloorAreaUtilizationPct < 40.0);
    }

    [Fact]
    public async Task FloorplanValidate_DetectsExactAabbOverlappingPairAndArea()
    {
        // Sofa: (1000, 1000) -> 2800x1750 => right=3800, bottom=2750
        // Coffee table: (2000, 2250) -> 1300x750 => overlap width=1300mm, depth=500mm => 0.65 m²
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 7000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("sofa-a", "l-shaped-linen-sofa", 1000, 1000, 0),
                new PlacedPieceInput("coffee-b", "marble-coffee-table", 2000, 2250, 0),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.False(result.IsValid);
        Assert.False(result.CirculationPass);
        Assert.Equal("invalid", result.CirculationStatus);
        var collision = Assert.Single(result.Collisions);
        Assert.Equal("sofa-a", collision.PieceAInstanceId);
        Assert.Equal("coffee-b", collision.PieceBInstanceId);
        Assert.Equal(1300, collision.OverlapWidthMm);
        Assert.Equal(500, collision.OverlapDepthMm);
        Assert.Equal(0.65, collision.OverlapAreaM2);
    }

    [Fact]
    public async Task FloorplanValidate_SwapsBoundingBoxDimensionsOn90And270DegreeRotation()
    {
        // solid-oak-dining-table is 2200 x 1000. At 90°, it becomes 1000 x 2200.
        // Placing at x=3000, y=1000 gives right=4000, bottom=3200.
        // Putting armchair (850x850) at x=3600, y=2800 overlaps the rotated table!
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 7000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("dining-rot", "solid-oak-dining-table", 3000, 1000, 90),
                new PlacedPieceInput("chair-hit", "lounge-armchair", 3600, 2800, 270),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        var diningBox = result.BoundingBoxes.Single(b => b.InstanceId == "dining-rot");
        Assert.Equal(1000, diningBox.WidthMm);
        Assert.Equal(2200, diningBox.DepthMm);
        Assert.Equal(90, diningBox.RotationDeg);
        var collision = Assert.Single(result.Collisions);
        Assert.Equal(400, collision.OverlapWidthMm); // 4000 - 3600
        Assert.Equal(400, collision.OverlapDepthMm); // 3200 - 2800
    }

    [Fact]
    public async Task FloorplanValidate_DetectsCorridorClearanceViolationBelow800mm()
    {
        // Desk: 1600x750 at (1000, 1000) -> bottom=1750
        // Armchair: 850x850 at (1000, 2350) -> gap = 2350 - 1750 = 600mm < 800mm (deficit 200mm)
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 6000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("desk-1", "workspace-desk", 1000, 1000, 0),
                new PlacedPieceInput("chair-1", "lounge-armchair", 1000, 2350, 0),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.False(result.IsValid);
        Assert.False(result.CirculationPass);
        Assert.Equal("congested", result.CirculationStatus);
        Assert.Empty(result.Collisions);
        var violation = Assert.Single(result.ClearanceViolations);
        Assert.Equal(600, violation.ActualGapMm);
        Assert.Equal(800, violation.RequiredClearanceMm);
        Assert.Equal(200, violation.DeficitMm);
    }

    [Fact]
    public async Task FloorplanValidate_PassesWhenCorridorGapIsExactly800mm()
    {
        // Desk bottom = 1750; Chair y = 2550 -> exact 800mm ergonomic corridor
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 6000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("desk-1", "workspace-desk", 1000, 1000, 0),
                new PlacedPieceInput("chair-1", "lounge-armchair", 1000, 2550, 0),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.True(result.IsValid);
        Assert.True(result.CirculationPass);
        Assert.Empty(result.ClearanceViolations);
    }

    [Fact]
    public async Task FloorplanValidate_DetectsExactWallBoundaryOverflowDistances()
    {
        // Room: 5000 x 4000
        // Piece 1 overflows left by 150mm and top by 200mm
        // Piece 2 (bookshelf 2400x380 at x=3000, y=3800) overflows right by 400mm and bottom by 180mm
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 5000,
            RoomDepthMm: 4000,
            Pieces:
            [
                new PlacedPieceInput("lamp-out", "architectural-floor-lamp", -150, -200, 0),
                new PlacedPieceInput("shelf-out", "bookshelf-wall", 3000, 3800, 0),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.False(result.IsValid);
        Assert.Equal("invalid", result.CirculationStatus);
        Assert.Equal(2, result.WallOverflows.Count);

        var lampOverflow = result.WallOverflows.Single(w => w.InstanceId == "lamp-out");
        Assert.Equal(150, lampOverflow.OverflowLeftMm);
        Assert.Equal(200, lampOverflow.OverflowTopMm);
        Assert.Equal(0, lampOverflow.OverflowRightMm);
        Assert.Equal(0, lampOverflow.OverflowBottomMm);
        Assert.Equal(200, lampOverflow.MaxOverflowMm);

        var shelfOverflow = result.WallOverflows.Single(w => w.InstanceId == "shelf-out");
        Assert.Equal(400, shelfOverflow.OverflowRightMm);
        Assert.Equal(180, shelfOverflow.OverflowBottomMm);
        Assert.Equal(400, shelfOverflow.MaxOverflowMm);
    }

    [Fact]
    public async Task FloorplanValidate_DoesNotFlagRugOverlapWithSolidFurniture()
    {
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 6000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("rug-1", "boucle-rug", 1000, 1000, 0),
                new PlacedPieceInput("sofa-1", "l-shaped-linen-sofa", 1100, 1100, 0),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.True(result.IsValid);
        Assert.Empty(result.Collisions);
        Assert.Empty(result.ClearanceViolations);
    }

    [Fact]
    public async Task FloorplanValidate_RejectsUnknownCatalogIdAndNon90RotationWith400()
    {
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 6000,
            RoomDepthMm: 5000,
            Pieces:
            [
                new PlacedPieceInput("p1", "nonexistent-piece", 500, 500, 45),
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task FloorplanValidate_FlagsCongestedWhenSolidUtilizationExceeds55Percent()
    {
        // Room: 3500 x 3500 = 12.25 m²
        // Bed (2.15x2.00=4.30) + Sofa (2.80x1.75=4.90) => 9.20 m² => 75.1% > 55%
        // Place without collisions in a slightly wider room 6000 x 3000 = 18m² with 3 big pieces
        var req = new FloorplanValidationRequest(
            RoomWidthMm: 6500,
            RoomDepthMm: 3000, // 19.5 m²
            Pieces:
            [
                new PlacedPieceInput("bed-1", "king-platform-bed", 100, 100, 0),      // 4.30 m² (right 2250)
                new PlacedPieceInput("sofa-1", "l-shaped-linen-sofa", 3200, 100, 0),  // 4.90 m² (gap 950mm)
                new PlacedPieceInput("table-1", "solid-oak-dining-table", 3200, 2000, 0), // 2.20 m² -> total 11.4 m² = 58.46%
            ]
        );

        var response = await _client.PostAsJsonAsync("/api/v1/floorplan/validate", req);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<FloorplanValidationResult>();
        Assert.NotNull(result);
        Assert.True(result.FloorAreaUtilizationPct > 55.0);
        Assert.False(result.CirculationPass);
        Assert.Equal("congested", result.CirculationStatus);
    }
}
