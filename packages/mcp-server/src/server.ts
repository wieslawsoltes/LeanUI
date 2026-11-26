import { resolve } from 'node:path';
import {
  DATA_PROVIDER_META,
  ExprEngine,
  MODULE_TEMPLATES,
  PRESETS,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  addWorkflowLink,
  advanceStateMachine,
  analyzeSolutionArchitecture,
  applyActionToState,
  applyLayoutMode,
  cloneGraph,
  clonePreset,
  computeArchitectureLayout,
  computeCausalTrace,
  computeInitialStateMap,
  computeProjectClusterGraph,
  computeWcagContrastX10,
  createDefaultNode,
  createDefaultSolution,
  createFolderInProject,
  createModuleFromTemplate,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  diffSpecGraphs,
  evaluateFullEnv,
  fetchDataSourceRows,
  findPortDef,
  formatContrastRatio,
  generateLargeScaleSolution,
  getAllModules,
  getCollectionSchemas,
  getLeanDefFunctions,
  getNodeById,
  getNodePorts,
  getNodesByKind,
  getProjectFolders,
  isPortCompatible,
  parseAndNormalizeSolution,
  removeWorkflowLink,
  serializeSolution,
  simulateSolutionWorkflowStep,
  uid,
  validateForeignKeys,
  type ArchitectureLayoutMode,
  type ControlTemplateNode,
  type ControlTemplateRootContainer,
  type GraphNode,
  type LayoutMode,
  type LeanUISolution,
  type NodeKind,
  type PresetKey,
  type ProofRuleKind,
  type RouteTransitionKind,
  type RuntimeRecord,
  type RuntimeStateMap,
  type SpecGraph,
  type WorkflowLinkKind
} from '@leanui/core';
import { generateLeanSpec, generatePrototypeHtml, generateReactTsx, generateStandaloneHtml } from '@leanui/codegen';
import { getLeanStatus, verifyLeanCode } from '@leanui/lean-server';
import { verifyGraph, verifySolution } from '@leanui/verifier';
import {
  MCP_PROTOCOL_VERSION,
  rpcError,
  rpcSuccess,
  toolJsonResult,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type McpPromptDefinition,
  type McpResourceDefinition,
  type McpResourceTemplate,
  type McpToolCallResult,
  type McpToolDefinition
} from './protocol.js';

export interface LeanUIMcpServerOptions {
  leanProjectDir?: string;
  initialPreset?: PresetKey;
}

const ALL_NODE_KINDS: NodeKind[] = [
  // Lean 4 Formal Proof Workspace (4)
  'lean_type',
  'lean_def',
  'lean_theorem',
  'lean_tactic',
  // ViewModel & Verification (12)
  'state',
  'collection',
  'computed',
  'predicate',
  'action',
  'state_machine',
  'validator',
  'invariant',
  'proof_rule',
  'effect',
  'subprogram',
  'module_ref',
  // Data Connectors & Queries (2)
  'datasource',
  'data_query',
  // Design System & ControlTemplates (3)
  'style',
  'resource',
  'control_template',
  // Visual ControlTemplate Scope (5)
  'tpl_prop',
  'tpl_resource',
  'tpl_part',
  'tpl_trigger',
  'tpl_root',
  // Organization (4)
  'group',
  'reroute',
  'portal_out',
  'portal_in',
  // View Controls & Widgets (37)
  'container',
  'grid',
  'split_view',
  'scroll',
  'card',
  'modal',
  'drawer',
  'accordion',
  'conditional',
  'tabs',
  'text',
  'stat',
  'chart',
  'code_block',
  'image',
  'input',
  'slider',
  'date_picker',
  'color_picker',
  'rating',
  'chip_group',
  'textarea',
  'select',
  'toggle',
  'button',
  'progress',
  'stepper',
  'breadcrumb',
  'alert',
  'list',
  'table',
  'tree_view',
  'navbar',
  'badge',
  'avatar',
  'divider',
  'templated_control'
];

export const LEANUI_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'list_presets',
    description: 'List all 13 built-in formally verified LeanUI presets with node/edge counts and descriptions.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'load_preset',
    description: 'Load a built-in verified LeanUI preset into the active MCP workspace graph.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: [
            'counter',
            'cart',
            'form',
            'tasks',
            'inventory',
            'design_system',
            'hacker_news',
            'access_crm',
            'firebase_board',
            'lean_workbench',
            'templated_kit',
            'verified_templates',
            'custom_logic'
          ],
          description: 'Preset key to load into the active workspace'
        }
      },
      required: ['preset']
    }
  },
  {
    name: 'get_workspace_graph',
    description: 'Return the active LeanUI SpecGraph (title, nodes, edges) and a quick summary.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'set_workspace_graph',
    description: 'Replace the active MCP workspace graph with a full SpecGraph JSON payload (for live IDE sync).',
    inputSchema: {
      type: 'object',
      properties: {
        graph: { type: 'object', description: 'SpecGraph object with title, nodes, and edges' }
      },
      required: ['graph']
    }
  },
  {
    name: 'create_spec_graph',
    description: 'Create a fresh empty LeanUI SpecGraph with the given title.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'PascalCase module/app name' }
      },
      required: ['title']
    }
  },
  {
    name: 'add_node',
    description: 'Add any of the 42 LeanUI node kinds (ViewModel, Data Source/Query, Design/WCAG Style, i18n Resource, ProofRule, View, ScrollView, Organization) to the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ALL_NODE_KINDS, description: 'LeanUI node kind to create' },
        name: { type: 'string', description: 'Optional custom node name' },
        x: { type: 'number', description: 'Optional canvas X position' },
        y: { type: 'number', description: 'Optional canvas Y position' },
        props: { type: 'object', description: 'Optional node-specific property overrides (expr, label, bgHex, fgHex, locales, etc.)' }
      },
      required: ['kind']
    }
  },
  {
    name: 'update_node',
    description: 'Patch properties of an existing node in the active graph by nodeId.',
    inputSchema: {
      type: 'object',
      properties: {
        nodeId: { type: 'string', description: 'ID of the node to update' },
        props: { type: 'object', description: 'Key-value properties to merge onto the node' }
      },
      required: ['nodeId', 'props']
    }
  },
  {
    name: 'delete_node',
    description: 'Delete a node and all connected wires from the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        nodeId: { type: 'string', description: 'ID of the node to delete' }
      },
      required: ['nodeId']
    }
  },
  {
    name: 'connect_ports',
    description: 'Create a typed wire between two node ports after validating LeanUI port type compatibility.',
    inputSchema: {
      type: 'object',
      properties: {
        fromNode: { type: 'string', description: 'Source node ID' },
        fromPort: { type: 'string', description: 'Source output port ID (e.g. val, out, effect, style, res, children, onClick)' },
        toNode: { type: 'string', description: 'Target node ID' },
        toPort: { type: 'string', description: 'Target input port ID (e.g. parent, value, text, disabled, style, res, trigger)' }
      },
      required: ['fromNode', 'fromPort', 'toNode', 'toPort']
    }
  },
  {
    name: 'disconnect_edge',
    description: 'Remove an edge by edgeId from the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        edgeId: { type: 'string', description: 'Edge ID to remove' }
      },
      required: ['edgeId']
    }
  },
  {
    name: 'apply_layout',
    description: 'Run one of the 5 automatic graph layout algorithms (layered, hierarchical, tree, grid, grouped) on the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['layered', 'hierarchical', 'tree', 'grid', 'grouped'],
          description: 'Automatic layout algorithm mode'
        }
      },
      required: ['mode']
    }
  },
  {
    name: 'trace_wiring',
    description: 'Compute full upstream and downstream causal wiring cone from one or more node IDs.',
    inputSchema: {
      type: 'object',
      properties: {
        nodeIds: { type: 'array', items: { type: 'string' }, description: 'Seed node IDs to trace from' }
      },
      required: ['nodeIds']
    }
  },
  {
    name: 'verify_graph',
    description: 'Run full LeanUI verification (types, invariants, WCAG AA styles, i18n resources, View A11y, and user-defined proof rules).',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string', description: 'Optional preset key to verify instead of the active workspace graph' }
      }
    }
  },
  {
    name: 'prove_lean',
    description: 'Invoke the real Lean 4 theorem prover (`lake env lean`) to formally verify all built-in and user-defined theorems with 0 errors/warnings.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string', description: 'Optional preset key to prove instead of active workspace graph' },
        standalone: { type: 'boolean', description: 'When true, proves the self-contained browser WASM Lean 4 source (`importLeanUI: false`)' }
      }
    }
  },
  {
    name: 'generate_code',
    description: 'Generate verified target code (`lean`, `lean_standalone`, `html`, or `tsx`) from the active graph or a preset.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['lean', 'lean_standalone', 'html', 'tsx'], description: 'Code generation target' },
        preset: { type: 'string', description: 'Optional preset key to generate from instead of active workspace' }
      },
      required: ['target']
    }
  },
  {
    name: 'add_proof_rule',
    description: 'Add a user-defined mathematical verification rule (HoareTriple, ViewConstraint, or ReachableGoal) to the active graph and optionally prove it in Lean 4.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Theorem identifier (e.g. boostNeverExceedsCap)' },
        ruleKind: { type: 'string', enum: ['transition', 'view_constraint', 'invariant', 'reachability'] },
        preconditionExpr: { type: 'string', description: 'Assumed precondition expression (default: "true")' },
        expr: { type: 'string', description: 'Conclusion / goal expression' },
        targetActionName: { type: 'string', description: 'Target action name (required for ruleKind="transition")' },
        witnessActions: { type: 'array', items: { type: 'string' }, description: 'Action trace for ruleKind="reachability"' },
        description: { type: 'string', description: 'Human-readable description' },
        runLeanProof: { type: 'boolean', description: 'If true, immediately verify the added theorem using real Lean 4' }
      },
      required: ['name', 'ruleKind', 'expr']
    }
  },
  {
    name: 'check_wcag_contrast',
    description: 'Compute exact WCAG 2.1 contrast ratio between foreground and background hex colors (AA >= 4.5:1, AAA >= 7.0:1).',
    inputSchema: {
      type: 'object',
      properties: {
        fgHex: { type: 'string', description: 'Foreground hex color (e.g. #f8fafc)' },
        bgHex: { type: 'string', description: 'Background hex color (e.g. #0f172a)' },
        minContrastX10: { type: 'number', description: 'Minimum ratio * 10 (default 45 for 4.5:1 AA)' }
      },
      required: ['fgHex', 'bgHex']
    }
  },
  {
    name: 'verify_solution',
    description: 'Verify either the default multi-project LeanUI Solution or a generated large-scale N-module Solution benchmark.',
    inputSchema: {
      type: 'object',
      properties: {
        scaleModules: { type: 'number', description: 'Optional module count (e.g. 200 or 1200) to generate & incrementally verify' }
      }
    }
  },
  {
    name: 'list_data_providers',
    description: 'List all 9 LeanUI Data Source providers (REST, GraphQL, WebSocket, Hacker News API, Firebase RTDB, Cloud Firestore, MS Access Table, SQL Database, Local CSV/JSON File) and their capabilities.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'query_data_source',
    description: 'Inspect/execute a DataSource or DataQuery node in the active graph (or a preset), including MS Access INNER/LEFT JOINs, WHERE filters, aggregates, FK checks, and optional live HTTP fetch.',
    inputSchema: {
      type: 'object',
      properties: {
        nodeName: { type: 'string', description: 'Name or ID of a datasource or data_query node (optional — defaults to all data nodes)' },
        preset: { type: 'string', description: 'Optional preset key to query instead of the active workspace graph' },
        fetchLive: { type: 'boolean', description: 'When true, executes a live network fetch for online data sources (default: false)' }
      }
    }
  },
  {
    name: 'inspect_control_template',
    description: 'Inspect all ControlTemplate nodes (or a specific template by name/id) including rootContainer, props, parts, triggers, nested templateSpecGraph view nodes, custom events, and static template diagnostics.',
    inputSchema: {
      type: 'object',
      properties: {
        templateName: { type: 'string', description: 'Optional name or node ID of a control_template (omit to inspect all templates in target graph)' },
        preset: { type: 'string', description: 'Optional preset key (e.g. "verified_templates" or "templated_kit")' }
      }
    }
  },
  {
    name: 'set_template_root_container',
    description: 'Configure a ControlTemplate node root container (border|stack|row|grid|scroll|card|panel|button), grid columns, max height, gap, alignment, or custom named events, and return instant verification diagnostics.',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: { type: 'string', description: 'Node ID or name of the control_template in the active workspace graph' },
        rootContainer: {
          type: 'string',
          enum: ['border', 'stack', 'row', 'grid', 'scroll', 'card', 'panel', 'button'],
          description: 'Root layout/semantic container kind'
        },
        rootColumns: { type: 'number', description: 'Grid columns when rootContainer is "grid" (1-6)' },
        rootMaxHeightPx: { type: 'number', description: 'Max height in px when rootContainer is "scroll"' },
        rootGapPx: { type: 'number', description: 'Gap between child parts/controls in px' },
        rootAlign: { type: 'string', enum: ['start', 'center', 'end', 'stretch'] },
        events: { type: 'array', items: { type: 'string' }, description: 'Optional list of custom named template events (e.g. ["onReset", "onSelect"])' }
      },
      required: ['templateId', 'rootContainer']
    }
  },
  {
    name: 'run_runtime_trace',
    description: 'Simulate an ordered sequence of Action names (and optional initial state overrides) on the active graph or a preset, evaluating derived computed/predicate/validator values and checking all invariants at every step.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string', description: 'Optional preset key (omit to run on the active workspace graph)' },
        actions: { type: 'array', items: { type: 'string' }, description: 'Ordered list of Action names to dispatch' },
        initialOverrides: { type: 'object', description: 'Optional map of state field overrides before step 0' }
      }
    }
  },
  {
    name: 'step_state_machine',
    description: 'Advance a named state_machine (FSM) node across one or more events on the active graph or a preset, validating guards and reporting each state transition and terminal status.',
    inputSchema: {
      type: 'object',
      properties: {
        fsmName: { type: 'string', description: 'Name or node ID of the state_machine node (defaults to first FSM in graph)' },
        events: { type: 'array', items: { type: 'string' }, description: 'Ordered list of FSM event names to fire (e.g. ["Submit", "Approve", "Ship"])' },
        preset: { type: 'string', description: 'Optional preset key (e.g. "custom_logic")' },
        stateOverrides: { type: 'object', description: 'Optional state map overrides for guard evaluation' }
      },
      required: ['events']
    }
  },
  {
    name: 'diff_workspace_graph',
    description: 'Compute a structural and proof-level diff between a base graph (preset key or inline SpecGraph JSON) and the active workspace graph, highlighting added/modified/removed nodes, wires, and invariant/theorem regressions.',
    inputSchema: {
      type: 'object',
      properties: {
        basePreset: { type: 'string', description: 'Preset key to compare the active workspace against (e.g. "counter", "verified_templates")' },
        baseGraph: { type: 'object', description: 'Optional raw base SpecGraph JSON object (used when basePreset is omitted)' }
      }
    }
  },
  {
    name: 'manage_solution_workflow',
    description: 'Inspect, add, or remove cross-module WorkflowLinks (navigate|event|state_sync|dependency) on the active multi-project Solution, or export a self-contained connected multi-screen Prototype HTML.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'remove', 'export_prototype'], description: 'Operation to perform on the active Solution' },
        fromModuleId: { type: 'string', description: 'Source module ID (required for action="add")' },
        fromPort: { type: 'string', description: 'Source port/action name (default: "output")' },
        toModuleId: { type: 'string', description: 'Target module ID (required for action="add")' },
        toPort: { type: 'string', description: 'Target port/action name (default: "input")' },
        kind: { type: 'string', enum: ['navigate', 'event', 'state_sync', 'dependency'], description: 'Workflow link kind (default: "navigate")' },
        label: { type: 'string', description: 'Human-readable workflow link label' },
        guardExpr: { type: 'string', description: 'Optional boolean guard expression evaluated on source state' },
        transition: { type: 'string', enum: ['none', 'fade', 'slide', 'modal'], description: 'Optional navigation transition style' },
        linkId: { type: 'string', description: 'WorkflowLink ID to remove (required for action="remove")' },
        startModuleId: { type: 'string', description: 'Optional starting module ID for action="export_prototype"' }
      },
      required: ['action']
    }
  },
  {
    name: 'analyze_solution_architecture',
    description: 'Analyze macro View & ViewModel architecture of the active Solution (navigation reachability from entry screen, orphan/dead-end screens, shared ViewModel hubs, broken workflow port contracts), compute App Flow layouts (layered|swimlanes|clusters) or Project Cluster super-nodes, or simulate a live cross-module workflow action step.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['analyze', 'layout', 'clusters', 'simulate'], description: 'Architecture operation (default: "analyze")' },
        layoutMode: { type: 'string', enum: ['layered', 'swimlanes', 'clusters'], description: 'Layout algorithm for action="layout"' },
        projectId: { type: 'string', description: 'Optional project ID filter for action="layout"' },
        sourceModuleId: { type: 'string', description: 'Source module ID for action="simulate"' },
        actionName: { type: 'string', description: 'Action or FSM name to dispatch for action="simulate"' }
      }
    }
  },
  {
    name: 'scaffold_solution',
    description: 'List all Solution/Project/Item templates, create a new structured Solution from a template, add a Project from a template, add any of the 14 verified Item/Module types (Views, ViewModels, Components, ControlTemplates, Proofs, Design, Data, Workflows), create nested folders, or serialize/load a full .leanui-sln.json.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['list_templates', 'create_solution', 'add_project', 'add_item', 'create_folder', 'export_json', 'load_json'],
          description: 'Solution scaffolding operation'
        },
        templateId: { type: 'string', description: 'Template ID (for create_solution, add_project, or add_item)' },
        name: { type: 'string', description: 'Name for the new Solution, Project, or Item' },
        description: { type: 'string', description: 'Optional description for a new Solution' },
        projectId: { type: 'string', description: 'Target project ID (defaults to first project in active Solution)' },
        folder: { type: 'string', description: 'Target folder or nested folder path (e.g. "Views/Admin")' },
        solutionJson: { type: 'string', description: 'Raw .leanui-sln.json string (for action="load_json")' }
      },
      required: ['action']
    }
  }
];

export const LEANUI_MCP_RESOURCES: McpResourceDefinition[] = [
  {
    uri: 'leanui://presets',
    name: 'LeanUI Verified Presets Catalog',
    description: 'Catalog of all 13 built-in formally verified LeanUI specifications.',
    mimeType: 'application/json'
  },
  {
    uri: 'leanui://node-kinds',
    name: 'LeanUI 67 Node Kinds & Typed Port Schemas',
    description: 'Complete list of all Lean 4 Proof, ViewModel, Data Source/Query, Design, ControlTemplate Scope, View, and Organization node kinds with port signatures.',
    mimeType: 'application/json'
  },
  {
    uri: 'leanui://workspace/active',
    name: 'Active LeanUI Workspace Graph',
    description: 'Live SpecGraph JSON currently active in the MCP session.',
    mimeType: 'application/json'
  },
  {
    uri: 'leanui://workspace/lean',
    name: 'Active Workspace Lean 4 Formal Spec',
    description: 'Generated Lean 4 specification with proofs for the active MCP workspace graph.',
    mimeType: 'text/plain'
  }
];

export const LEANUI_MCP_RESOURCE_TEMPLATES: McpResourceTemplate[] = [
  {
    uriTemplate: 'leanui://preset/{key}',
    name: 'Preset SpecGraph JSON',
    description: 'Full SpecGraph JSON for any of the 13 built-in presets (counter, cart, form, tasks, inventory, design_system, hacker_news, access_crm, firebase_board, lean_workbench, templated_kit, verified_templates, custom_logic).',
    mimeType: 'application/json'
  },
  {
    uriTemplate: 'leanui://preset/{key}/lean',
    name: 'Preset Lean 4 Formal Spec',
    description: 'Generated Lean 4 formal specification with theorems for a preset.',
    mimeType: 'text/plain'
  },
  {
    uriTemplate: 'leanui://preset/{key}/html',
    name: 'Preset Standalone HTML',
    description: 'Generated self-contained reactive HTML application for a preset.',
    mimeType: 'text/html'
  },
  {
    uriTemplate: 'leanui://preset/{key}/tsx',
    name: 'Preset React TSX Component',
    description: 'Generated typed React TSX component for a preset.',
    mimeType: 'text/plain'
  }
];

export const LEANUI_MCP_PROMPTS: McpPromptDefinition[] = [
  {
    name: 'design_verified_ui',
    description: 'Guided workflow to design a formally verified UI with Lean 4 invariants, WCAG AA styles, i18n resources, and Hoare proof rules.',
    arguments: [
      { name: 'appName', description: 'PascalCase name of the UI application', required: true },
      { name: 'requirements', description: 'Functional & safety requirements', required: true }
    ]
  },
  {
    name: 'prove_view_constraints',
    description: 'Audit an existing LeanUI spec, add missing View/Hoare proof rules, and verify all theorems in Lean 4.',
    arguments: [
      { name: 'preset', description: 'Preset key or "active" for the current workspace', required: false }
    ]
  },
  {
    name: 'refactor_large_graph',
    description: 'Organize a complex LeanUI graph using architectural Groups, Sub-Programs, Portals, and optimal auto-layout.',
    arguments: [
      { name: 'layoutMode', description: 'Preferred layout mode (layered, hierarchical, tree, grid, grouped)', required: false }
    ]
  }
];

export class LeanUIMcpServer {
  private leanProjectDir: string;
  private graph: SpecGraph;
  private solution: LeanUISolution;

  constructor(options: LeanUIMcpServerOptions = {}) {
    this.leanProjectDir = options.leanProjectDir ?? resolve(import.meta.dirname, '../../../lean');
    this.graph = clonePreset(options.initialPreset ?? 'design_system');
    this.solution = createDefaultSolution();
  }

  public getSolution(): LeanUISolution {
    return this.solution;
  }

  public getGraph(): SpecGraph {
    return this.graph;
  }

  public setGraph(next: SpecGraph): void {
    this.graph = cloneGraph(next);
  }

  public async handleRequest(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
    const id = req.id ?? null;

    // Notifications (no id) do not receive a JSON-RPC response
    if (req.method === 'notifications/initialized' || req.method.startsWith('notifications/')) {
      return null;
    }

    try {
      switch (req.method) {
        case 'initialize':
          return rpcSuccess(id, {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
              prompts: { listChanged: false }
            },
            serverInfo: {
              name: '@leanui/mcp-server',
              version: '0.1.0'
            },
            instructions:
              'LeanUI MCP server for creating, wiring, laying out, verifying (WCAG AA styles, i18n resources, View A11y), proving in Lean 4, and generating HTML/React/Lean 4 UI code.'
          });

        case 'ping':
          return rpcSuccess(id, {});

        case 'tools/list':
          return rpcSuccess(id, { tools: LEANUI_MCP_TOOLS });

        case 'tools/call': {
          const name = String(req.params?.name ?? '');
          const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
          const result = await this.callTool(name, args);
          return rpcSuccess(id, result);
        }

        case 'resources/list':
          return rpcSuccess(id, { resources: LEANUI_MCP_RESOURCES });

        case 'resources/templates/list':
          return rpcSuccess(id, { resourceTemplates: LEANUI_MCP_RESOURCE_TEMPLATES });

        case 'resources/read': {
          const uri = String(req.params?.uri ?? '');
          const contents = this.readResource(uri);
          return rpcSuccess(id, { contents });
        }

        case 'prompts/list':
          return rpcSuccess(id, { prompts: LEANUI_MCP_PROMPTS });

        case 'prompts/get': {
          const name = String(req.params?.name ?? '');
          const args = (req.params?.arguments ?? {}) as Record<string, string>;
          return rpcSuccess(id, this.getPrompt(name, args));
        }

        default:
          return rpcError(id, -32601, `Method not found: ${req.method}`);
      }
    } catch (err) {
      return rpcError(id, -32603, err instanceof Error ? err.message : String(err));
    }
  }

  private resolveTargetGraph(presetKey?: unknown): SpecGraph {
    if (typeof presetKey === 'string' && presetKey in PRESETS) {
      return clonePreset(presetKey as PresetKey);
    }
    return this.graph;
  }

  private async callTool(name: string, args: Record<string, unknown>): Promise<McpToolCallResult> {
    switch (name) {
      case 'list_presets':
        return toolJsonResult({
          presets: PRESET_LIST.map((p) => ({
            key: p.key,
            title: p.title,
            label: p.label,
            nodeCount: p.nodes.length,
            edgeCount: p.edges.length
          }))
        });

      case 'load_preset': {
        const key = String(args.preset ?? '') as PresetKey;
        if (!(key in PRESETS)) {
          return toolJsonResult({ error: `Unknown preset '${key}'` }, true);
        }
        this.graph = clonePreset(key);
        return toolJsonResult({
          loaded: key,
          title: this.graph.title,
          nodeCount: this.graph.nodes.length,
          edgeCount: this.graph.edges.length
        });
      }

      case 'get_workspace_graph':
        return toolJsonResult({
          title: this.graph.title,
          nodeCount: this.graph.nodes.length,
          edgeCount: this.graph.edges.length,
          graph: this.graph
        });

      case 'set_workspace_graph': {
        const incoming = args.graph as SpecGraph | undefined;
        if (!incoming || !Array.isArray(incoming.nodes) || !Array.isArray(incoming.edges)) {
          return toolJsonResult({ error: 'Invalid graph: expected { title, nodes: [], edges: [] }' }, true);
        }
        this.graph = cloneGraph(incoming);
        return toolJsonResult({
          synced: true,
          title: this.graph.title,
          nodeCount: this.graph.nodes.length,
          edgeCount: this.graph.edges.length
        });
      }

      case 'create_spec_graph': {
        const title = String(args.title || 'NewLeanUIApp').trim() || 'NewLeanUIApp';
        this.graph = { title, nodes: [], edges: [] };
        return toolJsonResult({ created: true, title: this.graph.title });
      }

      case 'add_node': {
        const kind = String(args.kind ?? '') as NodeKind;
        if (!ALL_NODE_KINDS.includes(kind)) {
          return toolJsonResult({ error: `Unknown node kind '${kind}'` }, true);
        }
        const count = this.graph.nodes.filter((n) => n.kind === kind).length + 1;
        const x = typeof args.x === 'number' ? args.x : 60 + ((this.graph.nodes.length * 48) % 600);
        const y = typeof args.y === 'number' ? args.y : 60 + ((this.graph.nodes.length * 40) % 420);
        const created = createDefaultNode(kind, count, x, y);
        if (typeof args.name === 'string' && args.name.trim()) {
          created.name = args.name.trim();
        }
        if (args.props && typeof args.props === 'object') {
          Object.assign(created, args.props as Record<string, unknown>);
          // Preserve immutable identity fields
          created.kind = kind as never;
        }
        this.graph.nodes.push(created);
        return toolJsonResult({
          added: true,
          node: created,
          ports: getNodePorts(created)
        });
      }

      case 'update_node': {
        const nodeId = String(args.nodeId ?? '');
        const node = getNodeById(this.graph.nodes, nodeId);
        if (!node) {
          return toolJsonResult({ error: `Node '${nodeId}' not found` }, true);
        }
        const props = (args.props ?? {}) as Record<string, unknown>;
        const { id: _ignoreId, kind: _ignoreKind, category: _ignoreCat, ...safeProps } = props;
        void _ignoreId;
        void _ignoreKind;
        void _ignoreCat;
        Object.assign(node, safeProps);
        return toolJsonResult({ updated: true, node });
      }

      case 'delete_node': {
        const nodeId = String(args.nodeId ?? '');
        const before = this.graph.nodes.length;
        this.graph.nodes = this.graph.nodes.filter((n) => n.id !== nodeId);
        this.graph.edges = this.graph.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId);
        if (this.graph.nodes.length === before) {
          return toolJsonResult({ error: `Node '${nodeId}' not found` }, true);
        }
        return toolJsonResult({ deleted: nodeId, remainingNodes: this.graph.nodes.length });
      }

      case 'connect_ports': {
        const fromNode = String(args.fromNode ?? '');
        const fromPort = String(args.fromPort ?? '');
        const toNode = String(args.toNode ?? '');
        const toPort = String(args.toPort ?? '');
        const fn = getNodeById(this.graph.nodes, fromNode);
        const tn = getNodeById(this.graph.nodes, toNode);
        if (!fn || !tn) {
          return toolJsonResult({ error: `Missing endpoint node(s): from='${fromNode}', to='${toNode}'` }, true);
        }
        const outDef = findPortDef(fn, fromPort, 'out');
        const inDef = findPortDef(tn, toPort, 'in');
        if (!outDef || !inDef) {
          return toolJsonResult({ error: `Invalid port(s): ${fn.name}.${fromPort} -> ${tn.name}.${toPort}` }, true);
        }
        if (!isPortCompatible(outDef, inDef)) {
          return toolJsonResult(
            { error: `Port type mismatch: '${outDef.portType}' is not accepted by '${toPort}' (${(inDef.accepts ?? []).join('|')})` },
            true
          );
        }
        const edge = { id: uid('edge'), fromNode, fromPort, toNode, toPort };
        this.graph.edges.push(edge);
        return toolJsonResult({ connected: true, edge });
      }

      case 'disconnect_edge': {
        const edgeId = String(args.edgeId ?? '');
        const before = this.graph.edges.length;
        this.graph.edges = this.graph.edges.filter((e) => e.id !== edgeId);
        if (this.graph.edges.length === before) {
          return toolJsonResult({ error: `Edge '${edgeId}' not found` }, true);
        }
        return toolJsonResult({ disconnected: edgeId });
      }

      case 'apply_layout': {
        const mode = String(args.mode ?? 'layered') as LayoutMode;
        applyLayoutMode(this.graph.nodes, this.graph.edges, mode);
        return toolJsonResult({
          layoutMode: mode,
          nodeCount: this.graph.nodes.length,
          positions: this.graph.nodes.map((n) => ({ id: n.id, name: n.name, kind: n.kind, x: n.x, y: n.y }))
        });
      }

      case 'trace_wiring': {
        const ids = Array.isArray(args.nodeIds) ? args.nodeIds.map(String) : [];
        const trace = computeCausalTrace(this.graph, ids);
        return toolJsonResult({
          selectedNodeIds: ids,
          upstreamNodeIds: [...trace.upstreamNodeIds],
          downstreamNodeIds: [...trace.downstreamNodeIds],
          upstreamEdgeIds: [...trace.upstreamEdgeIds],
          downstreamEdgeIds: [...trace.downstreamEdgeIds]
        });
      }

      case 'verify_graph': {
        const target = this.resolveTargetGraph(args.preset);
        const res = verifyGraph(target);
        return toolJsonResult({
          title: target.title,
          ok: res.errorCount === 0,
          errorCount: res.errorCount,
          warningCount: res.warningCount,
          diagnostics: res.diagnostics,
          invalidNodeIds: [...res.invalidNodeIds],
          invalidEdgeIds: [...res.invalidEdgeIds]
        });
      }

      case 'prove_lean': {
        const target = this.resolveTargetGraph(args.preset);
        const standalone = Boolean(args.standalone);
        const status = getLeanStatus(this.leanProjectDir);
        if (!status.available) {
          return toolJsonResult(
            {
              ok: false,
              available: false,
              error: 'Lean 4 toolchain not available on host; use browser WASM or install Lean 4 via elan.'
            },
            true
          );
        }
        const leanCode = generateLeanSpec(target, { importLeanUI: !standalone });
        const result = await verifyLeanCode(leanCode, { leanProjectDir: this.leanProjectDir });
        const theorems = [...leanCode.matchAll(/theorem\s+([A-Za-z0-9_']+)/g)].map((m) => m[1]);
        return toolJsonResult({
          title: target.title,
          mode: standalone ? 'standalone-wasm' : 'lake-lean4',
          ok: result.ok,
          leanVersion: result.leanVersion,
          durationMs: result.durationMs,
          theoremsProved: result.ok ? theorems : [],
          diagnostics: result.diagnostics
        });
      }

      case 'generate_code': {
        const targetGraph = this.resolveTargetGraph(args.preset);
        const target = String(args.target ?? 'lean');
        if (target === 'lean') {
          return toolJsonResult({ target, title: targetGraph.title, code: generateLeanSpec(targetGraph, { importLeanUI: true }) });
        }
        if (target === 'lean_standalone') {
          return toolJsonResult({ target, title: targetGraph.title, code: generateLeanSpec(targetGraph, { importLeanUI: false }) });
        }
        if (target === 'html') {
          return toolJsonResult({ target, title: targetGraph.title, code: generateStandaloneHtml(targetGraph) });
        }
        if (target === 'tsx') {
          return toolJsonResult({ target, title: targetGraph.title, code: generateReactTsx(targetGraph) });
        }
        return toolJsonResult({ error: `Unsupported target '${target}'` }, true);
      }

      case 'add_proof_rule': {
        const count = this.graph.nodes.filter((n) => n.kind === 'proof_rule').length + 1;
        const ruleNode = createDefaultNode('proof_rule', count, 580, 120 + count * 110);
        if (ruleNode.kind === 'proof_rule') {
          ruleNode.name = String(args.name || `rule${count}`);
          ruleNode.ruleKind = (args.ruleKind as ProofRuleKind) || 'view_constraint';
          ruleNode.preconditionExpr = String(args.preconditionExpr ?? 'true');
          ruleNode.expr = String(args.expr ?? 'true');
          if (typeof args.targetActionName === 'string') ruleNode.targetActionName = args.targetActionName;
          if (Array.isArray(args.witnessActions)) ruleNode.witnessActions = args.witnessActions.map(String);
          if (typeof args.description === 'string') ruleNode.description = args.description;
        }
        this.graph.nodes.push(ruleNode);
        const staticRes = verifyGraph(this.graph);
        let leanProof: Record<string, unknown> | undefined;
        if (args.runLeanProof) {
          const leanCode = generateLeanSpec(this.graph, { importLeanUI: true });
          const lr = await verifyLeanCode(leanCode, { leanProjectDir: this.leanProjectDir });
          leanProof = { ok: lr.ok, durationMs: lr.durationMs, diagnostics: lr.diagnostics };
        }
        return toolJsonResult({
          added: true,
          rule: ruleNode,
          staticVerification: { ok: staticRes.errorCount === 0, errorCount: staticRes.errorCount, diagnostics: staticRes.diagnostics },
          ...(leanProof ? { leanProof } : {})
        });
      }

      case 'check_wcag_contrast': {
        const fgHex = String(args.fgHex ?? '#ffffff');
        const bgHex = String(args.bgHex ?? '#000000');
        const minX10 = typeof args.minContrastX10 === 'number' ? args.minContrastX10 : 45;
        const ratioX10 = computeWcagContrastX10(fgHex, bgHex);
        return toolJsonResult({
          fgHex,
          bgHex,
          contrastX10: ratioX10,
          ratio: formatContrastRatio(ratioX10),
          passesRequired: ratioX10 >= minX10,
          passesAA: ratioX10 >= 45,
          passesAAA: ratioX10 >= 70
        });
      }

      case 'verify_solution': {
        const scale = typeof args.scaleModules === 'number' && args.scaleModules > 0 ? Math.min(2000, Math.floor(args.scaleModules)) : 0;
        const sln = scale > 0 ? generateLargeScaleSolution(scale) : createDefaultSolution();
        const res = verifySolution(sln);
        return toolJsonResult({
          solutionName: sln.name,
          projectCount: sln.projects.length,
          totalModuleCount: res.totalModuleCount,
          verifiedModuleCount: res.verifiedModuleCount,
          errorCount: res.errorCount,
          warningCount: res.warningCount,
          durationMs: res.durationMs,
          diagnostics: res.diagnostics.slice(0, 30)
        });
      }

      case 'list_data_providers': {
        return toolJsonResult({
          providerCount: Object.keys(DATA_PROVIDER_META).length,
          providers: Object.entries(DATA_PROVIDER_META).map(([provider, meta]) => ({
            provider,
            ...meta
          }))
        });
      }

      case 'query_data_source': {
        const target = this.resolveTargetGraph(args.preset);
        const stateMap = computeInitialStateMap(target);
        const dsNodes = getNodesByKind(target.nodes, 'datasource');
        const dqNodes = getNodesByKind(target.nodes, 'data_query');
        const filterName = typeof args.nodeName === 'string' && args.nodeName.trim() ? args.nodeName.trim() : null;
        const fetchLive = Boolean(args.fetchLive);

        if (fetchLive) {
          for (const ds of dsNodes) {
            if (!filterName || ds.name === filterName || ds.id === filterName) {
              const fetched = await fetchDataSourceRows(ds);
              stateMap[ds.name] = fetched.rows;
            }
          }
        }

        const env = evaluateFullEnv(target, stateMap);
        const allFkViolations = validateForeignKeys(target, stateMap);
        const sources = dsNodes
          .filter((d) => !filterName || d.name === filterName || d.id === filterName)
          .map((ds) => {
            const rows = Array.isArray(stateMap[ds.name]) ? (stateMap[ds.name] as RuntimeRecord[]) : [];
            const fkViolations = allFkViolations.filter((v) => v.sourceName === ds.name);
            return {
              id: ds.id,
              name: ds.name,
              provider: ds.provider,
              endpoint: ds.endpoint,
              itemName: ds.itemName,
              firebaseCollection: ds.firebaseCollection,
              rowCount: rows.length,
              fkViolations,
              sampleRows: rows.slice(0, 10)
            };
          });

        const queries = dqNodes
          .filter((q) => !filterName || q.name === filterName || q.id === filterName)
          .map((q) => {
            const qRows = Array.isArray(env[q.name]) ? (env[q.name] as RuntimeRecord[]) : [];
            return {
              id: q.id,
              name: q.name,
              joinType: q.joinType ?? 'none',
              whereExpr: q.whereExpr,
              rowCount: Number(env[`${q.name}_count`] ?? qRows.length),
              sum: Number(env[`${q.name}_sum`] ?? 0),
              sampleRows: qRows.slice(0, 10)
            };
          });

        return toolJsonResult({
          title: target.title,
          sources,
          queries
        });
      }

      case 'inspect_control_template': {
        const target = this.resolveTargetGraph(args.preset);
        const filter = typeof args.templateName === 'string' && args.templateName.trim() ? args.templateName.trim() : null;
        const templates = getNodesByKind(target.nodes, 'control_template').filter(
          (t) => !filter || t.name === filter || t.id === filter
        );
        const verification = verifyGraph(target);
        const templateDiagnostics = verification.diagnostics.filter(
          (d) => d.code.startsWith('TPL') || templates.some((t) => t.id === d.nodeId)
        );
        const instances = getNodesByKind(target.nodes, 'templated_control');
        return toolJsonResult({
          title: target.title,
          templateCount: templates.length,
          templates: templates.map((t) => ({
            id: t.id,
            name: t.name,
            templateName: t.templateName,
            targetKind: t.targetKind,
            rootContainer: t.rootContainer ?? 'border',
            rootColumns: t.rootColumns,
            rootMaxHeightPx: t.rootMaxHeightPx,
            rootGapPx: t.rootGapPx,
            rootAlign: t.rootAlign,
            props: t.props,
            events: t.events ?? [],
            partCount: t.parts.length,
            parts: t.parts.map((p) => ({
              id: p.id,
              kind: p.kind,
              text: p.text,
              valueExpr: p.valueExpr,
              visibleProp: p.visibleProp,
              eventName: p.eventName
            })),
            stateTriggers: t.stateTriggers ?? [],
            nestedViewNodeCount: t.templateSpecGraph?.nodes.length ?? 0,
            nestedViewNodes: (t.templateSpecGraph?.nodes ?? []).map((n) => ({ id: n.id, kind: n.kind, name: n.name })),
            usedByInstances: instances
              .filter((inst) => inst.templateName === t.name || inst.templateName === t.templateName || target.edges.some((e) => e.fromNode === t.id && e.toNode === inst.id))
              .map((inst) => ({ id: inst.id, name: inst.name }))
          })),
          diagnostics: templateDiagnostics
        });
      }

      case 'set_template_root_container': {
        const ref = String(args.templateId ?? '').trim();
        const tpl = this.graph.nodes.find(
          (n): n is ControlTemplateNode => n.kind === 'control_template' && (n.id === ref || n.name === ref)
        );
        if (!tpl) {
          return toolJsonResult({ error: `ControlTemplate '${ref}' not found in active workspace graph` }, true);
        }
        const validRoots: ControlTemplateRootContainer[] = [
          'border',
          'stack',
          'row',
          'grid',
          'scroll',
          'card',
          'panel',
          'button'
        ];
        const nextRoot = String(args.rootContainer ?? '') as ControlTemplateRootContainer;
        if (!validRoots.includes(nextRoot)) {
          return toolJsonResult({ error: `Invalid rootContainer '${nextRoot}'. Expected one of: ${validRoots.join(', ')}` }, true);
        }
        tpl.rootContainer = nextRoot;
        if (typeof args.rootColumns === 'number' && Number.isFinite(args.rootColumns)) {
          tpl.rootColumns = Math.max(1, Math.min(6, Math.round(args.rootColumns)));
        }
        if (typeof args.rootMaxHeightPx === 'number' && Number.isFinite(args.rootMaxHeightPx)) {
          tpl.rootMaxHeightPx = Math.max(60, Math.round(args.rootMaxHeightPx));
        }
        if (typeof args.rootGapPx === 'number' && Number.isFinite(args.rootGapPx)) {
          tpl.rootGapPx = Math.max(0, Math.round(args.rootGapPx));
        }
        if (typeof args.rootAlign === 'string' && ['start', 'center', 'end', 'stretch'].includes(args.rootAlign)) {
          tpl.rootAlign = args.rootAlign as ControlTemplateNode['rootAlign'];
        }
        if (Array.isArray(args.events)) {
          tpl.events = args.events.map((e) => String(e).trim()).filter(Boolean);
        }
        const verification = verifyGraph(this.graph);
        return toolJsonResult({
          updated: {
            id: tpl.id,
            name: tpl.name,
            rootContainer: tpl.rootContainer,
            rootColumns: tpl.rootColumns,
            rootMaxHeightPx: tpl.rootMaxHeightPx,
            rootGapPx: tpl.rootGapPx,
            rootAlign: tpl.rootAlign,
            events: tpl.events ?? []
          },
          ok: verification.errorCount === 0,
          errorCount: verification.errorCount,
          warningCount: verification.warningCount,
          diagnostics: verification.diagnostics.filter((d) => d.nodeId === tpl.id || d.code.startsWith('TPL'))
        });
      }

      case 'run_runtime_trace': {
        const target = this.resolveTargetGraph(args.preset);
        const actions = Array.isArray(args.actions) ? args.actions.map((a) => String(a)) : [];
        let state: RuntimeStateMap = computeInitialStateMap(target);
        if (args.initialOverrides && typeof args.initialOverrides === 'object') {
          state = { ...state, ...(args.initialOverrides as RuntimeStateMap) };
        }
        const schemas = getCollectionSchemas(target.nodes);
        const customFuncs = getLeanDefFunctions(target.nodes);
        const invariants = getNodesByKind(target.nodes, 'invariant');
        const actionNodes = getNodesByKind(target.nodes, 'action');

        const evalInvariants = (env: RuntimeStateMap) =>
          invariants.map((inv) => {
            let passed = false;
            try {
              passed = Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas, customFuncs));
            } catch {
              passed = false;
            }
            return { name: inv.name, expr: inv.expr, passed };
          });

        const initEnv = evaluateFullEnv(target, state);
        const steps: Array<{
          step: number;
          action: string;
          matched: boolean;
          state: RuntimeStateMap;
          invariants: Array<{ name: string; expr: string; passed: boolean }>;
          allInvariantsHold: boolean;
        }> = [
          {
            step: 0,
            action: '<init>',
            matched: true,
            state: initEnv,
            invariants: evalInvariants(initEnv),
            allInvariantsHold: evalInvariants(initEnv).every((r) => r.passed)
          }
        ];

        for (let i = 0; i < actions.length; i++) {
          const actionName = actions[i];
          const act = actionNodes.find((a) => a.name === actionName || a.id === actionName);
          if (act) {
            state = applyActionToState(target, act, state);
          }
          const env = evaluateFullEnv(target, state);
          const invResults = evalInvariants(env);
          steps.push({
            step: i + 1,
            action: actionName,
            matched: Boolean(act),
            state: env,
            invariants: invResults,
            allInvariantsHold: invResults.every((r) => r.passed)
          });
        }

        return toolJsonResult({
          title: target.title,
          totalSteps: steps.length - 1,
          allInvariantsHold: steps.every((s) => s.allInvariantsHold),
          finalState: steps[steps.length - 1].state,
          steps
        });
      }

      case 'step_state_machine': {
        const target = this.resolveTargetGraph(args.preset);
        const fsms = getNodesByKind(target.nodes, 'state_machine');
        if (fsms.length === 0) {
          return toolJsonResult({ error: `No state_machine nodes found in '${target.title}'` }, true);
        }
        const ref = typeof args.fsmName === 'string' && args.fsmName.trim() ? args.fsmName.trim() : null;
        const fsm = ref ? fsms.find((f) => f.name === ref || f.id === ref) : fsms[0];
        if (!fsm) {
          return toolJsonResult({ error: `StateMachine '${ref}' not found in '${target.title}'` }, true);
        }
        const events = Array.isArray(args.events) ? args.events.map((e) => String(e)) : [];
        let state: RuntimeStateMap = computeInitialStateMap(target);
        if (args.stateOverrides && typeof args.stateOverrides === 'object') {
          state = { ...state, ...(args.stateOverrides as RuntimeStateMap) };
        }
        const history: Array<{ event: string; from: string; to: string; transitioned: boolean; step: number; done: boolean }> = [];
        for (const ev of events) {
          const before = String(state[fsm.name] ?? fsm.initialState);
          state = advanceStateMachine(target, fsm.id, state, ev);
          const after = String(state[fsm.name] ?? fsm.initialState);
          history.push({
            event: ev,
            from: before,
            to: after,
            transitioned: after !== before || Number(state[`${fsm.name}_step`] ?? 0) > history.filter((h) => h.transitioned).length,
            step: Number(state[`${fsm.name}_step`] ?? 0),
            done: Boolean(state[`${fsm.name}_done`])
          });
        }
        return toolJsonResult({
          title: target.title,
          fsm: {
            id: fsm.id,
            name: fsm.name,
            initialState: fsm.initialState,
            states: fsm.states,
            terminalStates: fsm.terminalStates ?? []
          },
          currentState: String(state[fsm.name] ?? fsm.initialState),
          stepCount: Number(state[`${fsm.name}_step`] ?? 0),
          isTerminal: Boolean(state[`${fsm.name}_done`]),
          history
        });
      }

      case 'diff_workspace_graph': {
        let base: SpecGraph;
        if (typeof args.basePreset === 'string' && args.basePreset in PRESETS) {
          base = clonePreset(args.basePreset as PresetKey);
        } else if (args.baseGraph && typeof args.baseGraph === 'object') {
          base = args.baseGraph as SpecGraph;
        } else {
          return toolJsonResult({ error: 'Provide either a valid basePreset key or a baseGraph SpecGraph JSON object.' }, true);
        }
        const diff = diffSpecGraphs(base, this.graph);
        return toolJsonResult({
          baseTitle: diff.baseTitle,
          headTitle: diff.headTitle,
          hasChanges: diff.hasChanges,
          summary: {
            addedNodes: diff.addedNodes.length,
            removedNodes: diff.removedNodes.length,
            modifiedNodes: diff.modifiedNodes.length,
            addedEdges: diff.addedEdges.length,
            removedEdges: diff.removedEdges.length,
            proofChanges: diff.proofChanges.length
          },
          addedNodes: diff.addedNodes.map((n) => ({ id: n.id, kind: n.kind, name: n.name })),
          removedNodes: diff.removedNodes.map((n) => ({ id: n.id, kind: n.kind, name: n.name })),
          modifiedNodes: diff.modifiedNodes.map((m) => ({
            id: m.id,
            kind: m.kind,
            name: m.name,
            changedFields: m.changedFields
          })),
          proofChanges: diff.proofChanges
        });
      }

      case 'manage_solution_workflow': {
        const op = String(args.action ?? 'list');
        if (op === 'list') {
          const mods = getAllModules(this.solution);
          return toolJsonResult({
            solutionName: this.solution.name,
            projectCount: this.solution.projects.length,
            moduleCount: mods.length,
            modules: mods.map(({ project, module }) => ({
              id: module.id,
              name: module.name,
              project: project.name,
              kind: module.kind
            })),
            workflows: this.solution.workflows
          });
        }
        if (op === 'add') {
          const fromModuleId = String(args.fromModuleId ?? '').trim();
          const toModuleId = String(args.toModuleId ?? '').trim();
          const allIds = new Set(getAllModules(this.solution).map((m) => m.module.id));
          if (!allIds.has(fromModuleId) || !allIds.has(toModuleId)) {
            return toolJsonResult(
              { error: `Invalid module ID(s): fromModuleId='${fromModuleId}', toModuleId='${toModuleId}'` },
              true
            );
          }
          const kindRaw = String(args.kind ?? 'navigate');
          const kind: WorkflowLinkKind = (['navigate', 'event', 'state_sync', 'dependency'].includes(kindRaw)
            ? kindRaw
            : 'navigate') as WorkflowLinkKind;
          const transitionRaw = String(args.transition ?? '');
          const transition = (['none', 'fade', 'slide', 'modal'].includes(transitionRaw) ? transitionRaw : undefined) as
            | RouteTransitionKind
            | undefined;
          const created = addWorkflowLink(this.solution, {
            fromModuleId,
            fromPort: String(args.fromPort ?? 'output'),
            toModuleId,
            toPort: String(args.toPort ?? 'input'),
            kind,
            label: typeof args.label === 'string' && args.label.trim() ? args.label.trim() : `${kind}: ${fromModuleId} → ${toModuleId}`,
            ...(typeof args.guardExpr === 'string' && args.guardExpr.trim() ? { guardExpr: args.guardExpr.trim() } : {}),
            ...(transition ? { transition } : {})
          });
          return toolJsonResult({ added: created, workflowCount: this.solution.workflows.length });
        }
        if (op === 'remove') {
          const linkId = String(args.linkId ?? '').trim();
          const before = this.solution.workflows.length;
          removeWorkflowLink(this.solution, linkId);
          return toolJsonResult({ removed: this.solution.workflows.length < before, linkId, workflowCount: this.solution.workflows.length });
        }
        if (op === 'export_prototype') {
          const startId = typeof args.startModuleId === 'string' ? args.startModuleId : undefined;
          const html = generatePrototypeHtml(this.solution, startId);
          return toolJsonResult({
            solutionName: this.solution.name,
            screenCount: getAllModules(this.solution).length,
            workflowCount: this.solution.workflows.length,
            bytes: Buffer.byteLength(html, 'utf8'),
            html
          });
        }
        return toolJsonResult({ error: `Unknown manage_solution_workflow action '${op}'` }, true);
      }

      case 'analyze_solution_architecture': {
        const op = String(args.action ?? 'analyze');
        if (op === 'analyze') {
          return toolJsonResult({
            solutionName: this.solution.name,
            analysis: analyzeSolutionArchitecture(this.solution)
          });
        }
        if (op === 'layout') {
          const modeRaw = String(args.layoutMode ?? 'layered');
          const mode: ArchitectureLayoutMode =
            modeRaw === 'swimlanes' || modeRaw === 'clusters' ? modeRaw : 'layered';
          const projFilter = typeof args.projectId === 'string' && args.projectId.trim() ? args.projectId.trim() : 'all';
          const layout = computeArchitectureLayout(this.solution, mode, projFilter);
          return toolJsonResult({
            solutionName: this.solution.name,
            mode: layout.mode,
            nodeCount: Object.keys(layout.positions).length,
            frameCount: layout.frames.length,
            frames: layout.frames,
            positions: layout.positions
          });
        }
        if (op === 'clusters') {
          const clusterGraph = computeProjectClusterGraph(this.solution);
          return toolJsonResult({
            solutionName: this.solution.name,
            ...clusterGraph
          });
        }
        if (op === 'simulate') {
          const srcModId = String(args.sourceModuleId ?? this.solution.activeModuleId ?? '');
          const actName = String(args.actionName ?? 'output');
          const rtMap = new Map<string, RuntimeStateMap>();
          const step = simulateSolutionWorkflowStep(this.solution, rtMap, srcModId, actName);
          return toolJsonResult({
            solutionName: this.solution.name,
            step,
            updatedStates: Object.fromEntries(step.updatedModuleIds.map((id) => [id, rtMap.get(id) ?? {}]))
          });
        }
        return toolJsonResult({ error: `Unknown analyze_solution_architecture action '${op}'` }, true);
      }

      case 'scaffold_solution': {
        const op = String(args.action ?? 'list_templates');
        if (op === 'list_templates') {
          return toolJsonResult({
            solutionTemplates: SOLUTION_TEMPLATES.map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category,
              badge: t.badge,
              description: t.description,
              projectsSummary: t.projectsSummary
            })),
            projectTemplates: PROJECT_TEMPLATES.map((t) => ({
              id: t.id,
              name: t.name,
              defaultNamespace: t.defaultNamespace,
              folders: t.folders,
              description: t.description
            })),
            moduleTemplates: MODULE_TEMPLATES.map((t) => ({
              id: t.id,
              name: t.name,
              kind: t.kind,
              category: t.category,
              defaultFolder: t.defaultFolder,
              defaultName: t.defaultName,
              description: t.description
            }))
          });
        }
        if (op === 'create_solution') {
          const tplId = String(args.templateId ?? 'blank');
          const name = String(args.name ?? 'NewSolution');
          const desc = typeof args.description === 'string' ? args.description : undefined;
          this.solution = createSolutionFromTemplate(tplId, name, desc);
          const firstMod = getAllModules(this.solution)[0]?.module;
          if (firstMod) this.graph = cloneGraph(firstMod.graph);
          const ver = verifySolution(this.solution);
          return toolJsonResult({
            solutionName: this.solution.name,
            projectCount: this.solution.projects.length,
            moduleCount: ver.totalModuleCount,
            errorCount: ver.errorCount,
            projects: this.solution.projects.map((p) => ({
              id: p.id,
              name: p.name,
              folders: getProjectFolders(p),
              moduleCount: p.modules.length
            }))
          });
        }
        if (op === 'add_project') {
          const tplId = String(args.templateId ?? 'app_ui');
          const name = String(args.name ?? `Project${this.solution.projects.length + 1}`);
          const proj = createProjectFromTemplate(this.solution, tplId, name);
          const ver = verifySolution(this.solution);
          return toolJsonResult({
            addedProject: {
              id: proj.id,
              name: proj.name,
              namespace: proj.namespace,
              folders: getProjectFolders(proj),
              modules: proj.modules.map((m) => ({ id: m.id, name: m.name, kind: m.kind, folder: m.folder }))
            },
            errorCount: ver.errorCount
          });
        }
        if (op === 'add_item') {
          const projId = String(args.projectId ?? this.solution.projects[0]?.id ?? '');
          const tplId = String(args.templateId ?? 'blank_screen');
          const mod = createModuleFromTemplate(
            this.solution,
            projId,
            tplId,
            typeof args.name === 'string' ? args.name : undefined,
            typeof args.folder === 'string' ? args.folder : undefined
          );
          if (!mod) return toolJsonResult({ error: `Project '${projId}' not found in active Solution` }, true);
          this.graph = cloneGraph(mod.graph);
          const ver = verifySolution(this.solution);
          return toolJsonResult({
            addedModule: { id: mod.id, name: mod.name, kind: mod.kind, folder: mod.folder, nodeCount: mod.graph.nodes.length },
            errorCount: ver.errorCount
          });
        }
        if (op === 'create_folder') {
          const projId = String(args.projectId ?? this.solution.projects[0]?.id ?? '');
          const created = createFolderInProject(this.solution, projId, String(args.folder ?? 'Views/Feature'));
          if (!created) return toolJsonResult({ error: `Could not create folder in project '${projId}'` }, true);
          return toolJsonResult({ projectId: projId, folder: created });
        }
        if (op === 'export_json') {
          const json = serializeSolution(this.solution);
          return toolJsonResult({
            solutionName: this.solution.name,
            bytes: Buffer.byteLength(json, 'utf8'),
            json
          });
        }
        if (op === 'load_json') {
          const raw = String(args.solutionJson ?? '');
          const parsed = parseAndNormalizeSolution(raw);
          this.solution = parsed;
          const firstMod = getAllModules(this.solution)[0]?.module;
          if (firstMod) this.graph = cloneGraph(firstMod.graph);
          const ver = verifySolution(this.solution);
          return toolJsonResult({
            loaded: true,
            solutionName: this.solution.name,
            projectCount: this.solution.projects.length,
            moduleCount: ver.totalModuleCount,
            errorCount: ver.errorCount
          });
        }
        return toolJsonResult({ error: `Unknown scaffold_solution action '${op}'` }, true);
      }

      default:
        return toolJsonResult({ error: `Unknown tool '${name}'` }, true);
    }
  }

  private readResource(uri: string): Array<{ uri: string; mimeType: string; text: string }> {
    if (uri === 'leanui://presets') {
      return [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(
            PRESET_LIST.map((p) => ({ key: p.key, title: p.title, label: p.label, nodes: p.nodes.length, edges: p.edges.length })),
            null,
            2
          )
        }
      ];
    }
    if (uri === 'leanui://node-kinds') {
      const catalog = ALL_NODE_KINDS.map((kind) => {
        const sample = createDefaultNode(kind, 1, 0, 0);
        return { kind, category: sample.category, ports: getNodePorts(sample) };
      });
      return [{ uri, mimeType: 'application/json', text: JSON.stringify(catalog, null, 2) }];
    }
    if (uri === 'leanui://workspace/active') {
      return [{ uri, mimeType: 'application/json', text: JSON.stringify(this.graph, null, 2) }];
    }
    if (uri === 'leanui://workspace/lean') {
      return [{ uri, mimeType: 'text/plain', text: generateLeanSpec(this.graph, { importLeanUI: true }) }];
    }

    const match = uri.match(/^leanui:\/\/preset\/([a-z_]+)(?:\/(lean|html|tsx))?$/);
    if (match) {
      const key = match[1] as PresetKey;
      const fmt = match[2];
      if (!(key in PRESETS)) {
        throw new Error(`Preset not found: ${key}`);
      }
      const preset = clonePreset(key);
      if (!fmt) {
        return [{ uri, mimeType: 'application/json', text: JSON.stringify(preset, null, 2) }];
      }
      if (fmt === 'lean') {
        return [{ uri, mimeType: 'text/plain', text: generateLeanSpec(preset, { importLeanUI: true }) }];
      }
      if (fmt === 'html') {
        return [{ uri, mimeType: 'text/html', text: generateStandaloneHtml(preset) }];
      }
      if (fmt === 'tsx') {
        return [{ uri, mimeType: 'text/plain', text: generateReactTsx(preset) }];
      }
    }

    throw new Error(`Resource not found: ${uri}`);
  }

  private getPrompt(
    name: string,
    args: Record<string, string>
  ): { description: string; messages: Array<{ role: 'user'; content: { type: 'text'; text: string } }> } {
    if (name === 'design_verified_ui') {
      const appName = args.appName || 'VerifiedApp';
      const requirements = args.requirements || 'Build a safe, accessible UI with bounded state and WCAG AA styling.';
      return {
        description: `Design formally verified LeanUI application ${appName}`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Use the LeanUI MCP tools to construct and formally prove "${appName}".\n\nRequirements:\n${requirements}\n\nSteps:\n1. Call create_spec_graph(title="${appName}").\n2. Add State, Computed/Predicate, Action, and Invariant nodes.\n3. Add WCAG AA StyleToken (verify with check_wcag_contrast) and multi-locale ResourceBundle.\n4. Build the View hierarchy (Card, Navbar, Stat, Slider, Accordion, Button, etc.) and wire ports with connect_ports.\n5. Add user-defined Hoare/ViewConstraint theorems via add_proof_rule.\n6. Run apply_layout(mode="grouped"), verify_graph, and prove_lean (must pass with 0 errors and 0 warnings).`
            }
          }
        ]
      };
    }
    if (name === 'prove_view_constraints') {
      const preset = args.preset || 'active';
      return {
        description: 'Audit & strengthen Lean 4 View & Hoare proofs',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Inspect ${preset === 'active' ? 'the active workspace graph (get_workspace_graph)' : `preset "${preset}" (load_preset)`}, verify all built-in theorems (init_preserves_inv, step_preserves_inv, view_well_formed, styles_wcag_aa, resources_resolved), add at least one Hoare transition rule and one ViewConstraint rule via add_proof_rule, and confirm 0 errors/warnings via prove_lean.`
            }
          }
        ]
      };
    }
    if (name === 'refactor_large_graph') {
      const mode = args.layoutMode || 'grouped';
      return {
        description: 'Refactor & auto-organize a large LeanUI graph',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Inspect the active workspace graph via get_workspace_graph, trace key state hubs via trace_wiring, apply automatic layout via apply_layout(mode="${mode}"), and verify 0 regressions via verify_graph.`
            }
          }
        ]
      };
    }
    throw new Error(`Prompt not found: ${name}`);
  }
}
