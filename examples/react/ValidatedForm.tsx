// Generated React + TypeScript ViewModel & View from Lean 4 Spec (ValidatedForm)
import React, { useMemo, useReducer } from 'react';

export interface ValidatedFormState {
  username: string;
  accepted: boolean;
}

export interface ValidatedFormEnv extends ValidatedFormState {
  canSubmit: boolean;
  isDisabled: boolean;
}

export type ValidatedFormAction =
  | { type: "Submit" }
  | { type: "setUsername"; value: string }
  | { type: "setAccepted"; value: boolean };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: ValidatedFormState = {
  username: "",
  accepted: false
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

export function deriveEnv(state: ValidatedFormState): ValidatedFormEnv {
  const env = { ...state } as ValidatedFormEnv;
  env.canSubmit = Boolean((((env.username?.length ?? 0) >= 3) && env.accepted));
  env.isDisabled = Boolean((!env.canSubmit));
  return env;
}

export function checkInvariants(env: ValidatedFormEnv): InvariantStatus[] {
  return [
    { name: "validRule", holds: Boolean(((!env.canSubmit) || ((env.username?.length ?? 0) >= 3))) }
  ];
}

export function reducer(state: ValidatedFormState, action: ValidatedFormAction): ValidatedFormState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "Submit":
      return {
        ...state,
        username: String("")
      };
    case "setUsername":
      return { ...state, username: String(action.value) };
    case "setAccepted":
      return { ...state, accepted: Boolean(action.value) };
    default:
      return state;
  }
}

export function ValidatedForm(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <form className="card-box layout-col variant-card" onSubmit={(e) => e.preventDefault()}>
        <h2 className="txt-h2">Validated Form</h2>
        <label className="field-row"><span>Username (min 3 chars)</span><input type="text" placeholder="Enter Lean handle..." value={state.username} onChange={(e) => dispatch({ type: "setUsername", value: e.target.value })} /></label>
        <label className="check-row"><input type="checkbox" checked={state.accepted} onChange={(e) => dispatch({ type: "setAccepted", value: e.target.checked })} /> <span>Accept formal spec terms</span></label>
        <button type="button" className="btn btn-primary" disabled={Boolean(env.isDisabled)} onClick={() => dispatch({ type: "Submit" })}>Submit Form</button>
        <div className="badge">{"Valid to Submit: " + String(env.canSubmit)}</div>
      </form>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default ValidatedForm;
