/**
 * Immutable HTML5 DOM Operations, 4 Modern Web Guidance Templates & 40-Step Undo/Redo Stack.
 */
import { uid } from '../utils.js';
import { parseCssTextToRules } from './html-codec.js';
import type {
  HtmlCssRule,
  HtmlDocument,
  HtmlDocumentSnapshot,
  HtmlElementNode,
  HtmlHeadMeta,
  HtmlTemplateId,
  HtmlTransformKind
} from './types.js';

const MAX_HTML_HISTORY = 40;

function takeSnapshot(doc: HtmlDocument): HtmlDocumentSnapshot {
  return {
    head: structuredClone(doc.head),
    root: structuredClone(doc.root),
    cssRules: structuredClone(doc.cssRules),
    transforms: structuredClone(doc.transforms),
    selectedNodeId: doc.selectedNodeId
  };
}

export function commitHtmlChange(
  doc: HtmlDocument,
  mutate: (draft: HtmlDocument) => void
): HtmlDocument {
  const snap = takeSnapshot(doc);
  const next: HtmlDocument = {
    ...doc,
    head: structuredClone(doc.head),
    root: structuredClone(doc.root),
    cssRules: structuredClone(doc.cssRules),
    transforms: structuredClone(doc.transforms),
    historyPast: [...doc.historyPast.slice(-(MAX_HTML_HISTORY - 1)), snap],
    historyFuture: []
  };
  mutate(next);
  return next;
}

export function undoHtmlDocument(doc: HtmlDocument): HtmlDocument {
  if (doc.historyPast.length === 0) return doc;
  const prev = doc.historyPast[doc.historyPast.length - 1];
  const cur = takeSnapshot(doc);
  return {
    ...doc,
    head: structuredClone(prev.head),
    root: structuredClone(prev.root),
    cssRules: structuredClone(prev.cssRules),
    transforms: structuredClone(prev.transforms),
    selectedNodeId: prev.selectedNodeId,
    historyPast: doc.historyPast.slice(0, -1),
    historyFuture: [cur, ...doc.historyFuture.slice(0, MAX_HTML_HISTORY - 1)]
  };
}

export function redoHtmlDocument(doc: HtmlDocument): HtmlDocument {
  if (doc.historyFuture.length === 0) return doc;
  const nextSnap = doc.historyFuture[0];
  const cur = takeSnapshot(doc);
  return {
    ...doc,
    head: structuredClone(nextSnap.head),
    root: structuredClone(nextSnap.root),
    cssRules: structuredClone(nextSnap.cssRules),
    transforms: structuredClone(nextSnap.transforms),
    selectedNodeId: nextSnap.selectedNodeId,
    historyPast: [...doc.historyPast, cur],
    historyFuture: doc.historyFuture.slice(1)
  };
}

export function findHtmlNodeById(root: HtmlElementNode, id: string | null): HtmlElementNode | null {
  if (!id) return null;
  if (root.id === id) return root;
  for (const ch of root.children) {
    const found = findHtmlNodeById(ch, id);
    if (found) return found;
  }
  return null;
}

export function flattenHtmlElements(root: HtmlElementNode): HtmlElementNode[] {
  const out: HtmlElementNode[] = [root];
  for (const ch of root.children) {
    out.push(...flattenHtmlElements(ch));
  }
  return out;
}

function removeNodeRecursive(parent: HtmlElementNode, targetId: string): boolean {
  const idx = parent.children.findIndex((c) => c.id === targetId);
  if (idx >= 0) {
    parent.children.splice(idx, 1);
    return true;
  }
  for (const ch of parent.children) {
    if (removeNodeRecursive(ch, targetId)) return true;
  }
  return false;
}

export function insertHtmlElement(
  doc: HtmlDocument,
  parentId: string | null,
  node: HtmlElementNode
): HtmlDocument {
  return commitHtmlChange(doc, (draft) => {
    const container =
      findHtmlNodeById(draft.root, parentId) ||
      draft.root.children.find((c) => c.tag === 'main') ||
      draft.root;
    // Void elements & leaf headings shouldn't receive children — fall back to main/body
    const target = ['header', 'nav', 'main', 'section', 'article', 'aside', 'footer', 'form', 'div', 'ul', 'ol', 'body', 'details'].includes(container.tag)
      ? container
      : draft.root.children.find((c) => c.tag === 'main') || draft.root;
    target.children.push(node);
    draft.selectedNodeId = node.id;
  });
}

export function updateHtmlElement(
  doc: HtmlDocument,
  nodeId: string,
  patch: { tag?: string; text?: string; attrs?: Record<string, string> }
): HtmlDocument {
  return commitHtmlChange(doc, (draft) => {
    const target = findHtmlNodeById(draft.root, nodeId);
    if (!target) return;
    if (patch.tag && target.id !== draft.root.id) target.tag = patch.tag.toLowerCase();
    if (patch.text !== undefined) target.text = patch.text;
    if (patch.attrs !== undefined) target.attrs = { ...patch.attrs };
  });
}

export function deleteHtmlElement(doc: HtmlDocument, nodeId: string): HtmlDocument {
  if (nodeId === doc.root.id) return doc;
  return commitHtmlChange(doc, (draft) => {
    removeNodeRecursive(draft.root, nodeId);
    if (draft.selectedNodeId === nodeId) {
      draft.selectedNodeId = draft.root.children[0]?.id || draft.root.id;
    }
  });
}

export function updateHtmlHead(doc: HtmlDocument, patch: Partial<HtmlHeadMeta>): HtmlDocument {
  return commitHtmlChange(doc, (draft) => {
    draft.head = { ...draft.head, ...patch };
  });
}

export function upsertHtmlCssRule(doc: HtmlDocument, rule: HtmlCssRule): HtmlDocument {
  return commitHtmlChange(doc, (draft) => {
    const idx = draft.cssRules.findIndex((r) => r.id === rule.id || r.selector === rule.selector);
    if (idx >= 0) draft.cssRules[idx] = rule;
    else draft.cssRules.push(rule);
  });
}

export function toggleHtmlTransform(doc: HtmlDocument, kind: HtmlTransformKind): HtmlDocument {
  return commitHtmlChange(doc, (draft) => {
    const tf = draft.transforms.find((t) => t.kind === kind);
    if (tf) tf.enabled = !tf.enabled;
  });
}

/** Creates a semantic, accessible HTML5 element preset from a tool kind */
export function createSemanticElementPreset(kind: string): HtmlElementNode {
  const id = uid('el');
  switch (kind) {
    case 'header':
      return { id, tag: 'header', attrs: { class: 'site-header' }, children: [{ id: uid('el'), tag: 'p', attrs: { class: 'brand' }, text: 'LeanUI Platform', children: [] }] };
    case 'nav':
      return {
        id,
        tag: 'nav',
        attrs: { 'aria-label': 'Section Navigation' },
        children: [
          {
            id: uid('el'),
            tag: 'ul',
            attrs: { class: 'nav-list' },
            children: [
              { id: uid('el'), tag: 'li', attrs: {}, children: [{ id: uid('el'), tag: 'a', attrs: { href: '#overview' }, text: 'Overview', children: [] }] },
              { id: uid('el'), tag: 'li', attrs: {}, children: [{ id: uid('el'), tag: 'a', attrs: { href: '#features' }, text: 'Features', children: [] }] }
            ]
          }
        ]
      };
    case 'section':
      return {
        id,
        tag: 'section',
        attrs: { class: 'card-section' },
        children: [
          { id: uid('el'), tag: 'h2', attrs: {}, text: 'New Verified Section', children: [] },
          { id: uid('el'), tag: 'p', attrs: {}, text: 'Semantic HTML5 content verified against WCAG 2.2 AA and Lean 4 invariants.', children: [] }
        ]
      };
    case 'h2':
      return { id, tag: 'h2', attrs: {}, text: 'Section Heading', children: [] };
    case 'p':
      return { id, tag: 'p', attrs: {}, text: 'Accessible paragraph copy with clear hierarchy and contrast.', children: [] };
    case 'button':
      return { id, tag: 'button', attrs: { type: 'button', class: 'btn-primary' }, text: 'Primary Action', children: [] };
    case 'a':
      return { id, tag: 'a', attrs: { href: '#main-content', class: 'link-cta' }, text: 'Explore Documentation', children: [] };
    case 'img':
      return {
        id,
        tag: 'img',
        attrs: {
          src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120" viewBox="0 0 320 120"><rect width="320" height="120" rx="8" fill="%23eef2f6"/><text x="160" y="65" text-anchor="middle" font-family="sans-serif" font-size="14" fill="%231f2937">Verified Responsive Visual</text></svg>',
          alt: 'Verified responsive illustration placeholder',
          width: '320',
          height: '120',
          loading: 'lazy'
        },
        children: []
      };
    case 'form': {
      const inputId = `field_${id.slice(-4)}`;
      return {
        id,
        tag: 'form',
        attrs: { class: 'contact-form' },
        children: [
          { id: uid('el'), tag: 'label', attrs: { for: inputId }, text: 'Work Email', children: [] },
          { id: uid('el'), tag: 'input', attrs: { id: inputId, type: 'email', name: 'email', autocomplete: 'email', required: '' }, children: [] },
          { id: uid('el'), tag: 'button', attrs: { type: 'submit', class: 'btn-primary' }, text: 'Subscribe', children: [] }
        ]
      };
    }
    case 'details':
      return {
        id,
        tag: 'details',
        attrs: { class: 'faq-item', open: '' },
        children: [
          { id: uid('el'), tag: 'summary', attrs: {}, text: 'How does Lean 4 verify this HTML5 page?', children: [] },
          { id: uid('el'), tag: 'p', attrs: {}, text: 'All 10 semantic, WCAG 2.2 AA, XSS security, and OWL 2 ontology theorems are machine-checked on every edit.', children: [] }
        ]
      };
    case 'table':
      return {
        id,
        tag: 'table',
        attrs: { class: 'data-table' },
        children: [
          { id: uid('el'), tag: 'caption', attrs: {}, text: 'Core Web Vitals Budget', children: [] },
          {
            id: uid('el'),
            tag: 'thead',
            attrs: {},
            children: [
              {
                id: uid('el'),
                tag: 'tr',
                attrs: {},
                children: [
                  { id: uid('el'), tag: 'th', attrs: { scope: 'col' }, text: 'Metric', children: [] },
                  { id: uid('el'), tag: 'th', attrs: { scope: 'col' }, text: 'Target', children: [] }
                ]
              }
            ]
          },
          {
            id: uid('el'),
            tag: 'tbody',
            attrs: {},
            children: [
              {
                id: uid('el'),
                tag: 'tr',
                attrs: {},
                children: [
                  { id: uid('el'), tag: 'td', attrs: {}, text: 'LCP', children: [] },
                  { id: uid('el'), tag: 'td', attrs: {}, text: '< 2.5s', children: [] }
                ]
              }
            ]
          }
        ]
      };
    case 'footer':
      return { id, tag: 'footer', attrs: { class: 'site-footer' }, children: [{ id: uid('el'), tag: 'p', attrs: {}, text: '© 2026 LeanUI Verified Web Platform', children: [] }] };
    default:
      return { id, tag: 'article', attrs: { class: 'card' }, children: [{ id: uid('el'), tag: 'p', attrs: {}, text: 'Semantic HTML5 article block.', children: [] }] };
  }
}

const DEFAULT_TRANSFORMS = () => [
  { id: 'tf_skip', kind: 'add_skip_link' as const, label: 'Inject WCAG Skip-to-Main Link', enabled: false },
  { id: 'tf_csp', kind: 'inject_csp_meta' as const, label: 'Inject Strict CSP Meta Policy', enabled: false },
  { id: 'tf_lazy', kind: 'enforce_lazy_images' as const, label: 'Enforce Lazy Image Loading', enabled: false },
  { id: 'tf_minify', kind: 'minify_output' as const, label: 'Minify HTML5 & CSS Output', enabled: false }
];

const BASE_MODERN_CSS = `
:root {
  --bg: #ffffff;
  --surface: #f8fafc;
  --border: #d8dee6;
  --text: #111827;
  --muted: #4b5563;
  --accent: #25589c;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
  color: var(--text);
  background: var(--bg);
  line-height: 1.55;
}
.site-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}
.brand { font-weight: 700; font-size: 16px; margin: 0; color: var(--text); white-space: nowrap; }
.nav-list { display: flex; flex-wrap: wrap; gap: 8px 16px; list-style: none; margin: 0; padding: 0; }
.nav-list a { color: var(--muted); text-decoration: none; font-size: 14px; font-weight: 500; }
.nav-list a:hover { color: var(--accent); }
main { max-width: 920px; margin: 0 auto; padding: 28px 24px 40px; }
.hero { padding: 28px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); margin-bottom: 24px; }
.hero h1 { margin: 0 0 10px; font-size: 28px; line-height: 1.2; letter-spacing: -0.02em; }
.hero p { margin: 0 0 16px; color: var(--muted); font-size: 15px; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; }
.btn-primary {
  display: inline-flex; align-items: center; padding: 9px 16px; border-radius: 7px;
  background: var(--accent); color: #ffffff; border: 1px solid var(--accent);
  font-weight: 600; font-size: 14px; text-decoration: none; cursor: pointer;
}
.btn-secondary {
  display: inline-flex; align-items: center; padding: 9px 16px; border-radius: 7px;
  background: #ffffff; color: var(--text); border: 1px solid var(--border);
  font-weight: 600; font-size: 14px; text-decoration: none; cursor: pointer;
}
.grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin: 20px 0; }
.card { padding: 16px; border-radius: 10px; border: 1px solid var(--border); background: #ffffff; }
.card h3 { margin: 0 0 6px; font-size: 15px; }
.card p { margin: 0; font-size: 13.5px; color: var(--muted); }
.data-table { width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13.5px; }
.data-table caption { text-align: left; font-weight: 600; margin-bottom: 8px; color: var(--text); }
.data-table th, .data-table td { border: 1px solid var(--border); padding: 8px 10px; text-align: left; }
.data-table th { background: var(--surface); font-weight: 600; }
.faq-item { border: 1px solid var(--border); border-radius: 8px; padding: 10px 14px; margin: 10px 0; background: var(--surface); }
.faq-item summary { font-weight: 600; cursor: pointer; }
.contact-form { display: grid; gap: 10px; max-width: 420px; padding: 18px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
.contact-form label { font-size: 13px; font-weight: 600; }
.contact-form input { padding: 8px 10px; border: 1px solid var(--border); border-radius: 6px; font-size: 14px; }
.site-footer { padding: 18px 28px; border-top: 1px solid var(--border); color: var(--muted); font-size: 13px; text-align: center; background: var(--surface); }
`;

/** Builds one of 4 WCAG 2.2 AA & Lean 4 verified HTML5 templates */
export function createHtmlDocumentFromTemplate(template: HtmlTemplateId = 'saas_landing_page'): HtmlDocument {
  const cssRules = parseCssTextToRules(BASE_MODERN_CSS);

  if (template === 'semantic_docs_portal') {
    const root: HtmlElementNode = {
      id: 'el_body_root',
      tag: 'body',
      attrs: {},
      children: [
        {
          id: 'el_header',
          tag: 'header',
          attrs: { class: 'site-header' },
          children: [
            { id: 'el_brand', tag: 'p', attrs: { class: 'brand' }, text: 'LeanUI Documentation', children: [] },
            {
              id: 'el_nav',
              tag: 'nav',
              attrs: { 'aria-label': 'Primary' },
              children: [
                {
                  id: 'el_nav_ul',
                  tag: 'ul',
                  attrs: { class: 'nav-list' },
                  children: [
                    { id: 'el_li1', tag: 'li', attrs: {}, children: [{ id: 'el_a1', tag: 'a', attrs: { href: '#architecture' }, text: 'Architecture', children: [] }] },
                    { id: 'el_li2', tag: 'li', attrs: {}, children: [{ id: 'el_a2', tag: 'a', attrs: { href: '#guarantees' }, text: 'Proof Guarantees', children: [] }] }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'el_main',
          tag: 'main',
          attrs: { id: 'main-content' },
          children: [
            {
              id: 'el_article',
              tag: 'article',
              attrs: {},
              children: [
                { id: 'el_h1', tag: 'h1', attrs: {}, text: 'Formally Verified Web Architecture Guide', children: [] },
                { id: 'el_intro', tag: 'p', attrs: {}, text: 'Every semantic landmark, heading level, form label, and ARIA binding in this portal is proven sound by Lean 4.14.0.', children: [] },
                {
                  id: 'el_sec1',
                  tag: 'section',
                  attrs: { id: 'architecture' },
                  children: [
                    { id: 'el_h2_1', tag: 'h2', attrs: {}, text: '1. Semantic Landmarks & Accessibility', children: [] },
                    { id: 'el_p1', tag: 'p', attrs: {}, text: 'Native HTML5 elements provide built-in keyboard handling and assistive-tech roles without redundant ARIA.', children: [] }
                  ]
                },
                {
                  id: 'el_sec2',
                  tag: 'section',
                  attrs: { id: 'guarantees' },
                  children: [
                    { id: 'el_h2_2', tag: 'h2', attrs: {}, text: '2. Security & Core Web Vitals Guarantees', children: [] },
                    {
                      id: 'el_faq',
                      tag: 'details',
                      attrs: { class: 'faq-item', open: '' },
                      children: [
                        { id: 'el_sum', tag: 'summary', attrs: {}, text: 'How are XSS vectors prevented?', children: [] },
                        { id: 'el_sum_p', tag: 'p', attrs: {}, text: 'Inline event handlers, javascript: URIs, and unguarded scripts fail formal verification and are stripped by Auto-Repair.', children: [] }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'el_footer',
          tag: 'footer',
          attrs: { class: 'site-footer' },
          children: [{ id: 'el_ft_p', tag: 'p', attrs: {}, text: 'Published with LeanUI Dual-Mode HTML5 Studio · WCAG 2.2 AA', children: [] }]
        }
      ]
    };
    return {
      id: 'html_docs_portal',
      doctype: '<!DOCTYPE html>',
      head: {
        title: 'Verified Web Architecture | LeanUI Docs',
        lang: 'en',
        charset: 'utf-8',
        viewport: 'width=device-width, initial-scale=1.0',
        description: 'Semantic HTML5 documentation portal with formal Lean 4 and WCAG 2.2 AA guarantees.',
        author: 'LeanUI Documentation Team'
      },
      root,
      cssRules,
      transforms: DEFAULT_TRANSFORMS(),
      selectedNodeId: 'el_h1',
      viewport: 'desktop',
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'interactive_dashboard_app') {
    const root: HtmlElementNode = {
      id: 'el_body_root',
      tag: 'body',
      attrs: {},
      children: [
        {
          id: 'el_header',
          tag: 'header',
          attrs: { class: 'site-header' },
          children: [
            { id: 'el_brand', tag: 'p', attrs: { class: 'brand' }, text: 'Telemetry Console', children: [] },
            {
              id: 'el_nav',
              tag: 'nav',
              attrs: { 'aria-label': 'Dashboard' },
              children: [
                {
                  id: 'el_nav_ul',
                  tag: 'ul',
                  attrs: { class: 'nav-list' },
                  children: [
                    { id: 'el_li1', tag: 'li', attrs: {}, children: [{ id: 'el_a1', tag: 'a', attrs: { href: '#metrics' }, text: 'Metrics', children: [] }] },
                    { id: 'el_li2', tag: 'li', attrs: {}, children: [{ id: 'el_a2', tag: 'a', attrs: { href: '#alerts' }, text: 'Alerts', children: [] }] }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'el_main',
          tag: 'main',
          attrs: { id: 'main-content' },
          children: [
            { id: 'el_h1', tag: 'h1', attrs: {}, text: 'Production Reliability Dashboard', children: [] },
            {
              id: 'el_metrics',
              tag: 'section',
              attrs: { id: 'metrics' },
              children: [
                { id: 'el_h2_m', tag: 'h2', attrs: {}, text: 'Regional SLO Summary', children: [] },
                {
                  id: 'el_tbl',
                  tag: 'table',
                  attrs: { class: 'data-table' },
                  children: [
                    { id: 'el_cap', tag: 'caption', attrs: {}, text: 'Live Cluster Availability & P99 Latency', children: [] },
                    {
                      id: 'el_thead',
                      tag: 'thead',
                      attrs: {},
                      children: [
                        {
                          id: 'el_trh',
                          tag: 'tr',
                          attrs: {},
                          children: [
                            { id: 'el_th1', tag: 'th', attrs: { scope: 'col' }, text: 'Region', children: [] },
                            { id: 'el_th2', tag: 'th', attrs: { scope: 'col' }, text: 'Uptime', children: [] },
                            { id: 'el_th3', tag: 'th', attrs: { scope: 'col' }, text: 'P99 Latency', children: [] }
                          ]
                        }
                      ]
                    },
                    {
                      id: 'el_tbody',
                      tag: 'tbody',
                      attrs: {},
                      children: [
                        {
                          id: 'el_tr1',
                          tag: 'tr',
                          attrs: {},
                          children: [
                            { id: 'el_td1', tag: 'td', attrs: {}, text: 'us-east-1', children: [] },
                            { id: 'el_td2', tag: 'td', attrs: {}, text: '99.994%', children: [] },
                            { id: 'el_td3', tag: 'td', attrs: {}, text: '18 ms', children: [] }
                          ]
                        },
                        {
                          id: 'el_tr2',
                          tag: 'tr',
                          attrs: {},
                          children: [
                            { id: 'el_td4', tag: 'td', attrs: {}, text: 'eu-central-1', children: [] },
                            { id: 'el_td5', tag: 'td', attrs: {}, text: '99.998%', children: [] },
                            { id: 'el_td6', tag: 'td', attrs: {}, text: '14 ms', children: [] }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              id: 'el_alerts',
              tag: 'section',
              attrs: { id: 'alerts' },
              children: [
                { id: 'el_h2_a', tag: 'h2', attrs: {}, text: 'Incident Notification Subscription', children: [] },
                {
                  id: 'el_form',
                  tag: 'form',
                  attrs: { class: 'contact-form' },
                  children: [
                    { id: 'el_lbl', tag: 'label', attrs: { for: 'alert-email' }, text: 'On-Call Email', children: [] },
                    { id: 'el_inp', tag: 'input', attrs: { id: 'alert-email', type: 'email', name: 'email', autocomplete: 'email', required: '' }, children: [] },
                    { id: 'el_btn', tag: 'button', attrs: { type: 'submit', class: 'btn-primary' }, text: 'Enable Alerts', children: [] }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 'el_footer',
          tag: 'footer',
          attrs: { class: 'site-footer' },
          children: [{ id: 'el_ft', tag: 'p', attrs: {}, text: 'Telemetry Console · Zero XSS · Lean 4 Certified', children: [] }]
        }
      ]
    };
    return {
      id: 'html_dashboard_app',
      doctype: '<!DOCTYPE html>',
      head: {
        title: 'Production Reliability Dashboard | LeanUI',
        lang: 'en',
        charset: 'utf-8',
        viewport: 'width=device-width, initial-scale=1.0',
        description: 'Accessible semantic HTML5 telemetry dashboard with data tables and native forms.',
        author: 'LeanUI SRE Team'
      },
      root,
      cssRules,
      transforms: DEFAULT_TRANSFORMS(),
      selectedNodeId: 'el_h1',
      viewport: 'desktop',
      historyPast: [],
      historyFuture: []
    };
  }

  if (template === 'blank_html5') {
    const root: HtmlElementNode = {
      id: 'el_body_root',
      tag: 'body',
      attrs: {},
      children: [
        {
          id: 'el_header',
          tag: 'header',
          attrs: { class: 'site-header' },
          children: [{ id: 'el_brand', tag: 'p', attrs: { class: 'brand' }, text: 'New HTML5 Page', children: [] }]
        },
        {
          id: 'el_main',
          tag: 'main',
          attrs: { id: 'main-content' },
          children: [
            { id: 'el_h1', tag: 'h1', attrs: {}, text: 'Untitled Semantic Page', children: [] },
            { id: 'el_p', tag: 'p', attrs: {}, text: 'Use the left semantic element rail to insert sections, tables, forms, and disclosures.', children: [] }
          ]
        },
        {
          id: 'el_footer',
          tag: 'footer',
          attrs: { class: 'site-footer' },
          children: [{ id: 'el_ft', tag: 'p', attrs: {}, text: 'Built with LeanUI HTML5 Studio', children: [] }]
        }
      ]
    };
    return {
      id: 'html_blank',
      doctype: '<!DOCTYPE html>',
      head: {
        title: 'Untitled Semantic Page',
        lang: 'en',
        charset: 'utf-8',
        viewport: 'width=device-width, initial-scale=1.0',
        description: 'Minimal verified HTML5 starter document.',
        author: 'LeanUI Author'
      },
      root,
      cssRules,
      transforms: DEFAULT_TRANSFORMS(),
      selectedNodeId: 'el_h1',
      viewport: 'desktop',
      historyPast: [],
      historyFuture: []
    };
  }

  // Default: saas_landing_page
  const root: HtmlElementNode = {
    id: 'el_body_root',
    tag: 'body',
    attrs: {},
    children: [
      {
        id: 'el_header',
        tag: 'header',
        attrs: { class: 'site-header' },
        children: [
          { id: 'el_brand', tag: 'p', attrs: { class: 'brand' }, text: 'LeanUI Cloud', children: [] },
          {
            id: 'el_nav',
            tag: 'nav',
            attrs: { 'aria-label': 'Primary' },
            children: [
              {
                id: 'el_nav_ul',
                tag: 'ul',
                attrs: { class: 'nav-list' },
                children: [
                  { id: 'el_li1', tag: 'li', attrs: {}, children: [{ id: 'el_a1', tag: 'a', attrs: { href: '#features' }, text: 'Capabilities', children: [] }] },
                  { id: 'el_li2', tag: 'li', attrs: {}, children: [{ id: 'el_a2', tag: 'a', attrs: { href: '#benchmarks' }, text: 'Benchmarks', children: [] }] },
                  { id: 'el_li3', tag: 'li', attrs: {}, children: [{ id: 'el_a3', tag: 'a', attrs: { href: '#early-access' }, text: 'Early Access', children: [] }] }
                ]
              }
            ]
          }
        ]
      },
      {
        id: 'el_main',
        tag: 'main',
        attrs: { id: 'main-content' },
        children: [
          {
            id: 'el_hero',
            tag: 'section',
            attrs: { class: 'hero' },
            children: [
              { id: 'el_h1', tag: 'h1', attrs: {}, text: 'Formally Verified HTML5 Interfaces at Native Speed', children: [] },
              {
                id: 'el_hero_p',
                tag: 'p',
                attrs: {},
                text: 'Design semantic web pages visually or in clean HTML5 & CSS3 while Lean 4 proves WCAG 2.2 AA accessibility, zero-XSS safety, and OWL 2 structural soundness in real time.',
                children: []
              },
              {
                id: 'el_actions',
                tag: 'div',
                attrs: { class: 'actions' },
                children: [
                  { id: 'el_cta1', tag: 'a', attrs: { href: '#early-access', class: 'btn-primary' }, text: 'Request Verified Workspace', children: [] },
                  { id: 'el_cta2', tag: 'button', attrs: { type: 'button', class: 'btn-secondary' }, text: 'Inspect Lean 4 Proofs', children: [] }
                ]
              }
            ]
          },
          {
            id: 'el_features',
            tag: 'section',
            attrs: { id: 'features' },
            children: [
              { id: 'el_h2_feat', tag: 'h2', attrs: {}, text: 'Engineering Guarantees', children: [] },
              {
                id: 'el_grid',
                tag: 'div',
                attrs: { class: 'grid-3' },
                children: [
                  {
                    id: 'el_c1',
                    tag: 'article',
                    attrs: { class: 'card' },
                    children: [
                      { id: 'el_c1_h3', tag: 'h3', attrs: {}, text: 'Semantic Landmarks', children: [] },
                      { id: 'el_c1_p', tag: 'p', attrs: {}, text: 'Enforces single main, monotonic heading outline, and native interactive controls.', children: [] }
                    ]
                  },
                  {
                    id: 'el_c2',
                    tag: 'article',
                    attrs: { class: 'card' },
                    children: [
                      { id: 'el_c2_h3', tag: 'h3', attrs: {}, text: 'Zero-XSS Static Proof', children: [] },
                      { id: 'el_c2_p', tag: 'p', attrs: {}, text: 'Blocks inline event handlers, javascript: URLs, and unguarded script tags automatically.', children: [] }
                    ]
                  },
                  {
                    id: 'el_c3',
                    tag: 'article',
                    attrs: { class: 'card' },
                    children: [
                      { id: 'el_c3_h3', tag: 'h3', attrs: {}, text: 'Graph ⇄ HTML5 Sync', children: [] },
                      { id: 'el_c3_p', tag: 'p', attrs: {}, text: 'Bidirectional DOM AST synchronization with OWL 2 RL knowledge graph export.', children: [] }
                    ]
                  }
                ]
              }
            ]
          },
          {
            id: 'el_benchmarks',
            tag: 'section',
            attrs: { id: 'benchmarks' },
            children: [
              { id: 'el_h2_b', tag: 'h2', attrs: {}, text: 'Core Web Vitals Verification Matrix', children: [] },
              {
                id: 'el_tbl',
                tag: 'table',
                attrs: { class: 'data-table' },
                children: [
                  { id: 'el_cap', tag: 'caption', attrs: {}, text: 'Production HTML5 Quality Budgets', children: [] },
                  {
                    id: 'el_thead',
                    tag: 'thead',
                    attrs: {},
                    children: [
                      {
                        id: 'el_trh',
                        tag: 'tr',
                        attrs: {},
                        children: [
                          { id: 'el_th1', tag: 'th', attrs: { scope: 'col' }, text: 'Audit Dimension', children: [] },
                          { id: 'el_th2', tag: 'th', attrs: { scope: 'col' }, text: 'Standard', children: [] },
                          { id: 'el_th3', tag: 'th', attrs: { scope: 'col' }, text: 'Proof Status', children: [] }
                        ]
                      }
                    ]
                  },
                  {
                    id: 'el_tbody',
                    tag: 'tbody',
                    attrs: {},
                    children: [
                      {
                        id: 'el_tr1',
                        tag: 'tr',
                        attrs: {},
                        children: [
                          { id: 'el_td1', tag: 'td', attrs: {}, text: 'Semantic Landmarks & Headings', children: [] },
                          { id: 'el_td2', tag: 'td', attrs: {}, text: 'WCAG 2.2 AA', children: [] },
                          { id: 'el_td3', tag: 'td', attrs: {}, text: 'QED (Lean 4)', children: [] }
                        ]
                      },
                      {
                        id: 'el_tr2',
                        tag: 'tr',
                        attrs: {},
                        children: [
                          { id: 'el_td4', tag: 'td', attrs: {}, text: 'XSS & Script Sanitization', children: [] },
                          { id: 'el_td5', tag: 'td', attrs: {}, text: 'CSP Level 3', children: [] },
                          { id: 'el_td6', tag: 'td', attrs: {}, text: 'QED (Lean 4)', children: [] }
                        ]
                      }
                    ]
                  }
                ]
              },
              {
                id: 'el_faq',
                tag: 'details',
                attrs: { class: 'faq-item' },
                children: [
                  { id: 'el_sum', tag: 'summary', attrs: {}, text: 'Can I import existing .html files for auditing?', children: [] },
                  { id: 'el_sum_p', tag: 'p', attrs: {}, text: 'Yes — import any HTML5 file and click Auto-Repair to restore missing landmarks, alt attributes, labels, and XSS safety.', children: [] }
                ]
              }
            ]
          },
          {
            id: 'el_early_access',
            tag: 'section',
            attrs: { id: 'early-access' },
            children: [
              { id: 'el_h2_ea', tag: 'h2', attrs: {}, text: 'Request Early Access', children: [] },
              {
                id: 'el_form',
                tag: 'form',
                attrs: { class: 'contact-form' },
                children: [
                  { id: 'el_lbl', tag: 'label', attrs: { for: 'ea-email' }, text: 'Engineering Email', children: [] },
                  { id: 'el_inp', tag: 'input', attrs: { id: 'ea-email', type: 'email', name: 'email', autocomplete: 'email', required: '' }, children: [] },
                  { id: 'el_sub', tag: 'button', attrs: { type: 'submit', class: 'btn-primary' }, text: 'Join Verified Beta', children: [] }
                ]
              }
            ]
          }
        ]
      },
      {
        id: 'el_footer',
        tag: 'footer',
        attrs: { class: 'site-footer' },
        children: [{ id: 'el_ft', tag: 'p', attrs: {}, text: '© 2026 LeanUI Cloud · Verified HTML5 Living Standard', children: [] }]
      }
    ]
  };

  return {
    id: 'html_saas_landing',
    doctype: '<!DOCTYPE html>',
    head: {
      title: 'LeanUI Cloud | Formally Verified HTML5 Platform',
      lang: 'en',
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1.0',
      description: 'Design semantic HTML5 pages visually or in raw code with live Lean 4 WCAG & XSS proofs.',
      author: 'LeanUI Platform Team'
    },
    root,
    cssRules,
    transforms: DEFAULT_TRANSFORMS(),
    selectedNodeId: 'el_h1',
    viewport: 'desktop',
    historyPast: [],
    historyFuture: []
  };
}
