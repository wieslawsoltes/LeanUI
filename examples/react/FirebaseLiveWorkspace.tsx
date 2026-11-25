// Generated React + TypeScript ViewModel & View from Lean 4 Spec (FirebaseLiveWorkspace)
import React, { useMemo, useReducer } from 'react';

export interface TicketDoc {
  id: number;
  title: string;
  priority: string;
  votes: number;
  resolved: boolean;
}

export interface ImportedRow {
  id: number;
  team: string;
  region: string;
  deployments: number;
}

export interface FirebaseLiveWorkspaceState {
  draftTitle: string;
  ticketQuery: string;
  liveTickets: TicketDoc[];
  localImportFile: ImportedRow[];
}

export interface FirebaseLiveWorkspaceEnv extends FirebaseLiveWorkspaceState {
  totalVotes: number;
  resolvedCount: number;
  canPublish: boolean;
  cannotPublish: boolean;
  openTicketsQuery: Record<string, unknown>[];
}

export type FirebaseLiveWorkspaceAction =
  | { type: "PublishTicket" }
  | { type: "setDraftTitle"; value: string }
  | { type: "setTicketQuery"; value: string }
  | { type: "removeLiveTicketsAt"; index: number }
  | { type: "removeLocalImportFileAt"; index: number }
  | { type: "setLiveTicketsRows"; rows: TicketDoc[] }
  | { type: "setLocalImportFileRows"; rows: ImportedRow[] };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: FirebaseLiveWorkspaceState = {
  draftTitle: "",
  ticketQuery: "",
  liveTickets: [{"id":1,"title":"Enable multi-tab Firestore onSnapshot sync","priority":"High","votes":24,"resolved":false},{"id":2,"title":"Add CSV & JSON local file drag-drop import","priority":"High","votes":19,"resolved":false},{"id":3,"title":"Verify REST & GraphQL connector schemas in Lean 4","priority":"Medium","votes":15,"resolved":true},{"id":4,"title":"Support Hacker News live feed filtering","priority":"High","votes":31,"resolved":false}],
  localImportFile: [{"id":1,"team":"Core Verification","region":"EU","deployments":42},{"id":2,"team":"Cloud Sync","region":"US","deployments":31},{"id":3,"team":"Studio UX","region":"APAC","deployments":28}]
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

export function deriveEnv(state: FirebaseLiveWorkspaceState): FirebaseLiveWorkspaceEnv {
  const env = { ...state } as FirebaseLiveWorkspaceEnv;
  env.totalVotes = Math.max(0, Math.floor(Number((env.liveTickets || []).reduce((__a, __r) => __a + (Number(__r["votes"]) || 0), 0)) || 0));
  env.resolvedCount = Math.max(0, Math.floor(Number((env.liveTickets || []).filter(__r => Boolean(__r["resolved"])).length) || 0));
  env.canPublish = Boolean(((env.draftTitle?.length ?? 0) >= 3));
  env.cannotPublish = Boolean((!((env.draftTitle?.length ?? 0) >= 3)));
  env.openTicketsQuery = ([...(env.liveTickets as unknown as Record<string, unknown>[])] as Record<string, unknown>[]);
  return env;
}

export function checkInvariants(env: FirebaseLiveWorkspaceEnv): InvariantStatus[] {
  return [
    { name: "resolvedLeTotal", holds: Boolean((env.resolvedCount <= (env.liveTickets?.length ?? 0))) }
  ];
}

export function reducer(state: FirebaseLiveWorkspaceState, action: FirebaseLiveWorkspaceAction): FirebaseLiveWorkspaceState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "PublishTicket":
      if (!env.canPublish) return state;
      return {
        ...state,
        liveTickets: [...(env.liveTickets || []), { "id": Math.max(0, Math.floor(Number(99) || 0)), "title": String(env.draftTitle), "priority": String("High"), "votes": Math.max(0, Math.floor(Number(1) || 0)), "resolved": Boolean(false) }],
        draftTitle: String("")
      };
    case "setDraftTitle":
      return { ...state, draftTitle: String(action.value) };
    case "setTicketQuery":
      return { ...state, ticketQuery: String(action.value) };
    case "removeLiveTicketsAt":
      return { ...state, liveTickets: state.liveTickets.filter((_, idx) => idx !== action.index) };
    case "removeLocalImportFileAt":
      return { ...state, localImportFile: state.localImportFile.filter((_, idx) => idx !== action.index) };
    case "setLiveTicketsRows":
      return { ...state, liveTickets: action.rows };
    case "setLocalImportFileRows":
      return { ...state, localImportFile: action.rows };
    default:
      return state;
  }
}

export function FirebaseLiveWorkspace(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <main className="card-box layout-col variant-card">
        <h2 className="txt-h2">Firebase Live Sync & Local CSV Workspace</h2>
        <section className="card-box layout-row variant-plain">
          <div className="stat-box"><span>Total Upvotes</span><strong>{String(env.totalVotes)}</strong></div>
          <div className="stat-box"><span>Resolved Docs</span><strong>{String(env.resolvedCount)}</strong></div>
        </section>
        <label className="field-row"><span>New Firestore Ticket</span><input type="text" placeholder="Describe issue (min 3 chars)..." value={state.draftTitle} onChange={(e) => dispatch({ type: "setDraftTitle", value: e.target.value })} /></label>
        <button type="button" className="btn btn-primary" disabled={Boolean(env.cannotPublish)} onClick={() => dispatch({ type: "PublishTicket" })}>+ Publish to Firestore</button>
        <table className="data-table"><thead><tr><th>Doc ID</th><th>Open Ticket (Realtime)</th><th>Priority</th><th>Votes</th></tr></thead><tbody>{env.openTicketsQuery.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["id"] ?? '')}</td><td>{String((row as Record<string, unknown>)["title"] ?? '')}</td><td>{String((row as Record<string, unknown>)["priority"] ?? '')}</td><td>{String((row as Record<string, unknown>)["votes"] ?? '')}</td></tr>)}</tbody></table>
        <label className="field-row"><span>Filter Open Tickets</span><input type="text" placeholder="Filter by title..." value={state.ticketQuery} onChange={(e) => dispatch({ type: "setTicketQuery", value: e.target.value })} /></label>
        <table className="data-table"><thead><tr><th>ID</th><th>Team (Local CSV)</th><th>Region</th><th>Deploys</th></tr></thead><tbody>{env.localImportFile.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["id"] ?? '')}</td><td>{String((row as Record<string, unknown>)["team"] ?? '')}</td><td>{String((row as Record<string, unknown>)["region"] ?? '')}</td><td>{String((row as Record<string, unknown>)["deployments"] ?? '')}</td></tr>)}</tbody></table>
      </main>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default FirebaseLiveWorkspace;
