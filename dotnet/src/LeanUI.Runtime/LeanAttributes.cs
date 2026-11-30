namespace LeanUI.Runtime;

/// <summary>
/// Links a generated or hand-authored .NET component, state, or reducer to its formal Lean 4 specification.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Struct, Inherited = false, AllowMultiple = false)]
public sealed class LeanVerifiedSpecAttribute : Attribute
{
    public string SpecTitle { get; }
    public string LeanModule { get; }
    public string[] Invariants { get; set; } = Array.Empty<string>();
    public string LeanToolchain { get; set; } = "leanprover/lean4:v4.14.0";

    public LeanVerifiedSpecAttribute(string specTitle, string leanModule)
    {
        SpecTitle = specTitle;
        LeanModule = leanModule;
    }
}

/// <summary>
/// Marks a method or property that evaluates a Lean 4 formal invariant predicate at runtime.
/// </summary>
[AttributeUsage(AttributeTargets.Method | AttributeTargets.Property, Inherited = false, AllowMultiple = true)]
public sealed class LeanInvariantAttribute : Attribute
{
    public string Name { get; }
    public string Expression { get; }

    public LeanInvariantAttribute(string name, string expression)
    {
        Name = name;
        Expression = expression;
    }
}

/// <summary>
/// Marks a reducer action type corresponding to a constructor of the Lean 4 Action inductive type.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Struct, Inherited = false, AllowMultiple = false)]
public sealed class LeanActionAttribute : Attribute
{
    public string ConstructorName { get; }

    public LeanActionAttribute(string constructorName)
    {
        ConstructorName = constructorName;
    }
}
