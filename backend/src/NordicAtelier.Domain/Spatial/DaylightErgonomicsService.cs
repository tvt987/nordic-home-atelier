namespace NordicAtelier.Domain.Spatial;

public sealed class DaylightErgonomicsService
{
    public const double MinRoomDimM = 2.5;
    public const double MaxRoomDimM = 15.0;
    public const double MinCeilingHeightM = 2.4;
    public const double MaxCeilingHeightM = 5.5;
    public const double MinWwrPct = 15.0;
    public const double MaxWwrPct = 70.0;

    public const double NkbaMinLegM = 1.22;
    public const double NkbaMaxLegM = 2.74;
    public const double NkbaMinPerimeterM = 4.0;
    public const double NkbaMaxPerimeterM = 7.9;
    public const int NkbaMaxEncroachmentCm = 30;
    public const int NkbaDefaultObstructionCm = 45;

    public const double SabineConstant = 0.161;
    public const double Rt60TargetMinSeconds = 0.35;
    public const double Rt60TargetMaxSeconds = 0.55;

    public const double BtuPerWattHour = 3.41214;
    public const double FeetPerMeter = 3.28084;

    private const double MeanSurfaceReflectance = 0.56;
    private const double VisibleSkyAngleDeg = 72.0;
    private const double ExtraterrestrialIrradianceWm2 = 1361.0;

    private sealed record GlazingSpec(double TVis, double Shgc, double UValueWm2K, double FrameFactor);
    private sealed record LatitudeSpec(
        string Id,
        double LatitudeDeg,
        double BaseSkyIlluminanceLux,
        double AtmosphericClarity,
        double BaseCoolingDeltaT
    );

    private static readonly Dictionary<string, int> OrientationAzimuths = new(StringComparer.OrdinalIgnoreCase)
    {
        ["N"] = 0,
        ["NE"] = 45,
        ["E"] = 90,
        ["SE"] = 135,
        ["S"] = 180,
        ["SW"] = 225,
        ["W"] = 270,
        ["NW"] = 315,
    };

    private static readonly Dictionary<string, double> SeasonDeclinations = new(StringComparer.OrdinalIgnoreCase)
    {
        ["summer-solstice"] = 23.44,
        ["equinox"] = 0.0,
        ["winter-solstice"] = -23.44,
    };

    private static readonly Dictionary<string, GlazingSpec> GlazingSpecs = new(StringComparer.OrdinalIgnoreCase)
    {
        ["single-clear"] = new GlazingSpec(0.88, 0.82, 5.8, 0.85),
        ["double-low-e"] = new GlazingSpec(0.70, 0.42, 1.6, 0.82),
        ["triple-nordic-argon"] = new GlazingSpec(0.58, 0.30, 0.85, 0.78),
    };

    private static readonly Dictionary<string, LatitudeSpec> LatitudeSpecs = new(StringComparer.OrdinalIgnoreCase)
    {
        ["saigon"] = new LatitudeSpec("saigon", 10.8, 18500.0, 0.70, 9.0),
        ["copenhagen"] = new LatitudeSpec("copenhagen", 55.7, 10500.0, 0.74, 4.0),
    };

    public (DaylightErgonomicsResponse? Result, IReadOnlyList<string> Errors) Evaluate(DaylightErgonomicsRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var errors = ValidateRequest(request);
        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var daylight = ComputeDaylightSolar(request.Daylight);
        var kitchen = EvaluateNkbaKitchen(request.Kitchen);
        NkbaKitchenResult? optimizedKitchen = null;
        if (request.AutoOptimizeKitchen)
        {
            var optInput = OptimizeNkbaKitchen(request.Kitchen);
            optimizedKitchen = EvaluateNkbaKitchen(optInput);
        }

        var acoustics = ComputeSabineAcoustics(
            daylight.RoomWidthM,
            daylight.RoomDepthM,
            daylight.CeilingHeightM,
            daylight.WindowToWallRatioPct,
            request.Acoustics
        );

        var activeKitchen = optimizedKitchen ?? kitchen;
        var overallPass =
            !string.Equals(daylight.PerformanceGrade, "Critical", StringComparison.Ordinal) &&
            activeKitchen.IsPass &&
            acoustics.InTargetBand;

        return (
            new DaylightErgonomicsResponse(
                Daylight: daylight,
                Kitchen: kitchen,
                OptimizedKitchen: optimizedKitchen,
                Acoustics: acoustics,
                OverallStudioPass: overallPass
            ),
            errors
        );
    }

    public DaylightSolarResult ComputeDaylightSolar(DaylightSolarRequest req)
    {
        var roomWidthM = RoundTo(Math.Clamp(req.RoomWidthM, MinRoomDimM, MaxRoomDimM), 2);
        var roomDepthM = RoundTo(Math.Clamp(req.RoomDepthM, MinRoomDimM, MaxRoomDimM), 2);
        var ceilingHeightM = RoundTo(Math.Clamp(req.CeilingHeightM, MinCeilingHeightM, MaxCeilingHeightM), 2);
        var wwrPct = RoundTo(Math.Clamp(req.WindowToWallRatioPct, MinWwrPct, MaxWwrPct), 1);

        var orientation = req.Orientation.Trim().ToUpperInvariant();
        var facadeAzimuthDeg = OrientationAzimuths[orientation];
        var glazingId = req.GlazingType.Trim().ToLowerInvariant();
        var glazing = GlazingSpecs[glazingId];
        var seasonId = req.Season.Trim().ToLowerInvariant();
        var declinationDeg = SeasonDeclinations[seasonId];
        var latSpec = LatitudeSpecs[req.LatitudePreset.Trim().ToLowerInvariant()];

        var floorAreaM2 = roomWidthM * roomDepthM;
        var facadeWallAreaM2 = roomWidthM * ceilingHeightM;
        var glazingAreaM2 = facadeWallAreaM2 * (wwrPct / 100.0);
        var roomVolumeM3 = floorAreaM2 * ceilingHeightM;
        var totalSurfaceAreaM2 =
            2.0 * (roomWidthM * roomDepthM + roomWidthM * ceilingHeightM + roomDepthM * ceilingHeightM);

        var depthRatio = roomDepthM / ceilingHeightM;
        var depthModifier = Math.Clamp(1.0 / (1.0 + Math.Max(0.0, depthRatio - 1.8) * 0.14), 0.55, 1.0);
        var rawDfPct =
            ((glazing.TVis * glazing.FrameFactor * glazingAreaM2 * VisibleSkyAngleDeg) /
             (totalSurfaceAreaM2 * (1.0 - MeanSurfaceReflectance * MeanSurfaceReflectance))) *
            depthModifier;
        var daylightFactorPct = RoundTo(rawDfPct, 2);

        var phi = DegToRad(latSpec.LatitudeDeg);
        var delta = DegToRad(declinationDeg);

        double peakBeamWm2 = 0.0;
        double peakTotalWm2 = 0.0;
        double peakSolarAltitudeDeg = Math.Clamp(90.0 - Math.Abs(latSpec.LatitudeDeg - declinationDeg), 6.0, 90.0);
        double peakSolarAzimuthDeg = latSpec.LatitudeDeg >= declinationDeg ? 180.0 : 0.0;
        double sumTotalVerticalWm2 = 0.0;
        int daylightHours = 0;

        for (var hr = -5; hr <= 5; hr++)
        {
            var omega = DegToRad(hr * 15.0);
            var sinAlt = Math.Sin(phi) * Math.Sin(delta) + Math.Cos(phi) * Math.Cos(delta) * Math.Cos(omega);
            if (sinAlt <= 0.02)
            {
                continue;
            }

            daylightHours += 1;
            var altRad = Math.Asin(Math.Clamp(sinAlt, -1.0, 1.0));
            var cosAlt = Math.Cos(altRad);
            var cosAzRaw = Math.Clamp(
                (Math.Sin(delta) - sinAlt * Math.Sin(phi)) / Math.Max(1e-6, cosAlt * Math.Cos(phi)),
                -1.0,
                1.0
            );
            var azDeg = RadToDeg(Math.Acos(cosAzRaw));
            if (hr > 0)
            {
                azDeg = 360.0 - azDeg;
            }

            var airMass = 1.0 / Math.Max(sinAlt, 0.12);
            var iDn = ExtraterrestrialIrradianceWm2 * Math.Pow(latSpec.AtmosphericClarity, Math.Pow(airMass, 0.678));
            var cosTheta = cosAlt * Math.Cos(DegToRad(azDeg - facadeAzimuthDeg));
            var iBeamV = iDn * Math.Max(0.0, cosTheta);
            var iDiffuseV = 0.24 * iDn * sinAlt;
            var iTotalV = iBeamV + iDiffuseV;

            sumTotalVerticalWm2 += iTotalV;
            if (iTotalV > peakTotalWm2)
            {
                peakTotalWm2 = iTotalV;
                peakBeamWm2 = iBeamV;
                peakSolarAltitudeDeg = RadToDeg(altRad);
                peakSolarAzimuthDeg = azDeg;
            }
        }

        var avgTotalVerticalWm2 = sumTotalVerticalWm2 / Math.Max(1, daylightHours);

        var seasonLuxFactor = latSpec.Id == "saigon"
            ? seasonId switch
            {
                "summer-solstice" => 1.04,
                "equinox" => 1.08,
                _ => 0.94,
            }
            : seasonId switch
            {
                "summer-solstice" => 1.32,
                "equinox" => 0.92,
                _ => 0.36,
            };

        var orientLuxBoost = 0.82 + 0.38 * (avgTotalVerticalWm2 / 520.0);
        var annualIlluminanceLux = (int)Math.Round(
            (rawDfPct / 100.0) * latSpec.BaseSkyIlluminanceLux * seasonLuxFactor * orientLuxBoost,
            MidpointRounding.AwayFromZero
        );

        var conductiveDeltaT = latSpec.Id == "saigon"
            ? latSpec.BaseCoolingDeltaT * (seasonId switch
            {
                "summer-solstice" => 1.05,
                "equinox" => 1.0,
                _ => 0.78,
            })
            : seasonId == "summer-solstice"
                ? latSpec.BaseCoolingDeltaT
                : 0.0;

        var qSolarW = glazingAreaM2 * glazing.Shgc * peakTotalWm2;
        var qConductiveW = glazingAreaM2 * glazing.UValueWm2K * conductiveDeltaT * 0.35;
        var solarHeatGainWm2 = RoundTo((qSolarW + qConductiveW) / floorAreaM2, 1);
        var solarCoolingLoadBtuM2 = RoundTo(solarHeatGainWm2 * BtuPerWattHour, 1);

        var viewFactor = 0.025 + 0.085 * (wwrPct / MaxWwrPct);
        var verticalEyeLux = peakTotalWm2 * 105.0 * glazing.TVis * glazing.FrameFactor * viewFactor;
        var lowAngleGlareTerm = peakBeamWm2 > 120.0
            ? Math.Max(0.0, (58.0 - peakSolarAltitudeDeg) / 58.0) *
              0.13 *
              (peakBeamWm2 / 650.0) *
              glazing.TVis *
              (0.5 + 0.5 * (wwrPct / MaxWwrPct))
            : 0.0;
        var daylightGlareProbability = RoundTo(
            Math.Clamp(5.87e-5 * verticalEyeLux + 0.16 + lowAngleGlareTerm, 0.16, 0.75),
            3
        );

        var glareVerdict = daylightGlareProbability < 0.35
            ? "Imperceptible"
            : daylightGlareProbability < 0.40
                ? "Perceptible"
                : "Disturbing";

        var windowHeadHeightM = ceilingHeightM * 0.85;
        var rawPenetrationM = peakBeamWm2 > 60.0
            ? windowHeadHeightM / Math.Tan(DegToRad(Math.Max(peakSolarAltitudeDeg, 8.0)))
            : Math.Min(roomDepthM * 0.28, 1.1);
        var sunPenetrationDepthM = RoundTo(Math.Clamp(rawPenetrationM, 0.35, roomDepthM), 2);

        (string LabelEn, string LabelVi, double Decay)[] contourSpecs =
        [
            ("Window Perimeter", "Vùng Sát Cửa Kính", 1.85),
            ("Primary Lounge", "Vùng Tiếp Khách Chính", 1.12),
            ("Mid-Room Core", "Vùng Trung Tâm Phòng", 0.64),
            ("Rear Architectural Wall", "Vùng Tường Hậu", 0.34),
        ];

        var zoneDepth = roomDepthM / 4.0;
        var depthContours = contourSpecs.Select((spec, idx) => new DepthLuxContourResult(
            ZoneIndex: idx,
            LabelEn: spec.LabelEn,
            LabelVi: spec.LabelVi,
            DepthStartM: RoundTo(idx * zoneDepth, 2),
            DepthEndM: RoundTo((idx + 1) * zoneDepth, 2),
            EstimatedLux: Math.Max(15, (int)Math.Round(annualIlluminanceLux * spec.Decay, MidpointRounding.AwayFromZero)),
            DaylightFactorPct: RoundTo(daylightFactorPct * spec.Decay, 2)
        )).ToList();

        string performanceGrade;
        string recommendationEn;
        string recommendationVi;

        if (glareVerdict == "Disturbing" || solarHeatGainWm2 > 110.0)
        {
            performanceGrade = "Critical";
            recommendationEn = glazingId == "single-clear"
                ? "High solar heat gain and disturbing glare detected. Upgrade immediately to Double Low-E or Triple Nordic Argon glazing and add exterior vertical timber louvers."
                : "Direct low-angle sun triggers glare or excess cooling load. Reduce WWR toward 35–42% or pair facade with 1.0m cantilevered brise-soleil and sheer flax screens.";
            recommendationVi = glazingId == "single-clear"
                ? "Cảnh báo bức xạ nhiệt cao và chói lóa khó chịu. Cần nâng cấp ngay lên kính hộp Low-E hoặc kính 3 lớp Argon kết hợp lam gỗ chắn nắng ngoại thất."
                : "Nắng xiên góc thấp gây chói lóa hoặc tải lạnh cao. Nên giảm tỷ lệ cửa kính về 35–42% hoặc bổ sung mái đua 1.0m cùng rèm vải lanh tán xạ.";
        }
        else if (daylightFactorPct < 2.0 || annualIlluminanceLux < 200)
        {
            performanceGrade = "Advisory";
            recommendationEn = "Daylight Factor falls below the 2.0% EN 17037 residential calm threshold. Increase WWR toward 40–50%, raise lintel height, or pair with 3000K high-CRI wall washers.";
            recommendationVi = "Hệ số chiếu sáng tự nhiên dưới chuẩn 2.0% EN 17037. Nên tăng tỷ lệ kính lên 40–50%, nâng cao lanh-tô cửa hoặc kết hợp đèn hắt tường CRI 95+ 3000K.";
        }
        else if (glareVerdict == "Perceptible" || solarHeatGainWm2 > 68.0)
        {
            performanceGrade = "Advisory";
            recommendationEn = "Strong natural daylight with perceptible perimeter glare. Pair glazing with semi-sheer Belgian linen drapery to soften luminance contrast while maintaining views.";
            recommendationVi = "Ánh sáng tự nhiên dồi dào nhưng có độ chói nhẹ sát cửa kính. Nên kết hợp rèm vải lanh Bỉ bán xuyên sáng để làm dịu tương phản mà vẫn giữ tầm nhìn.";
        }
        else
        {
            performanceGrade = "Optimal";
            recommendationEn = "Balanced Scandinavian daylight envelope: meets EN 17037 DF >= 2.0% with imperceptible glare and controlled cooling load.";
            recommendationVi = "Vỏ bao che ánh sáng chuẩn Bắc Âu tối ưu: đạt hệ số DF >= 2.0% theo EN 17037, không gây chói và kiểm soát tốt tải nhiệt làm mát.";
        }

        return new DaylightSolarResult(
            RoomWidthM: roomWidthM,
            RoomDepthM: roomDepthM,
            CeilingHeightM: ceilingHeightM,
            WindowToWallRatioPct: wwrPct,
            FloorAreaM2: RoundTo(floorAreaM2, 2),
            GlazingAreaM2: RoundTo(glazingAreaM2, 2),
            RoomVolumeM3: RoundTo(roomVolumeM3, 2),
            Orientation: orientation,
            FacadeAzimuthDeg: facadeAzimuthDeg,
            GlazingType: glazingId,
            Season: seasonId,
            LatitudePreset: latSpec.Id,
            LatitudeDeg: latSpec.LatitudeDeg,
            SolarDeclinationDeg: declinationDeg,
            PeakSolarAltitudeDeg: RoundTo(peakSolarAltitudeDeg, 1),
            PeakSolarAzimuthDeg: RoundTo(peakSolarAzimuthDeg, 1),
            SunPenetrationDepthM: sunPenetrationDepthM,
            DaylightFactorPct: daylightFactorPct,
            AnnualIlluminanceLux: annualIlluminanceLux,
            DaylightGlareProbability: daylightGlareProbability,
            GlareVerdict: glareVerdict,
            SolarHeatGainWm2: solarHeatGainWm2,
            SolarCoolingLoadBtuM2: solarCoolingLoadBtuM2,
            PerformanceGrade: performanceGrade,
            RecommendationEn: recommendationEn,
            RecommendationVi: recommendationVi,
            DepthContours: depthContours
        );
    }

    public NkbaKitchenResult EvaluateNkbaKitchen(NkbaKitchenRequest req)
    {
        var legA = AuditSingleLeg("sinkToCooktop", "Sink ↔ Cooktop", "Bồn Rửa ↔ Bếp Nấu", req.SinkToCooktopM);
        var legB = AuditSingleLeg("cooktopToFridge", "Cooktop ↔ Fridge", "Bếp Nấu ↔ Tủ Lạnh", req.CooktopToFridgeM);
        var legC = AuditSingleLeg("fridgeToSink", "Fridge ↔ Sink", "Tủ Lạnh ↔ Bồn Rửa", req.FridgeToSinkM);
        IReadOnlyList<NkbaLegAuditResult> legs = [legA, legB, legC];

        var perimeterM = RoundTo(legA.LengthM + legB.LengthM + legC.LengthM, 2);
        var perimeterFt = RoundTo(perimeterM * FeetPerMeter, 1);

        double perimeterDeltaM = 0.0;
        if (perimeterM < NkbaMinPerimeterM)
        {
            perimeterDeltaM = RoundTo(NkbaMinPerimeterM - perimeterM, 2);
        }
        else if (perimeterM > NkbaMaxPerimeterM)
        {
            perimeterDeltaM = RoundTo(NkbaMaxPerimeterM - perimeterM, 2);
        }
        var perimeterPass = perimeterDeltaM == 0.0;

        var rawEncroachmentCm = req.IslandEncroachmentCm.HasValue
            ? Math.Clamp(req.IslandEncroachmentCm.Value, 0, 120)
            : 0;
        var encroachmentCm = req.IslandObstruction
            ? Math.Max(NkbaDefaultObstructionCm, rawEncroachmentCm)
            : rawEncroachmentCm;
        var effectiveObstruction = encroachmentCm > NkbaMaxEncroachmentCm;
        var obstructionPass = !effectiveObstruction;

        var triangleGeometryValid =
            legA.LengthM + legB.LengthM > legC.LengthM &&
            legB.LengthM + legC.LengthM > legA.LengthM &&
            legC.LengthM + legA.LengthM > legB.LengthM;

        var legFailures = legs.Count(l => !l.Pass);
        var violationCount = legFailures + (perimeterPass ? 0 : 1) + (obstructionPass ? 0 : 1);
        var isPass = violationCount == 0;
        var verdict = isPass ? "ERGONOMIC PASS" : "VIOLATION";

        var summaryEn = isPass
            ? $"All 3 kitchen work-triangle legs ({perimeterM:F2}m perimeter) comply with NKBA 1.22–2.74m leg & 4.0–7.9m perimeter standards with unobstructed flow."
            : $"{violationCount} NKBA architectural violation{(violationCount > 1 ? "s" : "")} detected. Click Auto-Optimize to project legs and island setback strictly into NKBA spec.";
        var summaryVi = isPass
            ? $"Cả 3 cạnh tam giác bếp (chu vi {perimeterM:F2}m) đều đạt chuẩn NKBA (cạnh 1.22–2.74m, chu vi 4.0–7.9m) và không bị đảo bếp cản lối."
            : $"Phát hiện {violationCount} vi phạm chuẩn công thái NKBA. Bấm Tự Động Tối Ưu để hiệu chỉnh ngay 3 cạnh và khoảng lùi đảo bếp về chuẩn.";

        return new NkbaKitchenResult(
            Verdict: verdict,
            IsPass: isPass,
            ViolationCount: violationCount,
            Legs: legs,
            PerimeterM: perimeterM,
            PerimeterFt: perimeterFt,
            PerimeterPass: perimeterPass,
            PerimeterDeltaM: perimeterDeltaM,
            IslandObstruction: effectiveObstruction,
            IslandEncroachmentCm: encroachmentCm,
            ObstructionPass: obstructionPass,
            TriangleGeometryValid: triangleGeometryValid,
            SummaryEn: summaryEn,
            SummaryVi: summaryVi
        );
    }

    public NkbaKitchenRequest OptimizeNkbaKitchen(NkbaKitchenRequest input)
    {
        double[] legs =
        [
            Math.Clamp(input.SinkToCooktopM, NkbaMinLegM, NkbaMaxLegM),
            Math.Clamp(input.CooktopToFridgeM, NkbaMinLegM, NkbaMaxLegM),
            Math.Clamp(input.FridgeToSinkM, NkbaMinLegM, NkbaMaxLegM),
        ];

        for (var iter = 0; iter < 4; iter++)
        {
            var sum = legs[0] + legs[1] + legs[2];
            if (sum < NkbaMinPerimeterM)
            {
                var deficit = NkbaMinPerimeterM - sum;
                double[] slack =
                [
                    Math.Max(0.0, NkbaMaxLegM - legs[0]),
                    Math.Max(0.0, NkbaMaxLegM - legs[1]),
                    Math.Max(0.0, NkbaMaxLegM - legs[2]),
                ];
                var totalSlack = slack[0] + slack[1] + slack[2];
                if (totalSlack > 1e-6)
                {
                    for (var i = 0; i < 3; i++)
                    {
                        legs[i] = Math.Clamp(legs[i] + deficit * (slack[i] / totalSlack), NkbaMinLegM, NkbaMaxLegM);
                    }
                }
            }
            else if (sum > NkbaMaxPerimeterM)
            {
                var excess = sum - NkbaMaxPerimeterM;
                double[] slack =
                [
                    Math.Max(0.0, legs[0] - NkbaMinLegM),
                    Math.Max(0.0, legs[1] - NkbaMinLegM),
                    Math.Max(0.0, legs[2] - NkbaMinLegM),
                ];
                var totalSlack = slack[0] + slack[1] + slack[2];
                if (totalSlack > 1e-6)
                {
                    for (var i = 0; i < 3; i++)
                    {
                        legs[i] = Math.Clamp(legs[i] - excess * (slack[i] / totalSlack), NkbaMinLegM, NkbaMaxLegM);
                    }
                }
            }
            else
            {
                break;
            }
        }

        var maxIdx = 0;
        if (legs[1] > legs[maxIdx]) maxIdx = 1;
        if (legs[2] > legs[maxIdx]) maxIdx = 2;
        var otherIdxs = new[] { 0, 1, 2 }.Where(i => i != maxIdx).ToArray();
        var otherSum = legs[otherIdxs[0]] + legs[otherIdxs[1]];
        if (legs[maxIdx] >= otherSum - 0.15)
        {
            var needed = legs[maxIdx] - (otherSum - 0.15);
            var reduceMax = Math.Min(needed * 0.5, legs[maxIdx] - NkbaMinLegM);
            legs[maxIdx] -= reduceMax;
            var boostEach = (needed - reduceMax) * 0.5;
            foreach (var oi in otherIdxs)
            {
                legs[oi] = Math.Clamp(legs[oi] + boostEach, NkbaMinLegM, NkbaMaxLegM);
            }
        }

        double[] rounded =
        [
            RoundTo(Math.Clamp(legs[0], NkbaMinLegM, NkbaMaxLegM), 2),
            RoundTo(Math.Clamp(legs[1], NkbaMinLegM, NkbaMaxLegM), 2),
            RoundTo(Math.Clamp(legs[2], NkbaMinLegM, NkbaMaxLegM), 2),
        ];

        var roundedSum = RoundTo(rounded[0] + rounded[1] + rounded[2], 2);
        if (roundedSum < NkbaMinPerimeterM)
        {
            var gap = RoundTo(NkbaMinPerimeterM - roundedSum, 2);
            for (var i = 0; i < 3 && roundedSum < NkbaMinPerimeterM; i++)
            {
                var room = RoundTo(NkbaMaxLegM - rounded[i], 2);
                var add = Math.Min(room, gap);
                rounded[i] = RoundTo(rounded[i] + add, 2);
                roundedSum = RoundTo(rounded[0] + rounded[1] + rounded[2], 2);
            }
        }
        else if (roundedSum > NkbaMaxPerimeterM)
        {
            var gap = RoundTo(roundedSum - NkbaMaxPerimeterM, 2);
            for (var i = 0; i < 3 && roundedSum > NkbaMaxPerimeterM; i++)
            {
                var room = RoundTo(rounded[i] - NkbaMinLegM, 2);
                var sub = Math.Min(room, gap);
                rounded[i] = RoundTo(rounded[i] - sub, 2);
                roundedSum = RoundTo(rounded[0] + rounded[1] + rounded[2], 2);
            }
        }

        return new NkbaKitchenRequest(
            SinkToCooktopM: rounded[0],
            CooktopToFridgeM: rounded[1],
            FridgeToSinkM: rounded[2],
            IslandObstruction: false,
            IslandEncroachmentCm: 0
        );
    }

    public SabineAcousticsResult ComputeSabineAcoustics(
        double roomWidthM,
        double roomDepthM,
        double ceilingHeightM,
        double windowToWallRatioPct,
        SabineAcousticsRequest req)
    {
        var w = RoundTo(Math.Clamp(roomWidthM, MinRoomDimM, MaxRoomDimM), 2);
        var d = RoundTo(Math.Clamp(roomDepthM, MinRoomDimM, MaxRoomDimM), 2);
        var h = RoundTo(Math.Clamp(ceilingHeightM, MinCeilingHeightM, MaxCeilingHeightM), 2);
        var wwr = RoundTo(Math.Clamp(windowToWallRatioPct, MinWwrPct, MaxWwrPct), 1);

        var oakSlatsPct = Math.Clamp(req.OakSlatsWallPct, 0.0, 80.0);
        var drapePct = Math.Clamp(req.BoucleDraperyPct, 0.0, 100.0);
        var rugPct = Math.Clamp(req.WoolRugFloorPct, 0.0, 85.0);
        var microPct = Math.Clamp(req.ExposedMicrocementPct, 0.0, 100.0);

        var floorAreaM2 = w * d;
        var ceilingAreaM2 = floorAreaM2;
        var roomVolumeM3 = floorAreaM2 * h;
        var facadeWallAreaM2 = w * h;
        var glazingAreaM2 = facadeWallAreaM2 * (wwr / 100.0);
        var solidWallAreaM2 = 2.0 * (w + d) * h - glazingAreaM2;

        var oakSlatsAreaM2 = solidWallAreaM2 * (oakSlatsPct / 100.0);
        var remWallAreaM2 = solidWallAreaM2 - oakSlatsAreaM2;
        var wallMicroAreaM2 = remWallAreaM2 * (microPct / 100.0);
        var wallLimeAreaM2 = remWallAreaM2 - wallMicroAreaM2;

        var drapeAreaM2 = glazingAreaM2 * (drapePct / 100.0);
        var bareGlazingAreaM2 = glazingAreaM2 - drapeAreaM2;

        var woolRugAreaM2 = floorAreaM2 * (rugPct / 100.0);
        var remFloorAreaM2 = floorAreaM2 - woolRugAreaM2;
        var floorMicroAreaM2 = remFloorAreaM2 * (microPct / 100.0);
        var floorOakAreaM2 = remFloorAreaM2 - floorMicroAreaM2;

        const double alphaOakSlats = 0.68;
        const double alphaDrapery = 0.55;
        const double alphaWoolRug = 0.42;
        const double alphaMicrocement = 0.03;
        const double alphaLimewash = 0.07;
        const double alphaOakFloor = 0.08;
        const double alphaBareGlazing = 0.04;
        const double alphaCeiling = 0.08;

        var oakSlatsSabins = oakSlatsAreaM2 * alphaOakSlats;
        var draperySabins = drapeAreaM2 * alphaDrapery;
        var woolRugSabins = woolRugAreaM2 * alphaWoolRug;
        var microAreaM2 = wallMicroAreaM2 + floorMicroAreaM2;
        var microSabins = microAreaM2 * alphaMicrocement;

        var shellAreaM2 = wallLimeAreaM2 + floorOakAreaM2 + bareGlazingAreaM2 + ceilingAreaM2;
        var furnitureSabins = floorAreaM2 * 0.08;
        var shellSabins =
            wallLimeAreaM2 * alphaLimewash +
            floorOakAreaM2 * alphaOakFloor +
            bareGlazingAreaM2 * alphaBareGlazing +
            ceilingAreaM2 * alphaCeiling +
            furnitureSabins;

        var totalAbsorptionSabins = Math.Max(
            1.0,
            oakSlatsSabins + draperySabins + woolRugSabins + microSabins + shellSabins
        );

        var rt60Seconds = RoundTo((SabineConstant * roomVolumeM3) / totalAbsorptionSabins, 2);

        string verdict;
        double deltaToTarget;
        string recEn;
        string recVi;

        if (rt60Seconds < Rt60TargetMinSeconds)
        {
            verdict = "Over-Damped";
            deltaToTarget = RoundTo(rt60Seconds - Rt60TargetMinSeconds, 2);
            recEn = "Acoustic absorption exceeds living-room liveliness (studio-dry feel). Expose more solid timber or lime plaster surfaces to restore warm acoustic presence.";
            recVi = "Phòng bị hút âm quá mức (cảm giác khô như phòng thu). Nên tăng tỷ lệ bề mặt gỗ tự nhiên hoặc tường vữa khoáng để giữ độ vang ấm áp dễ chịu.";
        }
        else if (rt60Seconds <= Rt60TargetMaxSeconds)
        {
            verdict = "Scandinavian Calm";
            deltaToTarget = 0.0;
            recEn = "Optimal Scandinavian Calm acoustic band (0.35s–0.55s): effortless conversation clarity with tactile material warmth.";
            recVi = "Đạt chuẩn tĩnh lặng Bắc Âu (0.35s–0.55s): giọng nói rõ nét tự nhiên, triệt tiêu tiếng vang chói mà vẫn giữ độ ấm không gian.";
        }
        else
        {
            verdict = "Reverberant";
            deltaToTarget = RoundTo(rt60Seconds - Rt60TargetMaxSeconds, 2);
            recEn = "Excessive flutter echo from hard surfaces. Add Nordic Oak acoustic felt slats, heavier bouclé drapery, or a hand-loomed wool rug to bring RT60 under 0.55s.";
            recVi = "Không gian bị vang dội do nhiều bề mặt cứng. Hãy tăng tỷ lệ nan gỗ sồi tiêu âm, rèm vải bouclé dày hoặc thảm len dệt tay để kéo RT60 xuống dưới 0.55s.";
        }

        SabineMaterialContributionResult MakeEntry(
            string id,
            string labelEn,
            string labelVi,
            double area,
            double alpha,
            double sabins) => new(
                Id: id,
                LabelEn: labelEn,
                LabelVi: labelVi,
                SurfaceAreaM2: RoundTo(area, 2),
                AlphaCoeff: RoundTo(alpha, 2),
                SabinsM2: RoundTo(sabins, 2),
                SharePct: RoundTo((sabins / totalAbsorptionSabins) * 100.0, 1)
            );

        IReadOnlyList<SabineMaterialContributionResult> contributions =
        [
            MakeEntry("oakSlats", "Nordic Oak Acoustic Slats", "Nan Gỗ Sồi Tiêu Âm", oakSlatsAreaM2, alphaOakSlats, oakSlatsSabins),
            MakeEntry("boucleDrapery", "Bouclé Drapery", "Rèm Vải Bouclé Nặng", drapeAreaM2, alphaDrapery, draperySabins),
            MakeEntry("woolRug", "Hand-Loomed Wool Rug", "Thảm Len Dệt Tay", woolRugAreaM2, alphaWoolRug, woolRugSabins),
            MakeEntry("exposedMicrocement", "Exposed Microcement", "Bề Mặt Microcement Thô", microAreaM2, alphaMicrocement, microSabins),
            MakeEntry("architecturalShell", "Ceiling, Limewash & Seating", "Trần, Vữa Khoáng & Nội Thất", shellAreaM2, shellAreaM2 > 0 ? shellSabins / shellAreaM2 : 0.08, shellSabins),
        ];

        return new SabineAcousticsResult(
            RoomVolumeM3: RoundTo(roomVolumeM3, 2),
            TotalAbsorptionSabins: RoundTo(totalAbsorptionSabins, 2),
            Rt60Seconds: rt60Seconds,
            TargetMinSeconds: Rt60TargetMinSeconds,
            TargetMaxSeconds: Rt60TargetMaxSeconds,
            InTargetBand: verdict == "Scandinavian Calm",
            Verdict: verdict,
            DeltaToTargetSeconds: deltaToTarget,
            Contributions: contributions,
            RecommendationEn: recEn,
            RecommendationVi: recVi
        );
    }

    private static NkbaLegAuditResult AuditSingleLeg(string id, string labelEn, string labelVi, double rawLengthM)
    {
        var lengthM = RoundTo(Math.Clamp(rawLengthM, 0.5, 6.0), 2);
        var status = "pass";
        double deltaM = 0.0;

        if (lengthM < NkbaMinLegM)
        {
            status = "too-short";
            deltaM = RoundTo(NkbaMinLegM - lengthM, 2);
        }
        else if (lengthM > NkbaMaxLegM)
        {
            status = "too-long";
            deltaM = RoundTo(NkbaMaxLegM - lengthM, 2);
        }

        return new NkbaLegAuditResult(
            Id: id,
            LabelEn: labelEn,
            LabelVi: labelVi,
            LengthM: lengthM,
            LengthFt: RoundTo(lengthM * FeetPerMeter, 1),
            Status: status,
            Pass: status == "pass",
            DeltaM: deltaM
        );
    }

    private static List<string> ValidateRequest(DaylightErgonomicsRequest request)
    {
        var errors = new List<string>();
        if (request.Daylight is null)
        {
            errors.Add("Daylight payload is required.");
        }
        else
        {
            var d = request.Daylight;
            if (d.RoomWidthM < MinRoomDimM || d.RoomWidthM > MaxRoomDimM)
                errors.Add($"RoomWidthM must be between {MinRoomDimM} and {MaxRoomDimM}.");
            if (d.RoomDepthM < MinRoomDimM || d.RoomDepthM > MaxRoomDimM)
                errors.Add($"RoomDepthM must be between {MinRoomDimM} and {MaxRoomDimM}.");
            if (d.CeilingHeightM < MinCeilingHeightM || d.CeilingHeightM > MaxCeilingHeightM)
                errors.Add($"CeilingHeightM must be between {MinCeilingHeightM} and {MaxCeilingHeightM}.");
            if (d.WindowToWallRatioPct < MinWwrPct || d.WindowToWallRatioPct > MaxWwrPct)
                errors.Add($"WindowToWallRatioPct must be between {MinWwrPct} and {MaxWwrPct}.");
            if (string.IsNullOrWhiteSpace(d.Orientation) || !OrientationAzimuths.ContainsKey(d.Orientation.Trim()))
                errors.Add("Orientation must be one of N, NE, E, SE, S, SW, W, NW.");
            if (string.IsNullOrWhiteSpace(d.GlazingType) || !GlazingSpecs.ContainsKey(d.GlazingType.Trim()))
                errors.Add("GlazingType must be one of single-clear, double-low-e, triple-nordic-argon.");
            if (string.IsNullOrWhiteSpace(d.Season) || !SeasonDeclinations.ContainsKey(d.Season.Trim()))
                errors.Add("Season must be one of summer-solstice, equinox, winter-solstice.");
            if (string.IsNullOrWhiteSpace(d.LatitudePreset) || !LatitudeSpecs.ContainsKey(d.LatitudePreset.Trim()))
                errors.Add("LatitudePreset must be one of saigon, copenhagen.");
        }

        if (request.Kitchen is null)
        {
            errors.Add("Kitchen payload is required.");
        }
        else
        {
            var k = request.Kitchen;
            if (k.SinkToCooktopM < 0.5 || k.SinkToCooktopM > 6.0)
                errors.Add("SinkToCooktopM must be between 0.5 and 6.0 meters.");
            if (k.CooktopToFridgeM < 0.5 || k.CooktopToFridgeM > 6.0)
                errors.Add("CooktopToFridgeM must be between 0.5 and 6.0 meters.");
            if (k.FridgeToSinkM < 0.5 || k.FridgeToSinkM > 6.0)
                errors.Add("FridgeToSinkM must be between 0.5 and 6.0 meters.");
            if (k.IslandEncroachmentCm.HasValue && (k.IslandEncroachmentCm.Value < 0 || k.IslandEncroachmentCm.Value > 120))
                errors.Add("IslandEncroachmentCm must be between 0 and 120 cm.");
        }

        if (request.Acoustics is null)
        {
            errors.Add("Acoustics payload is required.");
        }
        else
        {
            var a = request.Acoustics;
            if (a.OakSlatsWallPct < 0 || a.OakSlatsWallPct > 80)
                errors.Add("OakSlatsWallPct must be between 0 and 80.");
            if (a.BoucleDraperyPct < 0 || a.BoucleDraperyPct > 100)
                errors.Add("BoucleDraperyPct must be between 0 and 100.");
            if (a.WoolRugFloorPct < 0 || a.WoolRugFloorPct > 85)
                errors.Add("WoolRugFloorPct must be between 0 and 85.");
            if (a.ExposedMicrocementPct < 0 || a.ExposedMicrocementPct > 100)
                errors.Add("ExposedMicrocementPct must be between 0 and 100.");
        }

        return errors;
    }

    private static double DegToRad(double deg) => deg * Math.PI / 180.0;
    private static double RadToDeg(double rad) => rad * 180.0 / Math.PI;
    private static double RoundTo(double value, int decimals) =>
        Math.Round(value, decimals, MidpointRounding.AwayFromZero);
}
