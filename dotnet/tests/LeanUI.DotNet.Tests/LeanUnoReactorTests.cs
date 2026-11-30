using LeanUI.Runtime;
using LeanUI.Uno.Reactor;
using Xunit;

namespace LeanUI.DotNet.Tests;

public sealed class LeanUnoReactorTests
{
    private sealed record DemoState(int Value);

    [Fact]
    public void LeanReactorStoreHost_BridgesUseReducerAndFormatsInvariantBadge()
    {
        var host = new LeanReactorStoreHost<DemoState, int>(
            new DemoState(1),
            (s, delta) => new DemoState(LeanMath.Clamp(s.Value + delta, 0, 10)),
            s => new InvariantReport(new[]
            {
                new InvariantResult("bounded", "value <= 10", s.Value <= 10)
            }));

        var synced = 0;
        host.Dispatch(4, s => synced = s.Value);
        Assert.Equal(5, host.State.Value);
        Assert.Equal(5, synced);
        Assert.Contains("1/1 Lean 4 invariants hold", host.FormatStatusBadge());

        var next = host.Reduce(host.State, 3);
        Assert.Equal(8, next.Value);
        Assert.True(host.CanStepBack);

        host.StepBack(s => synced = s.Value);
        Assert.Equal(5, synced);
    }

    [Fact]
    public void WorkspaceControllersAndRouter_AreImmutableAndTotal()
    {
        var dock = new LeanDockWorkspaceState()
            .ToggleLeft()
            .FocusPane("left", "Explorer");
        Assert.True(dock.ShowLeft);
        Assert.Equal("Explorer", dock.ActiveLeftPane);

        var nav = new LeanNavRailState("overview")
            .Select("telemetry")
            .ToggleCollapsed();
        Assert.Equal("telemetry", nav.ActiveRoute);
        Assert.True(nav.IsCollapsed);

        var tabs = new LeanTabViewState(0, 3).Select(99);
        Assert.Equal(2, tabs.SafeActiveIndex);

        var router = LeanReactorRouter.StartAt("Home")
            .Navigate("Settings")
            .Navigate("Profile");
        Assert.Equal("Profile", router.CurrentRoute);
        Assert.True(router.CanGoBack);
        router = router.GoBack();
        Assert.Equal("Settings", router.CurrentRoute);
        Assert.True(router.CanGoForward);
        router = router.GoForward();
        Assert.Equal("Profile", router.CurrentRoute);
    }

    [Fact]
    public void LeanReactorTheme_VerifiesWcagContrast()
    {
        Assert.True(LeanReactorTheme.Light.MeetsWcagAA);
        Assert.True(LeanReactorTheme.Dark.MeetsWcagAA);
        Assert.True(LeanReactorTheme.ComputeContrastRatio("#0f172a", "#ffffff") > 15.0);
    }
}
