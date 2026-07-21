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
}
