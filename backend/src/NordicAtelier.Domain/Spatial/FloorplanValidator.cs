using NordicAtelier.Domain.Catalog;

namespace NordicAtelier.Domain.Spatial;

public sealed class FloorplanValidator
{
    public const int MinRoomDimensionMm = 3000;
    public const int MaxRoomDimensionMm = 15000;
    public const int DefaultMinCorridorClearanceMm = AtelierCatalog.DefaultCorridorClearanceMm; // 800mm
    public const double MaxHealthyUtilizationPct = 55.0;

    public (FloorplanValidationResult? Result, IReadOnlyList<string> Errors) Validate(FloorplanValidationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        var errors = new List<string>();
        if (request.RoomWidthMm < MinRoomDimensionMm || request.RoomWidthMm > MaxRoomDimensionMm)
        {
            errors.Add($"RoomWidthMm must be between {MinRoomDimensionMm} and {MaxRoomDimensionMm}.");
        }
        if (request.RoomDepthMm < MinRoomDimensionMm || request.RoomDepthMm > MaxRoomDimensionMm)
        {
            errors.Add($"RoomDepthMm must be between {MinRoomDimensionMm} and {MaxRoomDimensionMm}.");
        }

        var minCorridorMm = request.MinCorridorClearanceMm ?? DefaultMinCorridorClearanceMm;
        if (minCorridorMm < 400 || minCorridorMm > 2000)
        {
            errors.Add("MinCorridorClearanceMm must be between 400 and 2000.");
        }

        var pieces = request.Pieces ?? [];
        var seenInstanceIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var resolved = new List<(BoundingBoxMm Box, FurnitureCatalogItem Catalog)>(pieces.Count);

        foreach (var piece in pieces)
        {
            if (string.IsNullOrWhiteSpace(piece.InstanceId))
            {
                errors.Add("Every placed piece must include a non-empty InstanceId.");
                continue;
            }

            if (!seenInstanceIds.Add(piece.InstanceId))
            {
                errors.Add($"Duplicate InstanceId '{piece.InstanceId}' detected.");
                continue;
            }

            if (!AtelierCatalog.TryGetFurniture(piece.CatalogId, out var catalogItem) || catalogItem is null)
            {
                errors.Add($"Unknown furniture CatalogId '{piece.CatalogId}' on piece '{piece.InstanceId}'.");
                continue;
            }

            if (piece.RotationDeg % 90 != 0)
            {
                errors.Add($"Piece '{piece.InstanceId}' rotation ({piece.RotationDeg}°) must be a multiple of 90°.");
                continue;
            }

            var normalizedRot = ((piece.RotationDeg % 360) + 360) % 360;
            var swapped = normalizedRot is 90 or 270;
            var effWidth = swapped ? catalogItem.DepthMm : catalogItem.WidthMm;
            var effDepth = swapped ? catalogItem.WidthMm : catalogItem.DepthMm;

            var box = new BoundingBoxMm(
                InstanceId: piece.InstanceId,
                CatalogId: catalogItem.Id,
                XMm: piece.XMm,
                YMm: piece.YMm,
                WidthMm: effWidth,
                DepthMm: effDepth,
                RightMm: piece.XMm + effWidth,
                BottomMm: piece.YMm + effDepth,
                RotationDeg: normalizedRot,
                IsRug: catalogItem.IsRug
            );

            resolved.Add((box, catalogItem));
        }

        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var wallOverflows = new List<WallOverflowViolation>();
        var solidEntries = new List<(BoundingBoxMm Box, FurnitureCatalogItem Catalog)>();
        double solidAreaMm2 = 0;
        double rugAreaMm2 = 0;

        foreach (var entry in resolved)
        {
            var box = entry.Box;
            var overflowLeft = Math.Max(0, -box.XMm);
            var overflowTop = Math.Max(0, -box.YMm);
            var overflowRight = Math.Max(0, box.RightMm - request.RoomWidthMm);
            var overflowBottom = Math.Max(0, box.BottomMm - request.RoomDepthMm);
            var maxOverflow = Math.Max(Math.Max(overflowLeft, overflowTop), Math.Max(overflowRight, overflowBottom));

            if (maxOverflow > 0)
            {
                wallOverflows.Add(new WallOverflowViolation(
                    InstanceId: box.InstanceId,
                    CatalogId: box.CatalogId,
                    OverflowLeftMm: overflowLeft,
                    OverflowTopMm: overflowTop,
                    OverflowRightMm: overflowRight,
                    OverflowBottomMm: overflowBottom,
                    MaxOverflowMm: maxOverflow
                ));
            }

            var pieceAreaMm2 = (double)box.WidthMm * box.DepthMm;
            if (box.IsRug)
            {
                rugAreaMm2 += pieceAreaMm2;
            }
            else
            {
                solidAreaMm2 += pieceAreaMm2;
                solidEntries.Add(entry);
            }
        }

        var collisions = new List<CollisionPairResult>();
        var clearanceViolations = new List<ClearanceViolation>();

        for (var i = 0; i < solidEntries.Count; i++)
        {
            var a = solidEntries[i];
            for (var j = i + 1; j < solidEntries.Count; j++)
            {
                var b = solidEntries[j];

                var x1 = Math.Max(a.Box.XMm, b.Box.XMm);
                var y1 = Math.Max(a.Box.YMm, b.Box.YMm);
                var x2 = Math.Min(a.Box.RightMm, b.Box.RightMm);
                var y2 = Math.Min(a.Box.BottomMm, b.Box.BottomMm);
                var overlapW = x2 - x1;
                var overlapD = y2 - y1;

                if (overlapW > 0 && overlapD > 0)
                {
                    var overlapAreaM2 = Math.Round((overlapW * (double)overlapD) / 1_000_000.0, 4);
                    collisions.Add(new CollisionPairResult(
                        PieceAInstanceId: a.Box.InstanceId,
                        PieceBInstanceId: b.Box.InstanceId,
                        OverlapXMm: x1,
                        OverlapYMm: y1,
                        OverlapWidthMm: overlapW,
                        OverlapDepthMm: overlapD,
                        OverlapAreaM2: overlapAreaM2
                    ));
                }
                else
                {
                    var dx = Math.Max(0, Math.Max(a.Box.XMm - b.Box.RightMm, b.Box.XMm - a.Box.RightMm));
                    var dy = Math.Max(0, Math.Max(a.Box.YMm - b.Box.BottomMm, b.Box.YMm - a.Box.BottomMm));
                    var actualGapMm = (int)Math.Round(double.Hypot(dx, dy));
                    var requiredMm = Math.Max(minCorridorMm, Math.Min(a.Catalog.ClearanceMm, b.Catalog.ClearanceMm));

                    if (actualGapMm < requiredMm)
                    {
                        clearanceViolations.Add(new ClearanceViolation(
                            PieceAInstanceId: a.Box.InstanceId,
                            PieceBInstanceId: b.Box.InstanceId,
                            ActualGapMm: actualGapMm,
                            RequiredClearanceMm: requiredMm,
                            DeficitMm: requiredMm - actualGapMm
                        ));
                    }
                }
            }
        }

        var roomAreaM2 = Math.Round((request.RoomWidthMm * (double)request.RoomDepthMm) / 1_000_000.0, 2);
        var solidFootprintM2 = Math.Round(solidAreaMm2 / 1_000_000.0, 2);
        var rugFootprintM2 = Math.Round(rugAreaMm2 / 1_000_000.0, 2);
        var utilizationPct = roomAreaM2 > 0
            ? Math.Round(Math.Min(100.0, (solidFootprintM2 / roomAreaM2) * 100.0), 2)
            : 0.0;
        var freeCirculationPct = Math.Round(Math.Max(0.0, 100.0 - utilizationPct), 2);

        var isValid = collisions.Count == 0 && wallOverflows.Count == 0 && clearanceViolations.Count == 0;
        var circulationPass = isValid && utilizationPct <= MaxHealthyUtilizationPct;

        string status;
        if (collisions.Count > 0 || wallOverflows.Count > 0)
        {
            status = "invalid";
        }
        else if (clearanceViolations.Count > 0 || utilizationPct > MaxHealthyUtilizationPct)
        {
            status = "congested";
        }
        else if (utilizationPct > 40.0)
        {
            status = "balanced";
        }
        else
        {
            status = "optimal";
        }

        var result = new FloorplanValidationResult(
            IsValid: isValid,
            CirculationPass: circulationPass,
            CirculationStatus: status,
            RoomWidthMm: request.RoomWidthMm,
            RoomDepthMm: request.RoomDepthMm,
            MinCorridorClearanceMm: minCorridorMm,
            RoomAreaM2: roomAreaM2,
            SolidFootprintM2: solidFootprintM2,
            RugFootprintM2: rugFootprintM2,
            FloorAreaUtilizationPct: utilizationPct,
            FreeCirculationPct: freeCirculationPct,
            BoundingBoxes: resolved.Select(r => r.Box).ToList(),
            Collisions: collisions,
            WallOverflows: wallOverflows,
            ClearanceViolations: clearanceViolations
        );

        return (result, errors);
    }
}
