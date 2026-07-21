using NzbWebDAV.Database.Models;

namespace NzbWebDAV.Api.Controllers.GetHealthCheckHistory;

public class GetHealthCheckHistoryResponse : BaseApiResponse
{
    public required List<HealthCheckStat> Stats { get; init; }
    public required List<HealthCheckResult> Items { get; init; }

    /// <summary>
    /// Total bytes of PAR2-recovered data held on disk. Recovery blobs are the one
    /// place PAR2 repair consumes storage, so it is reported where operators look.
    /// </summary>
    public required long RecoveredBytes { get; init; }
}