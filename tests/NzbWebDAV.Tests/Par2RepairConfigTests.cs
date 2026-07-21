using NzbWebDAV.Config;
using NzbWebDAV.Database.Models;

namespace NzbWebDAV.Tests;

public class Par2RepairConfigTests
{
    private static ConfigManager ConfigWith(params (string Name, string Value)[] items)
    {
        var configManager = new ConfigManager();
        configManager.UpdateValues(items
            .Select(x => new ConfigItem { ConfigName = x.Name, ConfigValue = x.Value })
            .ToList());
        return configManager;
    }

    [Fact]
    public void Par2RepairIsDisabledWhenUnconfigured()
    {
        // the master toggle ships OFF: an existing install must not start
        // spending bandwidth on par2 downloads because it upgraded.
        Assert.False(ConfigWith().IsPar2RepairEnabled());
    }

    [Theory]
    [InlineData("true", true)]
    [InlineData("false", false)]
    [InlineData("", false)]
    [InlineData("garbage", false)]
    public void Par2RepairTogglesOnConfiguredValue(string configured, bool expected)
    {
        var configManager = ConfigWith(("repair.par2.enable", configured));
        Assert.Equal(expected, configManager.IsPar2RepairEnabled());
    }

    [Fact]
    public void Par2FallbackDefaultsToArrResearchWhenUnconfigured()
    {
        // arr-research is today's behaviour: an unhealthy item is removed and
        // Radarr/Sonarr searches for a replacement. Anything else would change
        // what existing installs do the moment Phase 4 starts consuming this.
        Assert.Equal(Par2Fallback.ArrResearch, ConfigWith().GetPar2Fallback());
    }

    [Theory]
    [InlineData("arr-research", Par2Fallback.ArrResearch)]
    [InlineData("mark-only", Par2Fallback.MarkOnly)]
    [InlineData("delete", Par2Fallback.Delete)]
    [InlineData("ARR-RESEARCH", Par2Fallback.ArrResearch)]
    [InlineData("", Par2Fallback.ArrResearch)]
    [InlineData("nonsense", Par2Fallback.ArrResearch)]
    public void Par2FallbackParsesConfiguredValue(string configured, Par2Fallback expected)
    {
        var configManager = ConfigWith(("repair.par2.fallback", configured));
        Assert.Equal(expected, configManager.GetPar2Fallback());
    }
}
