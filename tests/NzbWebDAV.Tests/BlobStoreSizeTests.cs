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
    public void MissingBlobReportsZeroRatherThanThrowing()
    {
        // storage accounting must never take the health page down just because a
        // blob was cleaned up between the query and the stat.
        Assert.Equal(0, BlobStore.GetBlobSize(Guid.NewGuid()));
    }
}
