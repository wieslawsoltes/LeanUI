// Generated React + TypeScript ViewModel & View from Lean 4 Spec (BoundedCounter)
import React, { useMemo, useReducer } from 'react';

export interface BoundedCounterState {
  count: number;
  maxLimit: number;
}

export interface BoundedCounterEnv extends BoundedCounterState {
  atLimit: boolean;
}

export type BoundedCounterAction =
  | { type: "Increment" }
  | { type: "Reset" };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: BoundedCounterState = {
  count: 0,
  maxLimit: 10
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

export function deriveEnv(state: BoundedCounterState): BoundedCounterEnv {
  const env = { ...state } as BoundedCounterEnv;
  env.atLimit = Boolean((env.count >= env.maxLimit));
  return env;
}

export function checkInvariants(env: BoundedCounterEnv): InvariantStatus[] {
  return [
    { name: "withinBounds", holds: Boolean((env.count <= env.maxLimit)) }
  ];
}

export function reducer(state: BoundedCounterState, action: BoundedCounterAction): BoundedCounterState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "Increment":
      return {
        ...state,
        count: Math.max(0, Math.floor(Number(Math.min(env.maxLimit, (env.count + 1))) || 0))
      };
    case "Reset":
      return {
        ...state,
        count: Math.max(0, Math.floor(Number(0) || 0))
      };
    default:
      return state;
  }
}

export function BoundedCounter(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <section className="card-box layout-col variant-card">
        <h2 className="txt-h2">Bounded Counter</h2>
        <div className="badge">{"Count: " + String(env.count)}</div>
        <button type="button" className="btn btn-primary" disabled={Boolean(env.atLimit)} onClick={() => dispatch({ type: "Increment" })}>+ Increment</button>
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "Reset" })}>Reset to 0</button>
      </section>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default BoundedCounter;
