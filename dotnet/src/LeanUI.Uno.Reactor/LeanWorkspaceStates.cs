namespace LeanUI.Uno.Reactor;

/// <summary>Immutable state helper for Docking Layout workspaces in Uno Platform 7 Reactor.</summary>
public sealed record LeanDockWorkspaceState(
    bool ShowLeft = true,
    bool ShowRight = true,
    bool ShowBottom = true,
    string? ActiveLeftPane = null,
    string? ActiveCenterPane = null,
    string? ActiveRightPane = null,
    string? ActiveBottomPane = null)
{
    public LeanDockWorkspaceState ToggleLeft() => this with { ShowLeft = !ShowLeft };
    public LeanDockWorkspaceState ToggleRight() => this with { ShowRight = !ShowRight };
    public LeanDockWorkspaceState ToggleBottom() => this with { ShowBottom = !ShowBottom };

    public LeanDockWorkspaceState FocusPane(string zone, string paneKey) => zone.ToLowerInvariant() switch
    {
        "left" => this with { ShowLeft = true, ActiveLeftPane = paneKey },
        "right" => this with { ShowRight = true, ActiveRightPane = paneKey },
        "bottom" => this with { ShowBottom = true, ActiveBottomPane = paneKey },
        _ => this with { ActiveCenterPane = paneKey }
    };
}

/// <summary>Immutable navigation rail state for Uno Platform 7 Reactor apps.</summary>
public sealed record LeanNavRailState(
    string ActiveRoute,
    bool IsCollapsed = false)
{
    public LeanNavRailState Select(string route) => this with { ActiveRoute = route };
    public LeanNavRailState ToggleCollapsed() => this with { IsCollapsed = !IsCollapsed };
}

/// <summary>Immutable tabbed view state with total bounds clamping.</summary>
public sealed record LeanTabViewState(int ActiveIndex, int TabCount)
{
    public int SafeActiveIndex => TabCount <= 0 ? 0 : Math.Clamp(ActiveIndex, 0, TabCount - 1);

    public LeanTabViewState Select(int index) =>
        this with { ActiveIndex = TabCount <= 0 ? 0 : Math.Clamp(index, 0, TabCount - 1) };
}

/// <summary>Immutable multi-screen navigation router for full LeanUI Uno Platform 7 Reactor solutions.</summary>
public sealed record LeanReactorRouter(
    IReadOnlyList<string> BackStack,
    string CurrentRoute,
    IReadOnlyList<string> ForwardStack)
{
    public static LeanReactorRouter StartAt(string initialRoute)
        => new(Array.Empty<string>(), initialRoute, Array.Empty<string>());

    public bool CanGoBack => BackStack.Count > 0;
    public bool CanGoForward => ForwardStack.Count > 0;

    public LeanReactorRouter Navigate(string route)
    {
        if (string.Equals(route, CurrentRoute, StringComparison.Ordinal)) return this;
        var nextBack = new List<string>(BackStack.Count + 1);
        nextBack.AddRange(BackStack);
        nextBack.Add(CurrentRoute);
        return new LeanReactorRouter(nextBack, route, Array.Empty<string>());
    }

    public LeanReactorRouter GoBack()
    {
        if (!CanGoBack) return this;
        var prev = BackStack[^1];
        var nextBack = BackStack.Take(BackStack.Count - 1).ToArray();
        var nextFwd = new List<string>(ForwardStack.Count + 1) { CurrentRoute };
        nextFwd.AddRange(ForwardStack);
        return new LeanReactorRouter(nextBack, prev, nextFwd);
    }

    public LeanReactorRouter GoForward()
    {
        if (!CanGoForward) return this;
        var next = ForwardStack[0];
        var nextFwd = ForwardStack.Skip(1).ToArray();
        var nextBack = new List<string>(BackStack.Count + 1);
        nextBack.AddRange(BackStack);
        nextBack.Add(CurrentRoute);
        return new LeanReactorRouter(nextBack, next, nextFwd);
    }
}
