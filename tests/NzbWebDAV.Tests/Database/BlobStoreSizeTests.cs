using NzbWebDAV.Database;

namespace NzbWebDAV.Tests.Database;

/// <summary>
/// Covers the size/write-time accessors the recovery-storage budget reads. Both must
/// answer for a blob that is no longer on disk, because blobs can be cleaned up
/// concurrently with the accounting that reads them.
/// </summary>
[Collection(nameof(ConfigPathCollection))]
public sealed class BlobStoreSizeTests : IAsyncLifetime
{
    private readonly string _configRoot =
        Path.Combine(Path.GetTempPath(), $"nzbdav-blobstore-size-{Guid.NewGuid():N}");
    private string? _previousConfigPath;

    public Task InitializeAsync()
    {
        _previousConfigPath = Environment.GetEnvironmentVariable("CONFIG_PATH");
        Directory.CreateDirectory(_configRoot);
        Environment.SetEnvironmentVariable("CONFIG_PATH", _configRoot);
        return Task.CompletedTask;
    }

    public Task DisposeAsync()
    {
        Environment.SetEnvironmentVariable("CONFIG_PATH", _previousConfigPath);
        if (Directory.Exists(_configRoot)) Directory.Delete(_configRoot, recursive: true);
        return Task.CompletedTask;
    }

    [Fact]
    public async Task BlobSizeMatchesWhatWasWritten()
    {
        var id = Guid.NewGuid();
        var payload = new byte[1234];
        Random.Shared.NextBytes(payload);
        // the cast is load-bearing: without it the generic WriteBlob<T> overload
        // binds with T = MemoryStream and tries to MemoryPack-serialize the stream.
        await BlobStore.WriteBlob(id, (Stream)new MemoryStream(payload));

        Assert.Equal(payload.Length, BlobStore.GetBlobSize(id));
    }

    [Fact]
    public async Task BlobWriteTimeIsRecent()
    {
        var id = Guid.NewGuid();
        var before = DateTimeOffset.UtcNow.AddSeconds(-5);
        await BlobStore.WriteBlob(id, (Stream)new MemoryStream([1, 2, 3]));

        Assert.InRange(BlobStore.GetBlobWriteTime(id), before, DateTimeOffset.UtcNow.AddSeconds(5));
    }

    [Fact]
    public void MissingBlobReportsMinValueWriteTime()
    {
        // RecoveryEvictionPlanner orders eviction candidates by write time, so a missing
        // blob has to report something. MinValue would sort it first, which is exactly why
        // the planner filters zero-size candidates out before ordering: evicting a vanished
        // blob costs a DavItem and an Arr re-search while freeing nothing.
        Assert.Equal(DateTimeOffset.MinValue, BlobStore.GetBlobWriteTime(Guid.NewGuid()));
    }

    [Fact]
    public void MissingBlobReportsZeroRatherThanThrowing()
    {
        // storage accounting must never take the health page down just because a
        // blob was cleaned up between the query and the stat.
        Assert.Equal(0, BlobStore.GetBlobSize(Guid.NewGuid()));
    }
}
