namespace NzbWebDAV.Services;

/// <summary>
/// Chooses which existing PAR2 repairs to give up on when the recovery-storage
/// budget cannot fit a new one. Evicting a repair makes its item unplayable again
/// -- the overlay was the only thing covering its dead articles -- so the caller
/// routes every evicted item through an Arr re-search rather than silently
/// dropping the bytes.
/// </summary>
public static class RecoveryEvictionPlanner
{
    /// <param name="RepairedAt">Blob file write time; used only for ordering.</param>
    public sealed record Candidate(Guid DavItemId, Guid BlobId, long SizeBytes, DateTimeOffset RepairedAt);

    public static List<Candidate> SelectForEviction(
        IReadOnlyList<Candidate> existing, long capBytes, long incomingBytes)
    {
        // 0 means unlimited: never give up a repair we already paid to compute.
        if (capBytes <= 0) return [];

        var total = existing.Sum(x => x.SizeBytes) + incomingBytes;
        if (total <= capBytes) return [];

        var evicted = new List<Candidate>();
        foreach (var candidate in existing.OrderBy(x => x.RepairedAt))
        {
            if (total <= capBytes) break;
            evicted.Add(candidate);
            total -= candidate.SizeBytes;
        }

        return evicted;
    }
}
