# React + TypeScript (Vite) Export

The **React + TypeScript (Vite)** exporter emits clean, idiomatic **React 18 + TypeScript 5** functional components paired with a complete **Vite** project scaffold (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/components/<App>.tsx`, and `specs/<App>.lean`).

<!-- diagram: export-target-react | React + TypeScript (Vite) Compilation Pipeline — SpecGraph → CodegenGraphIR → React Native Artifacts & Companion Runtimes -->

---

## Target Identity & Capabilities

| Property | Value |
| :--- | :--- |
| **Target ID** | `react` |
| **CLI Aliases** | `tsx`, `react_tsx` |
| **Category** | Web & Rich Media (`web`) |
| **Primary Language** | `tsx` (`.tsx`) |
| **Default File Name** | `CartCalculator.tsx` |
| **Platform Summary** | React 18 + TypeScript + Vite SPA |
| **Single-File Preview & Download** | Yes (`148` lines on `CartCalculator` preset) |
| **Runnable Project ZIP** | Yes (full buildable project scaffold) |
| **Multi-Screen Solution ZIP** | Yes (multi-module navigation + shared state) |

### When to Choose React
- Drop verified LeanUI components directly into existing React/Next.js/Vite web applications with full strict TypeScript types.
- Export full multi-screen Solutions as a routed React SPA (`supportsSolutionZip: true`) with shared ViewModel state.
- Benefit from typed `useState`/`useMemo`/`useCallback` hooks and clean CSS modules/tokens.

---

## Configurable Export Options (`optionsSchema`)

Configure these options live in **Studio’s Unified Code Panel**, inside the **Export Wizard**, or via repeatable `--target-opt` flags in `@leanui/cli`:

This target uses zero-configuration idiomatic defaults (no target-specific `optionsSchema` overrides are required).

---

## LeanUI Graph → React Mapping

| LeanUI Graph Construct | Generated React Idiom |
| :--- | :--- |
| `StateNode` | Typed `AppState` interface + `useState<AppState>(INITIAL_STATE)` |
| `ComputedNode` | Memoized `useMemo` derived values keeping renders fast and predictable |
| `ActionNode` + `guard` | Pure `reduce(state, action)` / `dispatch` callbacks with guard checks and `Math.max(0, ...)` `Nat` clamping |
| `CollectionNode` | Typed immutable arrays (`readonly Item[]`) rendered via keyed `.map(...)` JSX lists |
| `InvariantNode` | Live `invariantsHold` status banner + typed `checkInvariants(state)` helper |

---

## Live Generated Code Example (`CartCalculator` Preset)

Below is actual live output emitted by `defaultCodegenRegistry.generateSingle('react', clonePreset('cart'))` with default options:

```tsx
// Generated React + TypeScript ViewModel & View from Lean 4 Spec (CartCalculator)
import React, { useMemo, useReducer } from 'react';

export interface CartCalculatorState {
  unitPrice: number;
  qty: number;
}

export interface CartCalculatorEnv extends CartCalculatorState {
  subtotal: number;
}

export type CartCalculatorAction =
  | { type: "AddOne" }
  | { type: "RemoveOne" }
  | { type: "setUnitPrice"; value: number }
  | { type: "setQty"; value: number };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: CartCalculatorState = {
  unitPrice: 25,
  qty: 2
};

function __leanDiv(a: number, b: number): number {
  return b === 0 ? 0 : Math.trunc(a / b);
}

function __leanMod(a: number, b: number): number {
  return b === 0 ? 0 : a % b;
}

function __leanClamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}


export function deriveEnv(state: CartCalculatorState): CartCalculatorEnv {
  const env = { ...state } as CartCalculatorEnv;
  env.subtotal = Math.max(0, Math.floor(Number((env.unitPrice * env.qty)) || 0));
  return env;
}

export function checkInvariants(env: CartCalculatorEnv): InvariantStatus[] {
  return [
    { name: "nonNegTotal", holds: Boolean((env.subtotal >= 0)) }
  ];
}

export function reducer(state: CartCalculatorState, action: CartCalculatorAction): CartCalculatorState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "AddOne":
      return {
        ...state,
        qty: Math.max(0, Math.floor(Number((env.qty + 1)) || 0))
      };
    case "RemoveOne":
      return {
        ...state,
        qty: Math.max(0, Math.floor(Number(Math.max(0, (env.qty - 1))) || 0))
      };
    case "setUnitPrice":
... (80 more lines in full generated CartCalculator.tsx)
```

> [!TIP]
> You can inspect the complete live output for any of LeanUI’s **50 presets** (or your own custom graph) directly inside **LeanUI Studio → Code Panel → Web & Rich Media → React**, or open it in a split document pane alongside the Graph Canvas.

---

## Exported Project Layout & Companion Runtimes

### Standard Project Files (`CartCalculator`)

| File Path | Role |
| :--- | :--- |
| `package.json` | Native build manifest / project configuration |
| `tsconfig.json` | Native build manifest / project configuration |
| `vite.config.ts` | Native build manifest / project configuration |
| `index.html` | Application bootstrap entry point / standard module |
| `src/main.tsx` | Application bootstrap entry point / standard module |
| `src/index.css` | Generated source / configuration artifact |
| `src/components/CartCalculator.tsx` | Generated source / configuration artifact |
| `src/App.tsx` | Application bootstrap entry point / standard module |
| `README.md` | Generated target quickstart & build instructions |
| `specs/CartCalculator.lean` | Formal Lean 4 invariant specification bundled alongside native code |

### Automatic Companion Runtimes (`LeanUIFeatures`, `OsHardwareBridge`, `FrameworkUx`)

Generates typed TypeScript modules (`src/leanuiFeatures.ts`, `src/osHardwareBridge.ts`, `src/frameworkUx.ts`) wrapping Web Clipboard, File Picker, Window/Fullscreen, WebBluetooth/USB/MIDI/Gamepad, Undo/Redo stack, Command Palette, and Focus Trap hooks.

| Companion Module | Emitted File(s) | Trigger Condition |
| :--- | :--- | :--- |
| **234-Node Feature Runtime** | `src/leanuiFeatures.ts` | Auto-emitted when graph uses specialized atomic/domain nodes |
| **OS / Hardware / Mobile Bridge** | `src/osHardwareBridge.ts` | Auto-emitted when graph uses OS/hardware/mobile integration nodes |
| **Cross-Framework UX Runtime** | `src/frameworkUx.ts` | Auto-emitted when graph uses responsive UX / command / undo / a11y nodes |

---

## Studio, CLI & Native Toolchain Commands

### Export in LeanUI Studio
1. **Live Preview**: Open the **Code** dock panel (or right-click any document tab → **Split Right** → **Code View**), filter by **Web & Rich Media**, and select **React**.
2. **Export Wizard**: Click **`Export ▾ → Export Wizard (36 Targets)…`**, check **React + TypeScript (Vite)**, adjust options if needed, and click **Download Project ZIP** (or include it in **Export All ZIP**).

### Export & Build from Command Line

**Prerequisites**: Node.js 20+ and npm (or pnpm/yarn).

```bash
# Export a complete Vite + React + TypeScript project
leanui --preset cart --react-project ./out-react

# Install dependencies, type-check, and launch Vite dev server
cd ./out-react
npm install
npx tsc --noEmit
npm run dev
```

---

## Best Practices & Target Notes

- Every exported React project includes `specs/<App>.lean` so CI can type-check both TypeScript (`tsc --noEmit`) and formal invariants (`lake build`).
- Use Studio Split Panels to compare React TSX side-by-side with React Native or SwiftUI while editing your graph.

---

## Related Export Guides

- **[Standalone HTML5](./target-html.md)** — Zero-Dependency Standalone HTML5 + CSS + Vanilla JS
- **[React Native (TypeScript / Expo)](./target-react-native.md)** — iOS & Android · React Native 0.76 + TypeScript / Expo
- **[Uno Platform 7 (Reactor / MVVM + XAML · C# / VB.NET)](./target-uno-reactor.md)** — Uno Platform 7 · C# & VB.NET Reactor (MVU) / MVVM + XAML (Cross-Platform)
- **[Export & 36-Target Overview Hub](./00-export-overview.md)**
- **[Multi-Output Split Panels & Export Wizard](./01-export-wizard-and-multi-output.md)**
- **[CLI Export, CI/CD & MCP Tools](./02-cli-and-automation-export.md)**
- **[Companion Runtimes & Feature Parity](./04-companion-runtimes-and-feature-parity.md)**
