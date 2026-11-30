namespace LeanUI.Uno.Reactor;

/// <summary>
/// WCAG contrast-checked design token palette for LeanUI generated Uno Platform 7 Reactor apps.
/// </summary>
public sealed record LeanReactorTheme(
    string Name = "Default",
    string BackgroundHex = "#f8fafc",
    string SurfaceHex = "#ffffff",
    string ForegroundHex = "#0f172a",
    string MutedForegroundHex = "#475569",
    string AccentHex = "#2563eb",
    string AccentForegroundHex = "#ffffff",
    string BorderHex = "#cbd5e1",
    string SuccessHex = "#059669",
    string DangerHex = "#dc2626",
    double CornerRadius = 10,
    double BasePadding = 16,
    double BaseSpacing = 12)
{
    public static LeanReactorTheme Light { get; } = new();

    public static LeanReactorTheme Dark { get; } = new(
        Name: "Dark",
        BackgroundHex: "#0f172a",
        SurfaceHex: "#1e293b",
        ForegroundHex: "#f8fafc",
        MutedForegroundHex: "#94a3b8",
        AccentHex: "#3b82f6",
        AccentForegroundHex: "#ffffff",
        BorderHex: "#334155",
        SuccessHex: "#10b981",
        DangerHex: "#f43f5e");

    /// <summary>Compute WCAG 2.1 contrast ratio between two hex colors (e.g. "#0f172a" and "#ffffff").</summary>
    public static double ComputeContrastRatio(string hexA, string hexB)
    {
        var l1 = RelativeLuminance(hexA);
        var l2 = RelativeLuminance(hexB);
        var lighter = Math.Max(l1, l2);
        var darker = Math.Min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
    }

    public bool MeetsWcagAA => ComputeContrastRatio(ForegroundHex, SurfaceHex) >= 4.5;

    private static double RelativeLuminance(string hex)
    {
        var clean = (hex ?? "#000000").Trim().TrimStart('#');
        if (clean.Length == 3)
        {
            clean = $"{clean[0]}{clean[0]}{clean[1]}{clean[1]}{clean[2]}{clean[2]}";
        }
        if (clean.Length < 6) return 0;

        var r = Linearize(Convert.ToInt32(clean.Substring(0, 2), 16) / 255.0);
        var g = Linearize(Convert.ToInt32(clean.Substring(2, 2), 16) / 255.0);
        var b = Linearize(Convert.ToInt32(clean.Substring(4, 2), 16) / 255.0);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    private static double Linearize(double channel)
        => channel <= 0.03928 ? channel / 12.92 : Math.Pow((channel + 0.055) / 1.055, 2.4);
}
