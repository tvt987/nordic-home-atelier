namespace NordicAtelier.Domain.Spatial;

public sealed record DaylightSolarRequest(
    double RoomWidthM,
    double RoomDepthM,
    double CeilingHeightM,
    double WindowToWallRatioPct,
    string Orientation,
    string GlazingType,
    string Season,
    string LatitudePreset
);

public sealed record NkbaKitchenRequest(
    double SinkToCooktopM,
    double CooktopToFridgeM,
    double FridgeToSinkM,
    bool IslandObstruction = false,
    int? IslandEncroachmentCm = null
);

public sealed record SabineAcousticsRequest(
    double OakSlatsWallPct,
    double BoucleDraperyPct,
    double WoolRugFloorPct,
    double ExposedMicrocementPct
);

public sealed record DaylightErgonomicsRequest(
    DaylightSolarRequest Daylight,
    NkbaKitchenRequest Kitchen,
    SabineAcousticsRequest Acoustics,
    bool AutoOptimizeKitchen = false
);

public sealed record DepthLuxContourResult(
    int ZoneIndex,
    string LabelEn,
    string LabelVi,
    double DepthStartM,
    double DepthEndM,
    int EstimatedLux,
    double DaylightFactorPct
);

public sealed record DaylightSolarResult(
    double RoomWidthM,
    double RoomDepthM,
    double CeilingHeightM,
    double WindowToWallRatioPct,
    double FloorAreaM2,
    double GlazingAreaM2,
    double RoomVolumeM3,
    string Orientation,
    int FacadeAzimuthDeg,
    string GlazingType,
    string Season,
    string LatitudePreset,
    double LatitudeDeg,
    double SolarDeclinationDeg,
    double PeakSolarAltitudeDeg,
    double PeakSolarAzimuthDeg,
    double SunPenetrationDepthM,
    double DaylightFactorPct,
    int AnnualIlluminanceLux,
    double DaylightGlareProbability,
    string GlareVerdict,
    double SolarHeatGainWm2,
    double SolarCoolingLoadBtuM2,
    string PerformanceGrade,
    string RecommendationEn,
    string RecommendationVi,
    IReadOnlyList<DepthLuxContourResult> DepthContours
);

public sealed record NkbaLegAuditResult(
    string Id,
    string LabelEn,
    string LabelVi,
    double LengthM,
    double LengthFt,
    string Status,
    bool Pass,
    double DeltaM
);

public sealed record NkbaKitchenResult(
    string Verdict,
    bool IsPass,
    int ViolationCount,
    IReadOnlyList<NkbaLegAuditResult> Legs,
    double PerimeterM,
    double PerimeterFt,
    bool PerimeterPass,
    double PerimeterDeltaM,
    bool IslandObstruction,
    int IslandEncroachmentCm,
    bool ObstructionPass,
    bool TriangleGeometryValid,
    string SummaryEn,
    string SummaryVi
);

public sealed record SabineMaterialContributionResult(
    string Id,
    string LabelEn,
    string LabelVi,
    double SurfaceAreaM2,
    double AlphaCoeff,
    double SabinsM2,
    double SharePct
);

public sealed record SabineAcousticsResult(
    double RoomVolumeM3,
    double TotalAbsorptionSabins,
    double Rt60Seconds,
    double TargetMinSeconds,
    double TargetMaxSeconds,
    bool InTargetBand,
    string Verdict,
    double DeltaToTargetSeconds,
    IReadOnlyList<SabineMaterialContributionResult> Contributions,
    string RecommendationEn,
    string RecommendationVi
);

public sealed record DaylightErgonomicsResponse(
    DaylightSolarResult Daylight,
    NkbaKitchenResult Kitchen,
    NkbaKitchenResult? OptimizedKitchen,
    SabineAcousticsResult Acoustics,
    bool OverallStudioPass
);
