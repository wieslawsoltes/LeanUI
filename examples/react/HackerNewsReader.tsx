// Generated React + TypeScript ViewModel & View from Lean 4 Spec (HackerNewsReader)
import React, { useMemo, useReducer } from 'react';

export interface HNStory {
  rank: number;
  id: number;
  title: string;
  author: string;
  score: number;
  comments: number;
  domain: string;
  url: string;
}

export interface HackerNewsReaderState {
  feedCategory: string;
  searchQuery: string;
  minScore: number;
  hnStories: HNStory[];
}

export interface HackerNewsReaderEnv extends HackerNewsReaderState {
  totalPoints: number;
  storyCount: number;
  filteredStories: Record<string, unknown>[];
}

export type HackerNewsReaderAction =
  | { type: "setSearchQuery"; value: string }
  | { type: "setMinScore"; value: number }
  | { type: "setFeedCategory"; value: string }
  | { type: "removeHnStoriesAt"; index: number }
  | { type: "setHnStoriesRows"; rows: HNStory[] };

export interface InvariantStatus {
  name: string;
  holds: boolean;
}

export const initState: HackerNewsReaderState = {
  feedCategory: "top",
  searchQuery: "",
  minScore: 0,
  hnStories: [{"rank":1,"id":42100001,"title":"Lean 4: Formally Verified UI Specifications in the Browser via WASM","author":"lean_architect","score":482,"comments":194,"domain":"lean-lang.org","url":"https://lean-lang.org/"},{"rank":2,"id":42100002,"title":"Show HN: Visual Node Graph Compiler with Zero-Server Theorem Proving","author":"formal_ui","score":345,"comments":112,"domain":"github.com","url":"https://github.com/"},{"rank":3,"id":42100003,"title":"Why Relational Queries and Local-First Sync Belong Together","author":"db_systems","score":268,"comments":87,"domain":"sqlite.org","url":"https://sqlite.org/"},{"rank":4,"id":42100004,"title":"Designing High-Contrast Industrial Interfaces for Complex IDEs","author":"ux_craft","score":191,"comments":64,"domain":"web.dev","url":"https://web.dev/"},{"rank":5,"id":42100005,"title":"Ask HN: Best Patterns for Type-Safe REST and Firebase Connectors?","author":"full_stack_dev","score":128,"comments":95,"domain":"news.ycombinator.com","url":"https://news.ycombinator.com/"}]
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

export function deriveEnv(state: HackerNewsReaderState): HackerNewsReaderEnv {
  const env = { ...state } as HackerNewsReaderEnv;
  env.totalPoints = Math.max(0, Math.floor(Number((env.hnStories || []).reduce((__a, __r) => __a + (Number(__r["score"]) || 0), 0)) || 0));
  env.storyCount = Math.max(0, Math.floor(Number((env.hnStories?.length ?? 0)) || 0));
  env.filteredStories = ([...(env.hnStories as unknown as Record<string, unknown>[])] as Record<string, unknown>[]);
  return env;
}

export function checkInvariants(env: HackerNewsReaderEnv): InvariantStatus[] {
  return [
    { name: "minScoreBounded", holds: Boolean((env.minScore <= 500)) },
    { name: "pointsNonNeg", holds: Boolean((env.totalPoints >= 0)) }
  ];
}

export function reducer(state: HackerNewsReaderState, action: HackerNewsReaderAction): HackerNewsReaderState {
  const env = deriveEnv(state);
  void env;
  switch (action.type) {
    case "setSearchQuery":
      return { ...state, searchQuery: String(action.value) };
    case "setMinScore":
      return { ...state, minScore: Math.max(0, Math.floor(Number(action.value) || 0)) };
    case "setFeedCategory":
      return { ...state, feedCategory: String(action.value) };
    case "removeHnStoriesAt":
      return { ...state, hnStories: state.hnStories.filter((_, idx) => idx !== action.index) };
    case "setHnStoriesRows":
      return { ...state, hnStories: action.rows };
    default:
      return state;
  }
}

export function HackerNewsReader(): React.JSX.Element {
  const [state, dispatch] = useReducer(reducer, initState);
  const env = useMemo(() => deriveEnv(state), [state]);
  const invariants = useMemo(() => checkInvariants(env), [env]);
  const allHold = invariants.every((i) => i.holds);

  return (
    <div className="app-root">
      <main className="card-box layout-col variant-card">
        <nav className="gen-navbar"><strong>Y Hacker News Reader</strong><div className="nav-links"><a key="Top" href="#">Top</a><a key="New" href="#">New</a><a key="Best" href="#">Best</a><a key="Ask" href="#">Ask</a><a key="Show" href="#">Show</a></div></nav>
        <section className="card-box layout-row variant-plain">
          <div className="stat-box"><span>Loaded Stories</span><strong>{String(env.storyCount)}</strong></div>
          <div className="stat-box"><span>Total Points</span><strong>{String(env.totalPoints)} pts</strong></div>
        </section>
        <section className="card-box layout-row variant-bordered">
          <label className="field-row"><span>HN Feed</span><select value={state.feedCategory} onChange={(e) => dispatch({ type: "setFeedCategory", value: e.target.value })}><option value="top">top</option><option value="new">new</option><option value="best">best</option><option value="ask">ask</option><option value="show">show</option></select></label>
          <label className="field-row"><span>Filter Title</span><input type="text" placeholder="Search stories..." value={state.searchQuery} onChange={(e) => dispatch({ type: "setSearchQuery", value: e.target.value })} /></label>
          <button type="button" className="btn btn-primary">↻ Fetch Live HN</button>
        </section>
        <label className="field-row"><span>Min Score</span><input type="range" min={0} max={500} step={25} value={state.minScore} onChange={(e) => dispatch({ type: "setMinScore", value: Number(e.target.value) || 0 })} /></label>
        <div className="gen-scroll dir-both layout-col bordered" style={{"maxHeight":320,"padding":4,"overflow":"auto"}} tabIndex={0} role="region" aria-label="StoriesScrollView">
          <table className="data-table"><thead><tr><th>#</th><th>Story Title</th><th>Author</th><th>Points</th><th>Comments</th><th>Source</th></tr></thead><tbody>{env.filteredStories.map((row, idx) => <tr key={idx}><td>{String((row as Record<string, unknown>)["rank"] ?? '')}</td><td>{String((row as Record<string, unknown>)["title"] ?? '')}</td><td>{String((row as Record<string, unknown>)["author"] ?? '')}</td><td>{String((row as Record<string, unknown>)["score"] ?? '')}</td><td>{String((row as Record<string, unknown>)["comments"] ?? '')}</td><td>{String((row as Record<string, unknown>)["domain"] ?? '')}</td></tr>)}</tbody></table>
        </div>
      </main>
      <div className={allHold ? 'inv-bar' : 'inv-bar violated'}>
        {invariants.length
          ? invariants.map((i) => `${i.holds ? '✓' : '✗'} ${i.name}`).join('  |  ')
          : '✓ Specification active'}
      </div>
    </div>
  );
}

export default HackerNewsReader;
