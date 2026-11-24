// Generated React + TypeScript ViewModel & View from Lean 4 Spec (TaskManager)
import React, { useMemo, useReducer } from 'react';

export interface TaskItem {
  title: string;
  priority: string;
  done: boolean;
}

export interface TaskManagerState {
  newTitle: string;
  priority: string;
  tasks: TaskItem[];
}

export interface TaskManagerEnv extends TaskManagerState {
  totalCount: number;
  doneCount: number;
  canAdd: boolean;
  cannotAdd: boolean;
}

export type TaskManagerAction =
  | { type: "AddTask" }
  | { type: "ClearTasks" }
  | { type: "setNewTitle"; value: string }
  | { type: "setPriority"; value: string }
  | { type: "removeTasksAt"; index: number };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: TaskManagerState = {
  newTitle: "",
  priority: "Normal",
  tasks: [{"title":"Design Lean 4 spec","priority":"High","done":true},{"title":"Verify list invariants","priority":"Normal","done":false}]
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

export function deriveEnv(state: TaskManagerState): TaskManagerEnv {
  const env = { ...state } as TaskManagerEnv;
  env.totalCount = Math.max(0, Math.floor(Number((env.tasks?.length ?? 0)) || 0));
  env.doneCount = Math.max(0, Math.floor(Number((env.tasks || []).filter(__r => Boolean(__r["done"])).length) || 0));
  env.canAdd = Boolean(((env.newTitle?.length ?? 0) >= 2));
  env.cannotAdd = Boolean((!((env.newTitle?.length ?? 0) >= 2)));
  return env;
}

export function checkInvariants(env: TaskManagerEnv): InvariantStatus[] {
  return [
    { name: "doneWithinTotal", holds: Boolean((env.doneCount <= env.totalCount)) }
  ];
}

export function reducer(state: TaskManagerState, action: TaskManagerAction): TaskManagerState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "AddTask":
      if (!env.canAdd) return state;
      return {
        ...state,
        tasks: [...(env.tasks || []), { "title": String(env.newTitle), "priority": String(env.priority), "done": Boolean(false) }],
        newTitle: String("")
      };
    case "ClearTasks":
      return {
        ...state,
        tasks: []
      };
    case "setNewTitle":
      return { ...state, newTitle: String(action.value) };
    case "setPriority":
      return { ...state, priority: String(action.value) };
    case "removeTasksAt":
      return { ...state, tasks: state.tasks.filter((_, idx) => idx !== action.index) };
    default:
      return state;
  }
}

export function TaskManager(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <section className="card-box layout-col variant-card">
        <h2 className="txt-h2">Verified Task Manager</h2>
        <div className="progress-wrap"><span>Completed Tasks</span><progress value={env.doneCount} max={Math.max(1, env.totalCount)} /></div>
        <label className="field-row"><span>Task Title</span><input type="text" placeholder="e.g. Prove preservation theorem..." value={state.newTitle} onChange={(e) => dispatch({ type: "setNewTitle", value: e.target.value })} /></label>
        <label className="field-row"><span>Priority</span><select value={state.priority} onChange={(e) => dispatch({ type: "setPriority", value: e.target.value })}><option value="High">High</option><option value="Normal">Normal</option><option value="Low">Low</option></select></label>
        {Boolean(env.cannotAdd) && <div className="alert-box alert-info"><strong>Title Required</strong><p>Enter at least 2 characters to enable + Add Task.</p></div>}
        <button type="button" className="btn btn-primary" disabled={Boolean(env.cannotAdd)} onClick={() => dispatch({ type: "AddTask" })}>+ Add Task</button>
        <ul className="data-list">{state.tasks.map((item, idx) => <li key={idx}>{"{title} — [{priority}]".replace(/\{(\w+)\}/g, (_, k) => String((item as Record<string, unknown>)[k] ?? ''))}</li>)}</ul>
        <button type="button" className="btn btn-danger" onClick={() => dispatch({ type: "ClearTasks" })}>Clear All</button>
      </section>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default TaskManager;
