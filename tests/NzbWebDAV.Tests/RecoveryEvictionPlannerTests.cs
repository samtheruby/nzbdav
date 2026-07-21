using NzbWebDAV.Services;

namespace NzbWebDAV.Tests;

public class RecoveryEvictionPlannerTests
{
    private static readonly DateTimeOffset Base = new(2026, 7, 21, 12, 0, 0, TimeSpan.Zero);

    private static RecoveryEvictionPlanner.Candidate Candidate(int ageDays, long size) =>
        new(Guid.NewGuid(), Guid.NewGuid(), size, Base.AddDays(-ageDays));

    [Fact]
    public void UnlimitedBudgetNeverEvicts()
    {
        var existing = new[] { Candidate(10, 500), Candidate(1, 500) };
        Assert.Empty(RecoveryEvictionPlanner.SelectForEviction(existing, capBytes: 0, incomingBytes: 9999));
    }

    [Fact]
    public void NothingIsEvictedWhenTheIncomingRepairFits()
    {
        var existing = new[] { Candidate(10, 400) };
        Assert.Empty(RecoveryEvictionPlanner.SelectForEviction(existing, capBytes: 1000, incomingBytes: 500));
    }

    [Fact]
    public void TheOldestRepairIsEvictedFirst()
    {
        var oldest = Candidate(30, 400);
        var newest = Candidate(1, 400);
        var evicted = RecoveryEvictionPlanner.SelectForEviction([newest, oldest], capBytes: 1000, incomingBytes: 400);
        Assert.Equal([oldest.BlobId], evicted.Select(x => x.BlobId));
    }

    [Fact]
    public void EvictionContinuesUntilTheIncomingRepairFits()
    {
        var oldest = Candidate(30, 300);
        var middle = Candidate(20, 300);
        var newest = Candidate(1, 300);
        var evicted = RecoveryEvictionPlanner.SelectForEviction(
            [newest, middle, oldest], capBytes: 1000, incomingBytes: 600);
        Assert.Equal([oldest.BlobId, middle.BlobId], evicted.Select(x => x.BlobId));
    }

    [Fact]
    public void EverythingIsEvictedWhenTheIncomingRepairAloneFillsTheBudget()
    {
        var a = Candidate(30, 300);
        var b = Candidate(1, 300);
        var evicted = RecoveryEvictionPlanner.SelectForEviction([a, b], capBytes: 1000, incomingBytes: 1000);
        Assert.Equal(2, evicted.Count);
    }

    [Fact]
    public void AnIncomingRepairLargerThanTheWholeBudgetEvictsEverythingAndStops()
    {
        // the caller still refuses the repair; the planner must not loop forever
        // trying to make room that can never exist.
        var a = Candidate(30, 300);
        var evicted = RecoveryEvictionPlanner.SelectForEviction([a], capBytes: 1000, incomingBytes: 5000);
        Assert.Single(evicted);
    }
}
