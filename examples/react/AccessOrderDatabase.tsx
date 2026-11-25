// Generated React + TypeScript ViewModel & View from Lean 4 Spec (AccessOrderDatabase)
import React, { useMemo, useReducer } from 'react';

export interface CustomerRow {
  id: number;
  customerName: string;
  tier: string;
  active: boolean;
}

export interface OrderRow {
  orderId: number;
  customerId: number;
  product: string;
  amount: number;
  paid: boolean;
}

export interface AccessOrderDatabaseState {
  minAmount: number;
  productFilter: string;
  customers: CustomerRow[];
  orders: OrderRow[];
}

export interface AccessOrderDatabaseEnv extends AccessOrderDatabaseState {
  totalRevenue: number;
  paidCount: number;
  orderCustomerReport: Record<string, unknown>[];
}

export type AccessOrderDatabaseAction =
  | { type: "InsertSampleOrder" }
  | { type: "setProductFilter"; value: string }
  | { type: "setMinAmount"; value: number }
  | { type: "removeCustomersAt"; index: number }
  | { type: "removeOrdersAt"; index: number }
  | { type: "setCustomersRows"; rows: CustomerRow[] }
  | { type: "setOrdersRows"; rows: OrderRow[] };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: AccessOrderDatabaseState = {
  minAmount: 0,
  productFilter: "",
  customers: [{"id":1,"customerName":"Acme Robotics","tier":"Enterprise","active":true},{"id":2,"customerName":"Nordic Aero","tier":"Enterprise","active":true},{"id":3,"customerName":"Veritas Labs","tier":"Pro","active":true},{"id":4,"customerName":"Helios Energy","tier":"Standard","active":true}],
  orders: [{"orderId":101,"customerId":1,"product":"Lean 4 Verification Suite","amount":480,"paid":true},{"orderId":102,"customerId":2,"product":"Telemetry Edge Node","amount":750,"paid":true},{"orderId":103,"customerId":3,"product":"Formal Audit Pack","amount":290,"paid":false},{"orderId":104,"customerId":1,"product":"Hardware Invariant Kit","amount":610,"paid":true},{"orderId":105,"customerId":4,"product":"Studio Seat License","amount":180,"paid":false}]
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

export function deriveEnv(state: AccessOrderDatabaseState): AccessOrderDatabaseEnv {
  const env = { ...state } as AccessOrderDatabaseEnv;
  env.totalRevenue = Math.max(0, Math.floor(Number((env.orders || []).reduce((__a, __r) => __a + (Number(__r["amount"]) || 0), 0)) || 0));
  env.paidCount = Math.max(0, Math.floor(Number((env.orders || []).filter(__r => Boolean(__r["paid"])).length) || 0));
  env.orderCustomerReport = ([...(env.orders as unknown as Record<string, unknown>[])] as Record<string, unknown>[]);
  return env;
}

export function checkInvariants(env: AccessOrderDatabaseEnv): InvariantStatus[] {
  return [
    { name: "minAmountBounded", holds: Boolean((env.minAmount <= 1000)) },
    { name: "paidLeOrders", holds: Boolean((env.paidCount <= (env.orders?.length ?? 0))) }
  ];
}

export function reducer(state: AccessOrderDatabaseState, action: AccessOrderDatabaseAction): AccessOrderDatabaseState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "InsertSampleOrder":
      return {
        ...state,
        orders: [...(env.orders || []), { "orderId": Math.max(0, Math.floor(Number(106) || 0)), "customerId": Math.max(0, Math.floor(Number(2) || 0)), "product": String("Priority Support Plan"), "amount": Math.max(0, Math.floor(Number(420) || 0)), "paid": Boolean(true) }]
      };
    case "setProductFilter":
      return { ...state, productFilter: String(action.value) };
    case "setMinAmount":
      return { ...state, minAmount: Math.max(0, Math.floor(Number(action.value) || 0)) };
    case "removeCustomersAt":
      return { ...state, customers: state.customers.filter((_, idx) => idx !== action.index) };
    case "removeOrdersAt":
      return { ...state, orders: state.orders.filter((_, idx) => idx !== action.index) };
    case "setCustomersRows":
      return { ...state, customers: action.rows };
    case "setOrdersRows":
      return { ...state, orders: action.rows };
    default:
      return state;
  }
}

export function AccessOrderDatabase(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <main className="card-box layout-col variant-card">
        <h2 className="txt-h2">NorthwindLite — MS Access Relational Orders DB</h2>
        <section className="card-box layout-row variant-plain">
          <div className="stat-box"><span>Total Order Value</span><strong>{String(env.totalRevenue)} USD</strong></div>
          <div className="stat-box"><span>Paid Orders</span><strong>{String(env.paidCount)}</strong></div>
        </section>
        <label className="field-row"><span>Query Product Filter</span><input type="text" placeholder="Search products..." value={state.productFilter} onChange={(e) => dispatch({ type: "setProductFilter", value: e.target.value })} /></label>
        <label className="field-row"><span>WHERE amount >=</span><input type="range" min={0} max={1000} step={50} value={state.minAmount} onChange={(e) => dispatch({ type: "setMinAmount", value: Number(e.target.value) || 0 })} /></label>
        <div className="gen-scroll dir-both layout-col bordered" style={{"maxHeight":260,"padding":4,"overflow":"auto"}} tabIndex={0} role="region" aria-label="OrdersScrollView">
          <table className="data-table"><thead><tr><th>Order #</th><th>Customer (JOIN)</th><th>Tier</th><th>Product</th><th>Amount ($)</th><th>Paid</th></tr></thead><tbody>{env.orderCustomerReport.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["orderId"] ?? '')}</td><td>{String((row as Record<string, unknown>)["customerName"] ?? '')}</td><td>{String((row as Record<string, unknown>)["tier"] ?? '')}</td><td>{String((row as Record<string, unknown>)["product"] ?? '')}</td><td>{String((row as Record<string, unknown>)["amount"] ?? '')}</td><td>{String((row as Record<string, unknown>)["paid"] ?? '')}</td></tr>)}</tbody></table>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: "InsertSampleOrder" })}>+ Quick Insert Sample Order</button>
        <table className="data-table"><thead><tr><th>ID (PK)</th><th>Customer Name</th><th>Tier</th><th>Active</th></tr></thead><tbody>{env.customers.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["id"] ?? '')}</td><td>{String((row as Record<string, unknown>)["customerName"] ?? '')}</td><td>{String((row as Record<string, unknown>)["tier"] ?? '')}</td><td>{String((row as Record<string, unknown>)["active"] ?? '')}</td></tr>)}</tbody></table>
      </main>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default AccessOrderDatabase;
