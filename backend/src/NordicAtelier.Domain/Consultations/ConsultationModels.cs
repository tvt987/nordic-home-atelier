namespace NordicAtelier.Domain.Consultations;

public sealed record ConsultationReservationRequest(
    string SlotId,
    DateTimeOffset SlotStartUtc,
    string StudioLocation,
    string ClientName,
    string ClientEmail,
    string ProposalCode,
    string? Notes = null
);

public sealed record ConsultationReservationRecord(
    string ReservationId,
    string IdempotencyKey,
    string SlotId,
    DateTimeOffset SlotStartUtc,
    string StudioLocation,
    string ClientName,
    string ClientEmail,
    string ProposalCode,
    string? Notes,
    string Status,
    DateTimeOffset ReservedAtUtc
);

public enum ReservationOutcomeKind
{
    Created,
    IdempotentReplay,
    IdempotencyKeyPayloadMismatch,
    SlotConflict,
}

public sealed record ReservationOutcome(
    ReservationOutcomeKind Kind,
    ConsultationReservationRecord? Reservation,
    string? ErrorMessage
);
