namespace LeanUI.Runtime;

/// <summary>Controls how LeanReducerStore reacts if a runtime invariant returns false.</summary>
public enum InvariantEnforcementMode
{
    /// <summary>Record the violation in history and raise InvariantViolated without throwing.</summary>
    Diagnostic,
    /// <summary>Reject the transition, keep the previous state, and throw InvariantViolationException.</summary>
    Strict
}

/// <summary>A single immutable step in the deterministic MVU transition timeline.</summary>
public sealed record LeanTransition<TState, TAction>(
    int StepIndex,
    DateTimeOffset TimestampUtc,
    string ActionLabel,
    TAction? Action,
    TState State,
    InvariantReport Invariants);

/// <summary>
/// Deterministic MVU state store backed by a Lean 4 verified reducer and invariant evaluator.
/// Supports full time-travel debugging (StepBack, StepForward, JumpToStep, Reset) and invariant enforcement.
/// Reusable across any .NET UI framework (Uno Platform Reactor, Avalonia, MAUI, Blazor, WinUI, ASP.NET, Console).
/// </summary>
public sealed class LeanReducerStore<TState, TAction>
{
    private readonly Func<TState, TAction, TState> _reducer;
    private readonly Func<TState, InvariantReport> _evaluateInvariants;
    private readonly List<LeanTransition<TState, TAction>> _history = new();
    private readonly int _maxHistoryLength;
    private int _cursor;

    public InvariantEnforcementMode EnforcementMode { get; set; }

    public TState CurrentState => _history[_cursor].State;
    public InvariantReport CurrentInvariants => _history[_cursor].Invariants;
    public int CurrentStepIndex => _cursor;
    public IReadOnlyList<LeanTransition<TState, TAction>> History => _history;
    public bool CanStepBack => _cursor > 0;
    public bool CanStepForward => _cursor < _history.Count - 1;

    public event EventHandler<LeanTransition<TState, TAction>>? StateChanged;
    public event EventHandler<InvariantReport>? InvariantViolated;

    public LeanReducerStore(
        TState initialState,
        Func<TState, TAction, TState> reducer,
        Func<TState, InvariantReport>? evaluateInvariants = null,
        InvariantEnforcementMode enforcementMode = InvariantEnforcementMode.Diagnostic,
        int maxHistoryLength = 512)
    {
        _reducer = reducer ?? throw new ArgumentNullException(nameof(reducer));
        _evaluateInvariants = evaluateInvariants ?? (_ => InvariantReport.Empty);
        EnforcementMode = enforcementMode;
        _maxHistoryLength = Math.Max(8, maxHistoryLength);

        var initReport = _evaluateInvariants(initialState);
        if (!initReport.AllHold && enforcementMode == InvariantEnforcementMode.Strict)
        {
            throw new InvariantViolationException(initReport);
        }

        _history.Add(new LeanTransition<TState, TAction>(
            0,
            DateTimeOffset.UtcNow,
            "initState",
            default,
            initialState,
            initReport));
        _cursor = 0;
    }

    /// <summary>Dispatch an action through the deterministic reducer, verify invariants, and notify subscribers.</summary>
    public LeanTransition<TState, TAction> Dispatch(TAction action, string? actionLabel = null)
    {
        if (action is null) throw new ArgumentNullException(nameof(action));

        var nextState = _reducer(CurrentState, action);
        var report = _evaluateInvariants(nextState);

        if (!report.AllHold)
        {
            InvariantViolated?.Invoke(this, report);
            if (EnforcementMode == InvariantEnforcementMode.Strict)
            {
                throw new InvariantViolationException(report);
            }
        }

        // If time-travelled backwards, fork timeline from current cursor
        if (_cursor < _history.Count - 1)
        {
            _history.RemoveRange(_cursor + 1, _history.Count - _cursor - 1);
        }

        var step = new LeanTransition<TState, TAction>(
            _history.Count,
            DateTimeOffset.UtcNow,
            actionLabel ?? action.GetType().Name,
            action,
            nextState,
            report);

        _history.Add(step);
        if (_history.Count > _maxHistoryLength)
        {
            var excess = _history.Count - _maxHistoryLength;
            _history.RemoveRange(1, excess);
        }

        _cursor = _history.Count - 1;
        StateChanged?.Invoke(this, step);
        return step;
    }

    public bool StepBack() => JumpToStep(_cursor - 1);
    public bool StepForward() => JumpToStep(_cursor + 1);

    public bool JumpToStep(int index)
    {
        if (index < 0 || index >= _history.Count || index == _cursor) return false;
        _cursor = index;
        StateChanged?.Invoke(this, _history[_cursor]);
        return true;
    }

    public LeanTransition<TState, TAction> Reset()
    {
        var initial = _history[0];
        _history.Clear();
        _history.Add(initial with { TimestampUtc = DateTimeOffset.UtcNow });
        _cursor = 0;
        StateChanged?.Invoke(this, _history[0]);
        return _history[0];
    }
}
