using NzbWebDAV.Config;
using NzbWebDAV.Services;

namespace NzbWebDAV.Tests;

public class Par2RepairDecisionTests
{
    [Theory]
    [InlineData(Par2Fallback.ArrResearch)]
    [InlineData(Par2Fallback.MarkOnly)]
    [InlineData(Par2Fallback.Delete)]
    public void RepairedItemsAreKeptRegardlessOfFallback(Par2Fallback fallback)
    {
        // the fallback only describes what to do when PAR2 could NOT save the item.
        // A successful repair must never be followed by a delete or an Arr search.
        Assert.Equal(
            Par2RepairNextStep.KeepRepaired,
            Par2RepairDecision.Resolve(Par2RepairOutcome.Repaired, fallback));
    }
}
