using NordicAtelier.Domain.Boq;
using NordicAtelier.Domain.Catalog;
using NordicAtelier.Domain.Consultations;
using NordicAtelier.Domain.Spatial;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddCors(options =>
{
    options.AddPolicy("AtelierFrontend", policy =>
    {
        policy
            .WithOrigins(
                "http://localhost:4340",
                "http://127.0.0.1:4340",
                "http://localhost:8080",
                "https://tvt987.github.io"
            )
            .AllowAnyHeader()
            .AllowAnyMethod()
            .WithExposedHeaders("X-Idempotent-Replay", "Location");
    });
});

builder.Services.AddSingleton<FloorplanValidator>();
builder.Services.AddSingleton<DaylightErgonomicsService>();
builder.Services.AddSingleton<TurnkeyBoqCalculator>();
builder.Services.AddSingleton<IConsultationBookingStore, InMemoryConsultationBookingStore>();

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors("AtelierFrontend");

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "nordic-atelier-api",
    version = "3.0.0",
    runtime = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription,
    timestampUtc = DateTimeOffset.UtcNow,
}));

var v1 = app.MapGroup("/api/v1");

v1.MapGet("/catalog/furniture", () => Results.Ok(new
{
    currency = "VND",
    vndPerUsd = AtelierCatalog.VndPerUsd,
    defaultCorridorClearanceMm = AtelierCatalog.DefaultCorridorClearanceMm,
    furniture = AtelierCatalog.Furniture,
    woodFinishes = AtelierCatalog.WoodFinishes,
    fabricFinishes = AtelierCatalog.FabricFinishes,
    surfaceCategories = AtelierCatalog.SurfaceCategories,
    surfaceFinishes = AtelierCatalog.SurfaceFinishes,
}));

v1.MapPost("/floorplan/validate", (FloorplanValidationRequest request, FloorplanValidator validator) =>
{
    var (result, errors) = validator.Validate(request);
    if (errors.Count > 0 || result is null)
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]> { ["floorplan"] = errors.ToArray() },
            title: "Invalid floorplan validation request",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    return Results.Ok(result);
});

v1.MapPost("/spatial/daylight-ergonomics", (
    DaylightErgonomicsRequest request,
    DaylightErgonomicsService service) =>
{
    var (result, errors) = service.Evaluate(request);
    if (errors.Count > 0 || result is null)
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]> { ["daylightErgonomics"] = errors.ToArray() },
            title: "Invalid daylight, ergonomics, or acoustics request",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    return Results.Ok(result);
});

v1.MapPost("/boq/calculate", (BoqCalculationRequest request, TurnkeyBoqCalculator calculator) =>
{
    var (result, errors) = calculator.Calculate(request);
    if (errors.Count > 0 || result is null)
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]> { ["boq"] = errors.ToArray() },
            title: "Invalid BOQ calculation request",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    return Results.Ok(result);
});

v1.MapPost("/consultations/reserve", (
    HttpRequest httpRequest,
    HttpResponse httpResponse,
    ConsultationReservationRequest request,
    IConsultationBookingStore store) =>
{
    if (!httpRequest.Headers.TryGetValue("Idempotency-Key", out var keyValues) ||
        string.IsNullOrWhiteSpace(keyValues.ToString()))
    {
        return Results.Problem(
            title: "Missing Idempotency-Key header",
            detail: "A unique non-empty 'Idempotency-Key' header is required to reserve a studio architect consultation slot.",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    var idempotencyKey = keyValues.ToString().Trim();
    if (idempotencyKey.Length > 128)
    {
        return Results.Problem(
            title: "Invalid Idempotency-Key header",
            detail: "Idempotency-Key must not exceed 128 characters.",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    var validationErrors = ValidateConsultationRequest(request);
    if (validationErrors.Count > 0)
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]> { ["consultation"] = validationErrors.ToArray() },
            title: "Invalid consultation reservation payload",
            statusCode: StatusCodes.Status400BadRequest
        );
    }

    var outcome = store.Reserve(idempotencyKey, request);

    return outcome.Kind switch
    {
        ReservationOutcomeKind.Created => CreatedWithReplayHeader(httpResponse, outcome.Reservation!),
        ReservationOutcomeKind.IdempotentReplay => OkWithReplayHeader(httpResponse, outcome.Reservation!),
        ReservationOutcomeKind.IdempotencyKeyPayloadMismatch => Results.Problem(
            title: "Idempotency-Key payload mismatch",
            detail: outcome.ErrorMessage,
            statusCode: StatusCodes.Status409Conflict
        ),
        ReservationOutcomeKind.SlotConflict => Results.Problem(
            title: "Studio consultation slot conflict",
            detail: outcome.ErrorMessage,
            statusCode: StatusCodes.Status409Conflict
        ),
        _ => Results.Problem(statusCode: StatusCodes.Status500InternalServerError),
    };
});

v1.MapGet("/consultations/{reservationId}", (string reservationId, IConsultationBookingStore store) =>
{
    var record = store.GetById(reservationId);
    return record is null
        ? Results.Problem(
            title: "Consultation reservation not found",
            statusCode: StatusCodes.Status404NotFound)
        : Results.Ok(record);
});

app.Run();

static IResult CreatedWithReplayHeader(HttpResponse response, ConsultationReservationRecord record)
{
    response.Headers["X-Idempotent-Replay"] = "false";
    return Results.Created($"/api/v1/consultations/{record.ReservationId}", record);
}

static IResult OkWithReplayHeader(HttpResponse response, ConsultationReservationRecord record)
{
    response.Headers["X-Idempotent-Replay"] = "true";
    return Results.Ok(record);
}

static List<string> ValidateConsultationRequest(ConsultationReservationRequest request)
{
    var errors = new List<string>();
    if (string.IsNullOrWhiteSpace(request.SlotId))
    {
        errors.Add("SlotId is required.");
    }
    if (string.IsNullOrWhiteSpace(request.StudioLocation))
    {
        errors.Add("StudioLocation is required.");
    }
    if (string.IsNullOrWhiteSpace(request.ClientName))
    {
        errors.Add("ClientName is required.");
    }
    if (string.IsNullOrWhiteSpace(request.ClientEmail) || !request.ClientEmail.Contains('@'))
    {
        errors.Add("A valid ClientEmail is required.");
    }
    if (string.IsNullOrWhiteSpace(request.ProposalCode))
    {
        errors.Add("ProposalCode is required.");
    }
    if (request.SlotStartUtc == default)
    {
        errors.Add("SlotStartUtc must be a valid ISO-8601 timestamp.");
    }
    return errors;
}

public partial class Program;
