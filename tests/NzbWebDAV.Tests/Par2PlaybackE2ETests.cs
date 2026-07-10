using NzbWebDAV.Services;
using NzbWebDAV.Streams;

namespace NzbWebDAV.Tests;

/// <summary>
/// Phase 2 exit criteria (docs/par2-repair-design.md): after a PAR2 repair, the file
/// must stream end-to-end through the previously-dead range — the overlay supplies the
/// reconstructed bytes while the dead articles are never fetched again.
/// </summary>
public class Par2PlaybackE2ETests
{
    [Fact]
    public async Task RepairedFile_StreamsByteExact_ThroughPreviouslyDeadRange()
    {
        // import → articles die → health check would find damage → repair → playback.
        var release = new Par2RepairServiceTests.FixtureRelease();
        await using var _ = release.Ctx;
        release.Client.MarkDead(release.DataSegmentIds[2], release.DataSegmentIds[3]);
        var repair = await new Par2RepairService(release.Client)
            .RepairAsync(release.DavItem, release.DbClient, CancellationToken.None);
        Assert.Equal(Par2RepairOutcome.Repaired, repair.Outcome);

        // full sequential playback: byte-exact despite two dead articles
        var nzbFile = await release.DbClient.GetDavNzbFileAsync(release.DavItem);
        await using var stream = (await RecoveryOverlay.TryCreateNzbFileStreamAsync(
            release.DavItem, nzbFile!.SegmentIds, release.Client, articleBufferSize: 0, CancellationToken.None))!;
        Assert.NotNull(stream);
        var played = new byte[release.Data.Length];
        await stream.ReadExactlyAsync(played);
        Assert.Equal(release.Data, played);

        // a mid-file seek landing inside the dead range also plays through
        stream.Seek(20_000, SeekOrigin.Begin);
        var window = new byte[20_000];
        await stream.ReadExactlyAsync(window);
        Assert.Equal(release.Data.AsSpan(20_000, 20_000).ToArray(), window);
    }
}
