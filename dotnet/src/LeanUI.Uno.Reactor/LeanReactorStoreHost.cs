using LeanUI.Runtime;

namespace LeanUI.Uno.Reactor;

/// <summary>
/// Connects a Lean 4 verified LeanReducerStore to an Uno Platform 7 (Microsoft.UI.Reactor) Component.
/// Designed to plug directly into Component.UseReducer / Component.UseState without XAML or MVVM boilerplate.
/// </summary>
public sealed class LeanReactorStoreHost<TState, TAction>
{
    public LeanReducerStore<TState, TAction> Store { get; }

    public TState State => Store.CurrentState;
    public InvariantReport Invariants => Store.CurrentInvariants;
    public int StepIndex => Store.CurrentStepIndex;
    public bool CanStepBack => Store.CanStepBack;
    public bool CanStepForward => Store.CanStepForward;

    public LeanReactorStoreHost(
        TState initialState,
        Func<TState, TAction, TState> reducer,
        Func<TState, InvariantReport>? evaluateInvariants = null,
        InvariantEnforcementMode enforcementMode = InvariantEnforcementMode.Diagnostic)
    {
        Store = new LeanReducerStore<TState, TAction>(
            initialState,
            reducer,
            evaluateInvariants,
            enforcementMode);
    }

    /// <summary>
    /// Reducer adapter compatible with Microsoft.UI.Reactor.Core.Component.UseReducer(host.Reduce, host.State).
    /// Records every transition in the LeanReducerStore timeline and evaluates formal invariants.
    /// </summary>
    public TState Reduce(TState _, TAction action)
    {
        return Store.Dispatch(action).State;
    }

    public TState Dispatch(TAction action, Action<TState>? syncReactorState = null)
    {
        var next = Store.Dispatch(action).State;
        syncReactorState?.Invoke(next);
        return next;
    }

    public TState StepBack(Action<TState>? syncReactorState = null)
    {
        if (Store.StepBack())
        {
            syncReactorState?.Invoke(Store.CurrentState);
        }
        return Store.CurrentState;
    }

    public TState StepForward(Action<TState>? syncReactorState = null)
    {
        if (Store.StepForward())
        {
            syncReactorState?.Invoke(Store.CurrentState);
        }
        return Store.CurrentState;
    }

    public TState Reset(Action<TState>? syncReactorState = null)
    {
        var state = Store.Reset().State;
        syncReactorState?.Invoke(state);
        return state;
    }

    public string FormatStatusBadge()
    {
        return Invariants.TotalCount == 0
            ? $"Step #{StepIndex} • Verified"
            : Invariants.AllHold
                ? $"✓ {Invariants.PassedCount}/{Invariants.TotalCount} Lean 4 invariants hold (step #{StepIndex})"
                : $"✗ {Invariants.Summary}";
    }
}
