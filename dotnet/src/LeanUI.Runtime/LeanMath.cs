namespace LeanUI.Runtime;

/// <summary>
/// Arithmetic and collection helpers matching Lean 4 total semantics:
/// Nat saturating subtraction (a - b = max(0, a - b)), total division/modulo by 0 -> 0,
/// and deterministic clamping.
/// </summary>
public static class LeanMath
{
    /// <summary>Clamp any integer to a Lean 4 Nat (>= 0).</summary>
    public static int Nat(int value) => value < 0 ? 0 : value;

    /// <summary>Clamp a double to a Lean 4 Nat (>= 0) by floor truncation.</summary>
    public static int Nat(double value)
    {
        if (double.IsNaN(value) || double.IsInfinity(value) || value <= 0)
        {
            return 0;
        }
        return (int)Math.Floor(value);
    }

    /// <summary>Lean 4 Nat saturating subtraction: max(0, left - right).</summary>
    public static int NatSub(int left, int right)
    {
        var result = left - right;
        return result < 0 ? 0 : result;
    }

    /// <summary>Lean 4 total integer division where division by zero yields 0.</summary>
    public static int SafeDiv(int left, int right) => right == 0 ? 0 : left / right;

    /// <summary>Lean 4 total integer modulo where modulo by zero yields 0.</summary>
    public static int SafeMod(int left, int right) => right == 0 ? 0 : left % right;

    /// <summary>Clamp value into inclusive range [min, max].</summary>
    public static int Clamp(int value, int min, int max)
    {
        if (value < min) return min;
        if (value > max) return max;
        return value;
    }

    /// <summary>Return a new immutable-style list with the item appended.</summary>
    public static IReadOnlyList<T> Push<T>(IReadOnlyList<T> source, T item)
    {
        var list = new List<T>(source.Count + 1);
        list.AddRange(source);
        list.Add(item);
        return list;
    }

    /// <summary>Return a new list with the last element removed (total: empty stays empty).</summary>
    public static IReadOnlyList<T> Pop<T>(IReadOnlyList<T> source)
    {
        if (source.Count == 0) return Array.Empty<T>();
        var list = new List<T>(source.Count - 1);
        for (var i = 0; i < source.Count - 1; i++)
        {
            list.Add(source[i]);
        }
        return list;
    }

    /// <summary>Return a new list with the element at index removed (total: out-of-range is a no-op).</summary>
    public static IReadOnlyList<T> RemoveAt<T>(IReadOnlyList<T> source, int index)
    {
        if (index < 0 || index >= source.Count) return source;
        var list = new List<T>(source.Count - 1);
        for (var i = 0; i < source.Count; i++)
        {
            if (i != index) list.Add(source[i]);
        }
        return list;
    }

    /// <summary>Return an empty readonly list.</summary>
    public static IReadOnlyList<T> Clear<T>() => Array.Empty<T>();
}
