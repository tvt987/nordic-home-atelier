using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace NordicAtelier.Domain.Consultations;

public interface IConsultationBookingStore
{
    ReservationOutcome Reserve(string idempotencyKey, ConsultationReservationRequest request);
    ConsultationReservationRecord? GetById(string reservationId);
    IReadOnlyList<ConsultationReservationRecord> ListAll();
}

/// <summary>
/// Thread-safe in-memory atomic consultation slot booking store implementing
/// strict Idempotency-Key deduplication with SHA-256 request fingerprint verification
/// and single-winner slot locking under high-concurrency races.
/// </summary>
public sealed class InMemoryConsultationBookingStore : IConsultationBookingStore
{
    private readonly Lock _syncRoot = new();
    private readonly Dictionary<string, (string RequestHash, ConsultationReservationRecord Record)> _byIdempotencyKey =
        new(StringComparer.Ordinal);
    private readonly Dictionary<string, ConsultationReservationRecord> _bySlotKey =
        new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, ConsultationReservationRecord> _byReservationId =
        new(StringComparer.OrdinalIgnoreCase);

    public ReservationOutcome Reserve(string idempotencyKey, ConsultationReservationRequest request)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(idempotencyKey);
        ArgumentNullException.ThrowIfNull(request);

        var trimmedKey = idempotencyKey.Trim();
        var canonicalSlotKey = BuildSlotKey(request.StudioLocation, request.SlotId);
        var payloadHash = ComputePayloadHash(request);

        lock (_syncRoot)
        {
            if (_byIdempotencyKey.TryGetValue(trimmedKey, out var existingEntry))
            {
                if (!string.Equals(existingEntry.RequestHash, payloadHash, StringComparison.Ordinal))
                {
                    return new ReservationOutcome(
                        ReservationOutcomeKind.IdempotencyKeyPayloadMismatch,
                        null,
                        $"Idempotency-Key '{trimmedKey}' was previously used with a different reservation payload."
                    );
                }

                return new ReservationOutcome(
                    ReservationOutcomeKind.IdempotentReplay,
                    existingEntry.Record,
                    null
                );
            }

            if (_bySlotKey.TryGetValue(canonicalSlotKey, out var occupant))
            {
                return new ReservationOutcome(
                    ReservationOutcomeKind.SlotConflict,
                    null,
                    $"Studio slot '{request.SlotId}' at '{request.StudioLocation}' is already reserved (Reservation {occupant.ReservationId})."
                );
            }

            var reservationId = $"CON-{Guid.NewGuid().ToString("N")[..10].ToUpperInvariant()}";
            var record = new ConsultationReservationRecord(
                ReservationId: reservationId,
                IdempotencyKey: trimmedKey,
                SlotId: request.SlotId.Trim(),
                SlotStartUtc: request.SlotStartUtc,
                StudioLocation: request.StudioLocation.Trim(),
                ClientName: request.ClientName.Trim(),
                ClientEmail: request.ClientEmail.Trim(),
                ProposalCode: request.ProposalCode.Trim(),
                Notes: string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
                Status: "confirmed",
                ReservedAtUtc: DateTimeOffset.UtcNow
            );

            _byIdempotencyKey[trimmedKey] = (payloadHash, record);
            _bySlotKey[canonicalSlotKey] = record;
            _byReservationId[reservationId] = record;

            return new ReservationOutcome(
                ReservationOutcomeKind.Created,
                record,
                null
            );
        }
    }

    public ConsultationReservationRecord? GetById(string reservationId)
    {
        lock (_syncRoot)
        {
            return _byReservationId.TryGetValue(reservationId, out var rec) ? rec : null;
        }
    }

    public IReadOnlyList<ConsultationReservationRecord> ListAll()
    {
        lock (_syncRoot)
        {
            return _byReservationId.Values.OrderBy(r => r.ReservedAtUtc).ToList();
        }
    }

    private static string BuildSlotKey(string studioLocation, string slotId) =>
        $"{studioLocation.Trim().ToLowerInvariant()}::{slotId.Trim().ToLowerInvariant()}";

    private static string ComputePayloadHash(ConsultationReservationRequest request)
    {
        var canonical = new
        {
            SlotId = request.SlotId.Trim(),
            SlotStartUtc = request.SlotStartUtc.ToUniversalTime().ToString("O"),
            StudioLocation = request.StudioLocation.Trim(),
            ClientName = request.ClientName.Trim(),
            ClientEmail = request.ClientEmail.Trim().ToLowerInvariant(),
            ProposalCode = request.ProposalCode.Trim(),
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
        };
        var json = JsonSerializer.Serialize(canonical);
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(json));
        return Convert.ToHexString(bytes);
    }
}
