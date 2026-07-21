using NzbWebDAV.Database;

namespace NzbWebDAV.Tests;

public class BlobStoreSizeTests
{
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
    public void MissingBlobSortsOldestSoItIsEvictedFirst()
    {
        // eviction orders by write time; a blob that has already vanished should
        // be reclaimed before any real one rather than being skipped.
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
