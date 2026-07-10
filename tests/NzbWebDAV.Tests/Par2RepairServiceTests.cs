using NzbWebDAV.Database;
using NzbWebDAV.Database.Models;
using NzbWebDAV.Services;

namespace NzbWebDAV.Tests;

public class Par2RepairServiceTests
{
    private static DavItem MakeUsenetFileItem(Guid? nzbBlobId) => new()
    {
        Id = Guid.NewGuid(),
        Name = "movie.mkv",
        Path = "/content/movie.mkv",
        FileSize = 65536,
        Type = DavItem.ItemType.UsenetFile,
        SubType = DavItem.ItemSubType.NzbFile,
        NzbBlobId = nzbBlobId,
    };

    [Fact]
    public async Task Repair_IsNotAttempted_WhenItemHasNoNzbBlob()
    {
        // items imported before NZB persistence existed can't be par2-repaired:
        // without the original NZB there is no way to find the recovery volumes.
        await using var ctx = new DavDatabaseContext();
        var service = new Par2RepairService(new FakeNntpClient());

        var result = await service.RepairAsync(
            MakeUsenetFileItem(nzbBlobId: null), new DavDatabaseClient(ctx), CancellationToken.None);

        Assert.Equal(Par2RepairOutcome.NotAttempted, result.Outcome);
    }
}
