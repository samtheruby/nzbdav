using NzbWebDAV.Clients.Usenet;
using NzbWebDAV.Database;
using NzbWebDAV.Database.Models;

namespace NzbWebDAV.Services;

public enum Par2RepairOutcome
{
    /// <summary>Repair was not applicable (no NZB blob, no par2 data, or nothing to repair).</summary>
    NotAttempted = 0,

    /// <summary>Missing slices were reconstructed, verified, and persisted.</summary>
    Repaired = 1,

    /// <summary>More slices are missing than surviving recovery slices can reconstruct.</summary>
    Infeasible = 2,

    /// <summary>Repair was attempted but failed (verification mismatch or unexpected error).</summary>
    Failed = 3,
}

public sealed record Par2RepairResult(Par2RepairOutcome Outcome, string Message, Guid? RecoveryBlobId = null);

/// <summary>
/// Reconstructs the missing articles of a usenet file from the PAR2 recovery volumes
/// posted alongside it, persisting only the recovered bytes (docs/par2-repair-design.md).
/// Phase 1: headless pipeline — invoked explicitly, no health-check auto-trigger yet.
/// </summary>
public class Par2RepairService(INntpClient usenetClient)
{
    public async Task<Par2RepairResult> RepairAsync
    (
        DavItem davItem,
        DavDatabaseClient dbClient,
        CancellationToken ct = default
    )
    {
        if (davItem.Type != DavItem.ItemType.UsenetFile || davItem.NzbBlobId == null)
            return new Par2RepairResult(Par2RepairOutcome.NotAttempted,
                "Item has no persisted NZB to locate par2 recovery volumes with.");

        await Task.CompletedTask;
        throw new NotImplementedException();
    }
}
