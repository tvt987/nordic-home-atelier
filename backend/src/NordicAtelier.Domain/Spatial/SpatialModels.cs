namespace NordicAtelier.Domain.Spatial;

public sealed record PlacedPieceInput(
    string InstanceId,
    string CatalogId,
    int XMm,
    int YMm,
    int RotationDeg = 0
);

public sealed record FloorplanValidationRequest(
    int RoomWidthMm,
    int RoomDepthMm,
    IReadOnlyList<PlacedPieceInput> Pieces,
    int? MinCorridorClearanceMm = null
);

public sealed record BoundingBoxMm(
    string InstanceId,
    string CatalogId,
    int XMm,
    int YMm,
    int WidthMm,
    int DepthMm,
    int RightMm,
    int BottomMm,
    int RotationDeg,
    bool IsRug
);

public sealed record CollisionPairResult(
    string PieceAInstanceId,
    string PieceBInstanceId,
    int OverlapXMm,
    int OverlapYMm,
    int OverlapWidthMm,
    int OverlapDepthMm,
    double OverlapAreaM2
);

public sealed record WallOverflowViolation(
    string InstanceId,
    string CatalogId,
    int OverflowLeftMm,
    int OverflowTopMm,
    int OverflowRightMm,
    int OverflowBottomMm,
    int MaxOverflowMm
);

public sealed record ClearanceViolation(
    string PieceAInstanceId,
    string PieceBInstanceId,
    int ActualGapMm,
    int RequiredClearanceMm,
    int DeficitMm
);

public sealed record FloorplanValidationResult(
    bool IsValid,
    bool CirculationPass,
    string CirculationStatus,
    int RoomWidthMm,
    int RoomDepthMm,
    int MinCorridorClearanceMm,
    double RoomAreaM2,
    double SolidFootprintM2,
    double RugFootprintM2,
    double FloorAreaUtilizationPct,
    double FreeCirculationPct,
    IReadOnlyList<BoundingBoxMm> BoundingBoxes,
    IReadOnlyList<CollisionPairResult> Collisions,
    IReadOnlyList<WallOverflowViolation> WallOverflows,
    IReadOnlyList<ClearanceViolation> ClearanceViolations
);
