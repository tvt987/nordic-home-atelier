using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using NordicAtelier.Domain.Consultations;
using Xunit;

namespace NordicAtelier.Api.Tests;

public sealed class ConsultationIdempotencyTests
{
    private static ConsultationReservationRequest CreateSampleRequest(string slotId, string clientName = "Nguyen Minh Khang") =>
        new(
            SlotId: slotId,
            SlotStartUtc: new DateTimeOffset(2027, 3, 15, 10, 0, 0, TimeSpan.Zero),
            StudioLocation: "Thao Dien Private Gallery",
            ClientName: clientName,
            ClientEmail: "khang@atelier-residence.vn",
            ProposalCode: "NA-2026-09",
            Notes: "Review chevron walnut & 2700K lighting elevation"
        );

    [Fact]
    public async Task ReserveConsultation_WithoutIdempotencyKey_Returns400BadRequest()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync(
            "/api/v1/consultations/reserve",
            CreateSampleRequest("SLOT-NO-KEY")
        );

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ReserveConsultation_FirstCallReturns201_AndIdenticalReplayReturns200WithSameReservationId()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();
        var payload = CreateSampleRequest("SLOT-2027-03-15-1000");
        const string key = "idem-studio-replay-001";

        using var firstReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
        {
            Content = JsonContent.Create(payload),
        };
        firstReq.Headers.Add("Idempotency-Key", key);

        var firstResp = await client.SendAsync(firstReq);
        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);
        Assert.Equal("false", firstResp.Headers.GetValues("X-Idempotent-Replay").Single());
        var created = await firstResp.Content.ReadFromJsonAsync<ConsultationReservationRecord>();
        Assert.NotNull(created);
        Assert.StartsWith("CON-", created.ReservationId);

        using var replayReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
        {
            Content = JsonContent.Create(payload),
        };
        replayReq.Headers.Add("Idempotency-Key", key);

        var replayResp = await client.SendAsync(replayReq);
        Assert.Equal(HttpStatusCode.OK, replayResp.StatusCode);
        Assert.Equal("true", replayResp.Headers.GetValues("X-Idempotent-Replay").Single());
        var replayed = await replayResp.Content.ReadFromJsonAsync<ConsultationReservationRecord>();
        Assert.NotNull(replayed);
        Assert.Equal(created.ReservationId, replayed.ReservationId);
        Assert.Equal(created.ReservedAtUtc, replayed.ReservedAtUtc);
    }

    [Fact]
    public async Task ReserveConsultation_SameIdempotencyKeyWithMutatedPayload_Returns409Conflict()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();
        const string key = "idem-mismatch-002";

        using var firstReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
        {
            Content = JsonContent.Create(CreateSampleRequest("SLOT-MISMATCH-A", "Client Alpha")),
        };
        firstReq.Headers.Add("Idempotency-Key", key);
        var firstResp = await client.SendAsync(firstReq);
        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);

        using var mutatedReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
        {
            Content = JsonContent.Create(CreateSampleRequest("SLOT-MISMATCH-B", "Client Beta")),
        };
        mutatedReq.Headers.Add("Idempotency-Key", key);
        var mutatedResp = await client.SendAsync(mutatedReq);
        Assert.Equal(HttpStatusCode.Conflict, mutatedResp.StatusCode);
    }

    [Fact]
    public async Task ReserveConsultation_TenWayConcurrentRaceOnSameSlot_YieldsStrictly1CreatedAnd9Conflicts()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();
        const int contenders = 10;
        const string contestedSlot = "SLOT-CONTESTED-PENTHOUSE-1400";

        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        var tasks = Enumerable.Range(1, contenders).Select(async idx =>
        {
            await gate.Task;
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
            {
                Content = JsonContent.Create(CreateSampleRequest(contestedSlot, $"Architect Client #{idx}")),
            };
            req.Headers.Add("Idempotency-Key", $"race-key-{idx:D2}");
            return await client.SendAsync(req);
        }).ToArray();

        gate.SetResult();
        var responses = await Task.WhenAll(tasks);

        var createdCount = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        var conflictCount = responses.Count(r => r.StatusCode == HttpStatusCode.Conflict);

        Assert.Equal(1, createdCount);
        Assert.Equal(contenders - 1, conflictCount);

        var winner = responses.Single(r => r.StatusCode == HttpStatusCode.Created);
        var winnerRecord = await winner.Content.ReadFromJsonAsync<ConsultationReservationRecord>();
        Assert.NotNull(winnerRecord);

        var getResp = await client.GetAsync($"/api/v1/consultations/{winnerRecord.ReservationId}");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
    }

    [Fact]
    public async Task ReserveConsultation_DistinctStudioSlotsSucceedConcurrently()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();

        var tasks = Enumerable.Range(1, 5).Select(async idx =>
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
            {
                Content = JsonContent.Create(CreateSampleRequest($"SLOT-DISTINCT-{idx}", $"Client {idx}")),
            };
            req.Headers.Add("Idempotency-Key", $"distinct-slot-key-{idx}");
            return await client.SendAsync(req);
        }).ToArray();

        var responses = await Task.WhenAll(tasks);
        Assert.All(responses, r => Assert.Equal(HttpStatusCode.Created, r.StatusCode));
    }

    [Fact]
    public async Task ReserveConsultation_InvalidEmailReturns400ValidationProblem()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();

        var badReq = new ConsultationReservationRequest(
            SlotId: "SLOT-BAD-EMAIL",
            SlotStartUtc: new DateTimeOffset(2027, 4, 1, 9, 0, 0, TimeSpan.Zero),
            StudioLocation: "Thao Dien Private Gallery",
            ClientName: "Test Client",
            ClientEmail: "not-an-email",
            ProposalCode: "NA-2026-09"
        );

        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/consultations/reserve")
        {
            Content = JsonContent.Create(badReq),
        };
        req.Headers.Add("Idempotency-Key", "bad-email-key-01");

        var resp = await client.SendAsync(req);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task GetConsultationById_UnknownReservationReturns404()
    {
        using var factory = new WebApplicationFactory<Program>();
        var client = factory.CreateClient();

        var resp = await client.GetAsync("/api/v1/consultations/CON-DOESNOTEXIST");
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }
}
