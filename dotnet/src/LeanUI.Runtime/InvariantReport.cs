namespace LeanUI.Runtime;

/// <summary>Result of evaluating a single Lean 4 formal invariant at runtime.</summary>
public sealed record InvariantResult(string Name, string Expression, bool Holds);

/// <summary>Aggregated evaluation report for all invariants of a LeanUI state snapshot.</summary>
public sealed record InvariantReport(IReadOnlyList<InvariantResult> Results)
{
    public static InvariantReport Empty { get; } = new(Array.Empty<InvariantResult>());

    public bool AllHold => Results.All(r => r.Holds);
    public int PassedCount => Results.Count(r => r.Holds);
    public int TotalCount => Results.Count;

    public IReadOnlyList<InvariantResult> Violations => Results.Where(r => !r.Holds).ToArray();

    public string Summary => AllHold
        ? $"All {TotalCount}/{TotalCount} Lean 4 invariants hold"
        : $"{Violations.Count} invariant violation(s): {string.Join(", ", Violations.Select(v => v.Name))}";
}

/// <summary>Thrown when a LeanReducerStore is configured in Strict enforcement mode and a transition violates an invariant.</summary>
public sealed class InvariantViolationException : InvalidOperationException
{
    public InvariantReport Report { get; }

    public InvariantViolationException(InvariantReport report)
        : base($"LeanUI formal invariant violation: {report.Summary}")
    {
        Report = report;
    }
}
