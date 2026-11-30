using System.Reflection;
using LeanUI.Runtime;
using Xunit;

namespace LeanUI.DotNet.Tests;

public sealed class LeanRuntimeTests
{
    private sealed record CounterState(int Count, int MaxLimit);
    private abstract record CounterAction;
    private sealed record IncrementAction : CounterAction;
    private sealed record DecrementAction : CounterAction;
    private sealed record ForceOverflowAction : CounterAction;

    private static CounterState Reduce(CounterState s, CounterAction a) => a switch
    {
        IncrementAction => s with { Count = Math.Min(s.MaxLimit, s.Count + 1) },
        DecrementAction => s with { Count = LeanMath.NatSub(s.Count, 1) },
        ForceOverflowAction => s with { Count = s.MaxLimit + 5 },
        _ => s
    };

    private static InvariantReport CheckInvariants(CounterState s) => new(new[]
    {
        new InvariantResult("withinBounds", "count <= maxLimit", s.Count <= s.MaxLimit)
    });

    [Fact]
    public void LeanMath_MatchesLean4TotalSemantics()
    {
        Assert.Equal(0, LeanMath.Nat(-7));
        Assert.Equal(5, LeanMath.Nat(5.9));
        Assert.Equal(0, LeanMath.NatSub(3, 10));
        Assert.Equal(4, LeanMath.NatSub(7, 3));
        Assert.Equal(0, LeanMath.SafeDiv(42, 0));
        Assert.Equal(6, LeanMath.SafeDiv(42, 7));
        Assert.Equal(0, LeanMath.SafeMod(42, 0));

        IReadOnlyList<string> items = Array.Empty<string>();
        items = LeanMath.Push(items, "A");
        items = LeanMath.Push(items, "B");
        Assert.Equal(2, items.Count);
        items = LeanMath.RemoveAt(items, 0);
        Assert.Equal(new[] { "B" }, items);
        items = LeanMath.Pop(items);
        Assert.Empty(items);
    }

    [Fact]
    public void LeanReducerStore_SupportsTimeTravelAndStrictInvariantEnforcement()
    {
        var store = new LeanReducerStore<CounterState, CounterAction>(
            new CounterState(0, 2),
            Reduce,
            CheckInvariants,
            InvariantEnforcementMode.Strict);

        Assert.True(store.CurrentInvariants.AllHold);
        store.Dispatch(new IncrementAction());
        store.Dispatch(new IncrementAction());
        store.Dispatch(new IncrementAction()); // clamped to 2
        Assert.Equal(2, store.CurrentState.Count);
        Assert.Equal(3, store.CurrentStepIndex);

        Assert.True(store.StepBack());
        Assert.True(store.StepBack());
        Assert.Equal(1, store.CurrentState.Count);

        Assert.True(store.StepForward());
        Assert.Equal(2, store.CurrentState.Count);

        // Strict mode rejects invariant violations and preserves state
        Assert.Throws<InvariantViolationException>(() => store.Dispatch(new ForceOverflowAction()));
        Assert.Equal(2, store.CurrentState.Count);

        store.Reset();
        Assert.Equal(0, store.CurrentState.Count);
        Assert.Equal(0, store.CurrentStepIndex);
    }

    [Fact]
    public void EmbeddedProofManifest_GeneratedByLeanBuildTargets_VerifiesSpecIntegrity()
    {
        var manifest = LeanProofManifest.LoadFromAssembly(Assembly.GetExecutingAssembly());
        Assert.NotNull(manifest);
        Assert.NotEmpty(manifest!.Specs);
        var counterCert = Assert.Single(manifest!.Specs, s => s.SpecFile.EndsWith("CounterSample.lean", StringComparison.OrdinalIgnoreCase));
        Assert.Contains("init_preserves_inv", counterCert.Theorems);
        Assert.Contains("step_preserves_inv", counterCert.Theorems);

        var specPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "Specs", "CounterSample.lean"));
        Assert.True(File.Exists(specPath), $"Expected spec file at {specPath}");
        Assert.True(manifest.VerifySpecIntegrity(specPath));
    }

    [Fact]
    public async Task LeanVerifierRunner_VerifiesRealLean4FileWhenLeanInstalled()
    {
        if (!LeanVerifierRunner.IsLeanInstalled())
        {
            return; // Gracefully skipped on machines without elan/lean
        }

        var specPath = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "Specs", "CounterSample.lean"));
        var result = await LeanVerifierRunner.VerifyFileAsync(specPath);

        Assert.True(result.Success, $"Lean 4 failed:\nSTDOUT:\n{result.StandardOutput}\nSTDERR:\n{result.StandardError}");
        Assert.Equal(0, result.ExitCode);
        Assert.DoesNotContain(result.Diagnostics, d => d.Severity == "error");
    }
}
