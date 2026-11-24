// Generated React + TypeScript ViewModel & View from Lean 4 Spec (InventoryDashboard)
import React, { useMemo, useReducer } from 'react';

export interface InventoryItem {
  name: string;
  stock: number;
  price: number;
}

export interface InventoryDashboardState {
  showAlerts: boolean;
  items: InventoryItem[];
}

export interface InventoryDashboardEnv extends InventoryDashboardState {
  totalStock: number;
  totalValue: number;
  hasLowStock: boolean;
}

export type InventoryDashboardAction =
  | { type: "RestockSample" }
  | { type: "RemoveLast" }
  | { type: "setShowAlerts"; value: boolean }
  | { type: "removeItemsAt"; index: number };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: InventoryDashboardState = {
  showAlerts: true,
  items: [{"name":"FPGA Dev Kit","stock":4,"price":180},{"name":"USB-C Analyzer","stock":7,"price":65},{"name":"Thermal Sensor","stock":3,"price":24}]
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

export function deriveEnv(state: InventoryDashboardState): InventoryDashboardEnv {
  const env = { ...state } as InventoryDashboardEnv;
  env.totalStock = Math.max(0, Math.floor(Number((env.items || []).reduce((__a, __r) => __a + (Number(__r["stock"]) || 0), 0)) || 0));
  env.totalValue = Math.max(0, Math.floor(Number((env.items || []).reduce((__a, __r) => __a + (Number(__r["price"]) || 0), 0)) || 0));
  env.hasLowStock = Boolean((env.totalStock < 15));
  return env;
}

export function checkInvariants(env: InventoryDashboardEnv): InvariantStatus[] {
  return [
    { name: "nonNegValue", holds: Boolean((env.totalValue >= 0)) }
  ];
}

export function reducer(state: InventoryDashboardState, action: InventoryDashboardAction): InventoryDashboardState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "RestockSample":
      return {
        ...state,
        items: [...(env.items || []), { "name": String("Sensor Module"), "stock": Math.max(0, Math.floor(Number(6) || 0)), "price": Math.max(0, Math.floor(Number(45) || 0)) }]
      };
    case "RemoveLast":
      return {
        ...state,
        items: (env.items || []).slice(0, -1)
      };
    case "setShowAlerts":
      return { ...state, showAlerts: Boolean(action.value) };
    case "removeItemsAt":
      return { ...state, items: state.items.filter((_, idx) => idx !== action.index) };
    default:
      return state;
  }
}

export function InventoryDashboard(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <section className="card-box layout-col variant-card">
        <h2 className="txt-h2">Hardware Inventory</h2>
        <button type="button" className="btn btn-secondary" onClick={() => dispatch({ type: "RemoveLast" })}>Remove Last Row</button>
        <div className="badge">{"Total Units: " + String(env.totalStock)}</div>
        <label className="check-row"><input type="checkbox" checked={state.showAlerts} onChange={(e) => dispatch({ type: "setShowAlerts", value: e.target.checked })} /> <span>Show Low-Stock Alert</span></label>
        {Boolean(env.showAlerts) && (
          <>
            {Boolean(env.hasLowStock) && <div className="alert-box alert-warning"><strong>Low Inventory Warning</strong><p>Total stock is below 15 units — consider restocking.</p></div>}
          </>
        )}
        <table className="data-table"><thead><tr><th>Part Name</th><th>Stock</th><th>Price ($)</th></tr></thead><tbody>{state.items.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["name"] ?? '')}</td><td>{String((row as Record<string, unknown>)["stock"] ?? '')}</td><td>{String((row as Record<string, unknown>)["price"] ?? '')}</td></tr>)}</tbody></table>
        <section className="subprogram-box"><strong>Sub-Program: AuditCounter</strong></section>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "RestockSample" })}>+ Add Sensor Module</button>
      </section>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default InventoryDashboard;
