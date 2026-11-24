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
      return { ...state, unitPrice: Math.max(0, Math.floor(Number(action.value) || 0)) };
    case "setQty":
      return { ...state, qty: Math.max(0, Math.floor(Number(action.value) || 0)) };
    default:
      return state;
  }
}

export function CartCalculator(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <section className="card-box layout-col variant-card">
        <h2 className="txt-h2">Cart Calculator</h2>
        <label className="field-row"><span>Unit Price ($)</span><input type="number" placeholder="25" value={state.unitPrice} onChange={(e) => dispatch({ type: "setUnitPrice", value: Number(e.target.value) || 0 })} /></label>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "AddOne" })}>+ Add One</button>
        <label className="field-row"><span>Quantity</span><input type="number" placeholder="2" value={state.qty} onChange={(e) => dispatch({ type: "setQty", value: Number(e.target.value) || 0 })} /></label>
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "RemoveOne" })}>− Remove One</button>
        <div className="badge">{"Subtotal: $" + String(env.subtotal)}</div>
      </section>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default CartCalculator;
