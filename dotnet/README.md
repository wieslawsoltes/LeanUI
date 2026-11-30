# LeanUI .NET & Uno Platform 7 Reactor NuGet Packages

Reusable .NET NuGet packages shipped directly from the LeanUI repository for **any .NET application** (Uno Platform 7 Reactor, Avalonia, MAUI, Blazor, WinUI, ASP.NET Core, Console) with first-class Lean 4 formal verification integration.

## Packages

| Package ID | Target Frameworks | Purpose |
|---|---|---|
| **`LeanUI.Runtime`** | `net8.0;net10.0` | Zero-dependency MVU reducer store (`LeanReducerStore<TState, TAction>`), time-travel history, strict/diagnostic invariant enforcement, Lean 4 arithmetic semantics (`LeanMath`), SHA-256 `LeanProofManifest`, and `LeanVerifierRunner` to invoke `lean` / `lake` from .NET apps & tests. |
| **`LeanUI.Lean.Build`** | `netstandard2.0` (MSBuild targets) | Development-dependency MSBuild integration (`build/` + `buildTransitive/`): discovers `Specs/**/*.lean`, runs `lean` / `lake build` when `LeanUIEnableProofCheck=true`, and embeds `LeanUI.ProofManifest.g.json` into the compiled assembly. |
| **`LeanUI.Uno.Reactor`** | `net8.0;net10.0` | Uno Platform 7 (`Microsoft.UI.Reactor`) MVU store host (`LeanReactorStoreHost`), WCAG contrast-verified `LeanReactorTheme`, docking/nav-rail/tab-view state controllers, and multi-screen `LeanReactorRouter`. |

## Build, Test & Pack NuGet Packages Locally

```bash
dotnet test dotnet/LeanUI.DotNet.sln
dotnet pack dotnet/LeanUI.DotNet.sln -c Release -o dotnet/nupkgs
```

Or via npm scripts from the repository root:

```bash
npm run test:dotnet
npm run pack:dotnet
```

## Using in Any .NET Project

```xml
<ItemGroup>
  <PackageReference Include="LeanUI.Runtime" Version="0.1.0" />
  <PackageReference Include="LeanUI.Lean.Build" Version="0.1.0" PrivateAssets="all" />
  <!-- For Uno Platform 7 (Microsoft.UI.Reactor) projects: -->
  <PackageReference Include="LeanUI.Uno.Reactor" Version="0.1.0" />
</ItemGroup>

<PropertyGroup>
  <!-- Enable real Lean 4 proof checking during `dotnet build` -->
  <LeanUIEnableProofCheck>true</LeanUIEnableProofCheck>
</PropertyGroup>
```
