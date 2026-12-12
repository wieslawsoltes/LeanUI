import { resolve } from 'node:path';
import {
  ALL_NODE_KINDS as CORE_ALL_NODE_KINDS,
  COMPONENT_TEMPLATES,
  DATA_PROVIDER_META,
  ExprEngine,
  MODULE_TEMPLATES,
  PRESETS,
  PRESET_LIST,
  PROJECT_TEMPLATES,
  SOLUTION_TEMPLATES,
  addWorkflowLink,
  advanceStateMachine,
  alignNodes,
  analyzeSolutionArchitecture,
  applyActionToState,
  applyAutoSizeToNodes,
  applyLayoutMode,
  applyPreviewViewportPreset,
  autoFitGroupFrames,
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
  createGroupForSelection,
  createModuleFromTemplate,
  createProjectFromTemplate,
  createSolutionFromTemplate,
  deleteFolderInProject,
  deleteModuleFromSolution,
  deleteProjectFromSolution,
  diffSpecGraphs,
  distributeNodes,
  duplicateModuleInSolution,
  evaluateFullEnv,
  extractSelectionToSubProgram,
  fetchDataSourceRows,
  findModuleInSolution,
  findPortDef,
  formatContrastRatio,
  generateLargeScaleSolution,
  getAllModules,
  getCollectionSchemas,
  getEffectiveNodeSize,
  getLeanDefFunctions,
  getNodeById,
  getNodePorts,
  getNodesByKind,
  getProjectFolders,
  instantiateTemplate,
  isPortCompatible,
  matchNodeSizes,
  moveModuleToFolder,
  parseAndNormalizeSolution,
  removeWorkflowLink,
  renameFolderInProject,
  renameModuleInSolution,
  renameProject,
  renameSolution,
  resetNodeSizes,
  resolveModuleGraph,
  sanitizeIdent,
  serializeSolution,
  setNodeSize,
  simulateSolutionWorkflowStep,
  spliceRerouteOnEdge,
  splitEdgeWithPortals,
  uid,
  validateForeignKeys,
  type AlignmentKind,
  type ArchitectureLayoutMode,
  type AutoSizeDensity,
  type ControlTemplateNode,
  type ControlTemplatePart,
  type ControlTemplateRootContainer,
  type ControlTemplateStateTrigger,
  type GraphNode,
  type LayoutMode,
  type LeanDefNode,
  type LeanTacticNode,
  type LeanTheoremNode,
  type LeanTypeNode,
  type LeanUISolution,
  type NodeKind,
  type NodeSizingMode,
  type PresetKey,
  type PreviewViewportPreset,
  type ProofRuleKind,
  type ResourceBundleNode,
  type ResourceEntry,
  type ResourceToken,
  type RouteTransitionKind,
  type RuntimeRecord,
  type RuntimeStateMap,
  type SpecGraph,
  type StyleTokenNode,
  type TemplatePropDef,
  type WorkflowLinkKind
} from '@leanui/core';
import {
  generateFerroUIMvvmXamlBundle,
  generateFerroUIProject,
  generateFerroUIRs,
  generateLeanSpec,
  generatePrototypeHtml,
  generateReactProject,
  generateReactTsx,
  generateSolutionLakefile,
  generateSolutionLeanIndex,
  generateStandaloneHtml,
  generateTraceTestSuite,
  generateUnoMvvmXamlBundle,
  defaultCodegenRegistry,
  generateUnoReactorCs,
  generateUnoReactorProject,
  renderDiagramSvg,
  type DiagramExportMode,
  type DiagramStateCapture,
  type DiagramTheme,
  type RecordedTraceFrame,
  type TraceTestTarget
} from '@leanui/codegen';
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
import { formatGuidelinesMarkdown } from './guidelines.js';
import { EXTRA_MCP_TOOLS, handleExtraMcpTool } from './macro-tools.js';
import {
  VCS_AGENT_MCP_TOOLS,
  createInitialMcpVcsRepo,
  handleVcsAgentMcpTool
} from './vcs-agent-tools.js';
import {
  IDE_WORKBENCH_MCP_TOOLS,
  handleIdeWorkbenchMcpTool
} from './ide-workbench-tools.js';
import {
  JETBRAINS_MCP_TOOLS,
  handleJetBrainsMcpTool
} from './jetbrains-tools.js';
import {
  PROFILING_MCP_TOOLS,
  handleProfilingMcpTool
} from './profiling-tools.js';
import {
  REFACTORING_MCP_TOOLS,
  handleRefactoringMcpTool
} from './refactoring-tools.js';
import {
  NATIVE_COMPILER_MCP_TOOLS,
  handleNativeCompilerMcpTool
} from './native-compiler-tools.js';
import {
  VECTOR_STUDIO_MCP_TOOLS,
  handleVectorStudioMcpTool
} from './vector-studio-tools.js';
import {
  RASTER_STUDIO_MCP_TOOLS,
  handleRasterStudioMcpTool
} from './raster-studio-tools.js';
import {
  CAD_ONTOLOGY_MCP_TOOLS,
  handleCadOntologyMcpTool
} from './cad-ontology-tools.js';
import {
  PDF_STUDIO_MCP_TOOLS,
  handlePdfStudioMcpTool
} from './pdf-studio-tools.js';
import {
  MARKDOWN_STUDIO_MCP_TOOLS,
  handleMarkdownStudioMcpTool
} from './markdown-studio-tools.js';
import {
  EXCEL_STUDIO_MCP_TOOLS,
  handleExcelStudioMcpTool
} from './excel-studio-tools.js';
import {
  HTML_STUDIO_MCP_TOOLS,
  handleHtmlStudioMcpTool
} from './html-studio-tools.js';
import {
  VISIO_STUDIO_MCP_TOOLS,
  handleVisioStudioMcpTool
} from './visio-studio-tools.js';

export interface LeanUIMcpServerOptions {
  leanProjectDir?: string;
  initialPreset?: PresetKey;
}

const ALL_NODE_KINDS: NodeKind[] = [...CORE_ALL_NODE_KINDS];

export const LEANUI_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'list_presets',
    description: `List all ${Object.keys(PRESETS).length} built-in formally verified LeanUI presets with node/edge counts and descriptions.`,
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
          enum: Object.keys(PRESETS),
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
    description: 'Run one of the 5 size-aware automatic graph layout algorithms (layered, hierarchical, tree, grid, grouped) on the active graph, with optional automatic node sizing.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['layered', 'hierarchical', 'tree', 'grid', 'grouped'],
          description: 'Automatic layout algorithm mode'
        },
        autoSizeNodes: {
          type: 'boolean',
          description: 'When true, automatically sizes all unlocked nodes to fit content before laying out'
        },
        density: {
          type: 'string',
          enum: ['compact', 'comfortable', 'expanded'],
          description: 'Auto-size density when autoSizeNodes is true (default: comfortable)'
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
    description: 'Generate verified target code or full project scaffold across ALL 45 LeanUI codegen targets (Lean 4, HTML5, Vanilla JS, React, Vue, Angular, Svelte, Solid, Next.js, Flash, Flutter, SwiftUI, UIKit, Android Java/Kotlin, React Native, Windows Phone, Uno Platform 7 C#/VB.NET, WinUI 3, WPF, WinForms, MAUI, FerroUI, Win32, MFC, Qt 6, GTK 4, AppKit, Delphi, VB6, Osprey, X11/Motif, FLTK, Tcl/Tk, ncurses, Ratatui, Bubble Tea, FTXUI, Textual, Terminal.Gui, Ink, Win32 ASM, COBOL, Fortran, Raw LLVM IR), legacy aliases (`lean_standalone`, `tsx`, `react_project`, `uno_mvvm_xaml`, `uno_project`, `ferro_rsx`, `ferro_builder`, `ferro_project`, etc.), `"list"` (inspect all 45 targets + effective optionsSchema), or visual SVG diagram (`svg`).',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'Any of the 45 registered codegen target IDs or aliases (e.g. "lean", "llvm_ir", "html", "react", "vue", "angular", "svelte", "solid", "nextjs", "flutter", "swiftui", "winui", "wpf", "delphi", "tcltk", "ratatui", "osprey", "vb6"), legacy aliases ("tsx", "uno_project", "ferro_rsx", ...), "list", or "svg"'
        },
        project: {
          type: 'boolean',
          description: 'When true, returns the complete multi-file project scaffold (including wired companion modules) for any of the 45 registry targets'
        },
        options: {
          type: 'object',
          description: 'Target-specific options matching the target optionsSchema (e.g. { language: "vbnet" }, { framework: "fmx" }, { styling: "tailwind" }, { flavor: "python" })'
        },
        preset: { type: 'string', description: 'Optional preset key to generate from instead of active workspace' },
        mode: {
          type: 'string',
          enum: ['graph', 'appflow', 'explode', 'orbit3d', 'timeline', 'multi', 'stages', 'prototype'],
          description: 'Diagram view mode when target="svg" (default: graph)'
        },
        stateCapture: {
          type: 'string',
          enum: ['clean', 'current', 'timeline'],
          description: 'State snapshot mode when target="svg" (default: clean)'
        },
        theme: { type: 'string', enum: ['light', 'dark'], description: 'Diagram theme when target="svg"' },
        autoAnnotate: { type: 'boolean', description: 'Include numbered help callout annotations when target="svg"' }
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
  },
  // Full-IDE Parity Tools (29..40)
  {
    name: 'get_solution_overview',
    description: 'Return the complete active Solution structure: name, version, entryModuleId, activeModuleId, all projects with namespaces/folders/references, all modules with kinds/node counts, workflows, and verification summary.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_active_solution',
    description: 'Return the full lossless LeanUISolution JSON currently held in the MCP server (used for full IDE Solution pull sync).',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'set_active_solution',
    description: 'Replace the active Solution in the MCP server with a supplied LeanUISolution JSON object or string (used for full IDE Solution push sync).',
    inputSchema: {
      type: 'object',
      properties: {
        solution: { description: 'LeanUISolution JSON object or serialized JSON string' }
      },
      required: ['solution']
    }
  },
  {
    name: 'select_module',
    description: 'Switch the MCP server active editing graph to any module inside the active Solution (automatically syncing current graph edits back to the previously active module).',
    inputSchema: {
      type: 'object',
      properties: {
        moduleId: { type: 'string', description: 'Module ID or exact module name inside the active Solution' }
      },
      required: ['moduleId']
    }
  },
  {
    name: 'manage_solution_items',
    description: 'Perform full IDE Solution CRUD on any part of the Solution: rename_solution, rename_project, delete_project, rename_folder, delete_folder, rename_module, duplicate_module, move_module, delete_module, set_entry_module.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'rename_solution',
            'rename_project',
            'delete_project',
            'rename_folder',
            'delete_folder',
            'rename_module',
            'duplicate_module',
            'move_module',
            'delete_module',
            'set_entry_module'
          ]
        },
        projectId: { type: 'string' },
        moduleId: { type: 'string' },
        name: { type: 'string' },
        namespace: { type: 'string' },
        folder: { type: 'string' },
        newFolder: { type: 'string' },
        targetProjectId: { type: 'string' }
      },
      required: ['action']
    }
  },
  {
    name: 'build_solution_targets',
    description: 'Build & emit code for the entire active Solution (or a specific projectId/moduleId): supports Lean 4 (lakefile.lean, solution index, per-module .lean), Connected Multi-Screen Prototype HTML, AND all 44 registered CodeGen targets (HTML, React, Vue, Angular, Svelte, Solid, Next.js, Flutter, SwiftUI, .NET C#/VB.NET, Delphi, Tcl/Tk, TUI, Systems, etc.), with static verification report.',
    inputSchema: {
      type: 'object',
      properties: {
        targets: {
          type: 'array',
          items: { type: 'string' },
          description: 'Build targets to emit: any of the 44 codegen target IDs, plus "tsx", "prototype", "lakefile" (default: ["lean", "lakefile"])'
        },
        targetOptions: {
          type: 'object',
          description: 'Optional map of targetId -> options object (e.g. { uno_reactor: { language: "vbnet" } })'
        },
        projectId: { type: 'string', description: 'Optional project ID to scope the build' },
        moduleId: { type: 'string', description: 'Optional single module ID to scope the build' },
        includeCode: { type: 'boolean', description: 'When true, returns full generated file contents; otherwise returns file manifest + sizes (default: false)' }
      }
    }
  },
  {
    name: 'edit_graph_batch',
    description: 'Atomically apply multiple graph edits in a single tool call: add nodes (with optional tempId aliases), update nodes, delete nodes/edges, and connect ports — then auto-layout and verify.',
    inputSchema: {
      type: 'object',
      properties: {
        moduleId: { type: 'string', description: 'Optional target module ID in Solution (defaults to active graph)' },
        addNodes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              tempId: { type: 'string' },
              kind: { type: 'string' },
              name: { type: 'string' },
              x: { type: 'number' },
              y: { type: 'number' },
              props: { type: 'object' }
            },
            required: ['kind']
          }
        },
        updateNodes: {
          type: 'array',
          items: {
            type: 'object',
            properties: { nodeId: { type: 'string' }, props: { type: 'object' } },
            required: ['nodeId', 'props']
          }
        },
        connect: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              fromNode: { type: 'string' },
              fromPort: { type: 'string' },
              toNode: { type: 'string' },
              toPort: { type: 'string' }
            },
            required: ['fromNode', 'fromPort', 'toNode', 'toPort']
          }
        },
        deleteNodeIds: { type: 'array', items: { type: 'string' } },
        deleteEdgeIds: { type: 'array', items: { type: 'string' } },
        autoLayout: { type: 'string', enum: ['layered', 'hierarchical', 'grouped', 'tree', 'grid'] }
      }
    }
  },
  {
    name: 'manage_subprogram_or_group',
    description: 'IDE graph refactoring & sizing operations: group nodes, extract selection into a Sub-Program, insert a Component Template, align/distribute nodes, split wires, or auto-size/match/reset/preset node dimensions.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'group',
            'extract_subprogram',
            'insert_template',
            'align',
            'distribute',
            'splice_reroute',
            'split_portals',
            'list_templates',
            'auto_size_all',
            'auto_size_selected',
            'reset_sizes',
            'match_width',
            'match_height',
            'match_size',
            'auto_fit_groups',
            'apply_preview_preset'
          ]
        },
        nodeIds: { type: 'array', items: { type: 'string' } },
        edgeId: { type: 'string' },
        name: { type: 'string' },
        templateId: { type: 'string' },
        alignment: { type: 'string', enum: ['left', 'center', 'right', 'top', 'middle', 'bottom'] },
        axis: { type: 'string', enum: ['horizontal', 'vertical'] },
        density: { type: 'string', enum: ['compact', 'comfortable', 'expanded'] },
        strategy: { type: 'string', enum: ['max', 'min', 'average', 'first'] },
        viewportPreset: { type: 'string', enum: ['compact', 'mobile', 'tablet', 'desktop', 'wide'] },
        resolveOverlaps: { type: 'boolean' },
        x: { type: 'number' },
        y: { type: 'number' }
      },
      required: ['action']
    }
  },
  {
    name: 'manage_design_system',
    description: 'Author or update WCAG AA/AAA StyleTokens (with extendsToken inheritance) and multi-locale ICU Resource Dictionaries (entries + theme tokens) in the active graph, returning instant contrast and i18n verification.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['upsert_style', 'upsert_resource', 'audit'] },
        name: { type: 'string' },
        tokenName: { type: 'string' },
        extendsToken: { type: 'string' },
        bgHex: { type: 'string' },
        fgHex: { type: 'string' },
        accentHex: { type: 'string' },
        borderHex: { type: 'string' },
        minContrastX10: { type: 'number' },
        locales: { type: 'array', items: { type: 'string' } },
        entries: { type: 'array', items: { type: 'object' } },
        tokens: { type: 'array', items: { type: 'object' } }
      },
      required: ['action']
    }
  },
  {
    name: 'manage_control_template',
    description: 'Create or update a full ControlTemplate blueprint on the active graph — configuring rootContainer, props (oneWay/twoWay), visual parts, stateTriggers, custom events, and optional nested templateSpecGraph view nodes.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['create', 'update', 'add_prop', 'add_part', 'add_trigger'] },
        templateId: { type: 'string', description: 'Existing template node ID or name (for update/add_*)' },
        name: { type: 'string' },
        targetKind: { type: 'string', enum: ['custom', 'button', 'card', 'stat', 'badge', 'banner'] },
        rootContainer: { type: 'string', enum: ['border', 'stack', 'row', 'grid', 'scroll', 'card', 'panel', 'button'] },
        props: { type: 'array', items: { type: 'object' } },
        parts: { type: 'array', items: { type: 'object' } },
        stateTriggers: { type: 'array', items: { type: 'object' } },
        events: { type: 'array', items: { type: 'string' } },
        prop: { type: 'object' },
        part: { type: 'object' },
        trigger: { type: 'object' }
      },
      required: ['action']
    }
  },
  {
    name: 'manage_lean_proof_nodes',
    description: 'Author or update first-class Lean 4 Proof Language nodes on the canvas: lean_type (inductive/structure/class), lean_def (app-callable pure functions), lean_theorem (theorem/lemma + customImports + tactics), or lean_tactic (macro/notation), with optional immediate Lean 4 kernel check.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['lean_type', 'lean_def', 'lean_theorem', 'lean_tactic'] },
        nodeId: { type: 'string', description: 'Optional existing node ID to update instead of creating new' },
        name: { type: 'string' },
        declKind: { type: 'string' },
        params: { type: 'string' },
        returnType: { type: 'string' },
        statement: { type: 'string' },
        tactics: { type: 'string' },
        body: { type: 'string' },
        appExpr: { type: 'string' },
        customImports: { type: 'array', items: { type: 'string' } },
        verifyWithLean: { type: 'boolean', description: 'Run real Lean 4 compiler check after adding/updating (default: false)' }
      },
      required: ['kind', 'name']
    }
  },
  {
    name: 'run_debugger_session',
    description: 'Run an interactive Omnidirectional Debugger trace with conditional breakpoints, watch expressions, invariant-violation breaking, and optional runnable Node.js or Playwright regression test suite export.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string', description: 'Optional preset key (defaults to active graph)' },
        actions: { type: 'array', items: { type: 'string' }, description: 'Ordered Action names to execute' },
        watches: { type: 'array', items: { type: 'string' }, description: 'Expressions to evaluate at every step' },
        breakpoints: {
          type: 'array',
          items: {
            type: 'object',
            properties: { nodeId: { type: 'string' }, condition: { type: 'string' } },
            required: ['nodeId']
          }
        },
        breakOnViolation: { type: 'boolean' },
        exportTestTarget: { type: 'string', enum: ['node', 'playwright'], description: 'When set, also emits a runnable regression test file' }
      }
    }
  },
  {
    name: 'list_ide_capabilities',
    description: 'Return a complete machine-readable capability manifest of LeanUI Studio: all 125 MCP tools, 246 node kinds, 66 presets, 45 codegen targets, 9 native binary targets (Linux/Windows/macOS/Android/iOS), Dual-Mode Vector, Raster & 2D/3D CAD Studios (DXF/DWG + Reusable OWL 2/SHACL Semantic Ontology + Lean 4 Proofs), Solution/Project/Item templates, data providers, layout modes, Xcode/VS/JetBrains IDE workbench, dotTrace/dotMemory profiling, AST Refactoring & Undo/Redo Preview tools, and GenUI cards.',
    inputSchema: { type: 'object', properties: {} }
  },
  ...EXTRA_MCP_TOOLS,
  ...VCS_AGENT_MCP_TOOLS,
  ...IDE_WORKBENCH_MCP_TOOLS,
  ...JETBRAINS_MCP_TOOLS,
  ...PROFILING_MCP_TOOLS,
  ...REFACTORING_MCP_TOOLS,
  ...NATIVE_COMPILER_MCP_TOOLS,
  ...VECTOR_STUDIO_MCP_TOOLS,
  ...RASTER_STUDIO_MCP_TOOLS,
  ...CAD_ONTOLOGY_MCP_TOOLS,
  ...PDF_STUDIO_MCP_TOOLS,
  ...MARKDOWN_STUDIO_MCP_TOOLS,
  ...EXCEL_STUDIO_MCP_TOOLS,
  ...HTML_STUDIO_MCP_TOOLS,
  ...VISIO_STUDIO_MCP_TOOLS
];

export const LEANUI_MCP_RESOURCES: McpResourceDefinition[] = [
  {
    uri: 'leanui://guidelines',
    name: 'LeanUI Architecture, Graph & Agentic Engineering Guidelines',
    description: 'Official best-practice guidelines for organizing multi-project Solutions, folders, ViewModels, Views, Lean 4 proofs, and GenUI agent workflows.',
    mimeType: 'text/markdown'
  },
  {
    uri: 'leanui://presets',
    name: 'LeanUI Verified Presets Catalog',
    description: `Catalog of all ${Object.keys(PRESETS).length} built-in formally verified LeanUI specifications.`,
    mimeType: 'application/json'
  },
  {
    uri: 'leanui://node-kinds',
    name: 'LeanUI 246 Node Kinds & Typed Port Schemas',
    description: 'Complete list of all 246 Lean 4 Proof, ViewModel, Atomic, Data Source/Query, Testing, Shader, Design, ControlTemplate Scope, View, and Organization node kinds with port signatures.',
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
  },
  {
    uri: 'leanui://solution/active',
    name: 'Active Multi-Project LeanUI Solution JSON',
    description: 'Complete active LeanUISolution including all projects, nested folders, modules, workflows & App Flow layout.',
    mimeType: 'application/json'
  },
  {
    uri: 'leanui://solution/architecture',
    name: 'Active Solution Architecture & Reachability Report',
    description: 'Live macro architecture analysis (entry screen, reachability, orphan views, ViewModel hubs, WF002 port contracts).',
    mimeType: 'application/json'
  }
];

export const LEANUI_MCP_RESOURCE_TEMPLATES: McpResourceTemplate[] = [
  {
    uriTemplate: 'leanui://preset/{key}',
    name: 'Preset SpecGraph JSON',
    description: `Full SpecGraph JSON for any of the ${Object.keys(PRESETS).length} built-in formally verified LeanUI presets.`,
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
  },
  {
    name: 'build_full_solution_app',
    description: 'End-to-end architectural blueprint to scaffold a multi-project Solution, build Views, ViewModels, ControlTemplates, Lean 4 proofs, wire cross-module navigation/state_sync, verify reachability, and prove in Lean 4.',
    arguments: [
      { name: 'solutionName', description: 'Name of the new Solution', required: true },
      { name: 'domainBrief', description: 'Screens, ViewModels, workflows, and formal invariants required', required: true }
    ]
  },
  {
    name: 'organize_and_audit_solution',
    description: 'Audit and organize a multi-project LeanUI Solution into canonical folders, validate acyclic project references, repair WCAG/A11y diagnostics, and render interactive GenUI summary cards.',
    arguments: [
      { name: 'autoLayout', description: 'Set "true" to also apply grouped auto-layout to all modules', required: false }
    ]
  },
  {
    name: 'build_mvvm_feature',
    description: 'Fast 3-step MVVM feature workflow using macro tools: build_viewmodel -> build_view_ui -> build_proof_suite + render_genui_card(live_preview).',
    arguments: [
      { name: 'featureName', description: 'PascalCase feature name (e.g. BillingOverview)', required: true },
      { name: 'spec', description: 'State fields, actions, UI widgets, and formal invariants', required: true }
    ]
  }
];

export class LeanUIMcpServer {
  private leanProjectDir: string;
  private graph: SpecGraph;
  private solution: LeanUISolution;
  private activeModuleId: string | null = null;
  private vcsRepo: ReturnType<typeof createInitialMcpVcsRepo>;
  private changeSets: import('@leanui/core').AgentChangeSet[] = [];

  constructor(options: LeanUIMcpServerOptions = {}) {
    this.leanProjectDir = options.leanProjectDir ?? resolve(import.meta.dirname, '../../../lean');
    this.solution = createDefaultSolution();
    if (options.initialPreset) {
      this.graph = clonePreset(options.initialPreset);
    } else {
      this.graph = clonePreset('design_system');
      this.activeModuleId = 'mod_design_portal';
    }
    this.vcsRepo = createInitialMcpVcsRepo(this.graph);
  }

  public getLeanProjectDir(): string {
    return this.leanProjectDir;
  }

  public getSolution(): LeanUISolution {
    this.syncActiveGraphToSolution();
    return this.solution;
  }

  public setSolution(next: LeanUISolution): void {
    this.solution = parseAndNormalizeSolution(next);
    const startId = this.solution.activeModuleId || getAllModules(this.solution)[0]?.module.id || null;
    this.activeModuleId = startId;
    if (startId) {
      const found = findModuleInSolution(this.solution, startId);
      if (found) this.graph = cloneGraph(found.module.graph);
    }
  }

  public getActiveModuleId(): string | null {
    return this.activeModuleId;
  }

  private syncActiveGraphToSolution(): void {
    if (!this.activeModuleId) return;
    const found = findModuleInSolution(this.solution, this.activeModuleId);
    if (found) {
      found.module.graph = cloneGraph(this.graph);
      found.module.version = (found.module.version ?? 1) + 1;
    }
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
    return this.activeModuleId
      ? resolveModuleGraph(this.solution, this.activeModuleId, this.graph)
      : this.graph;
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
        if (
          (node.kind === 'app_preview' || node.kind === 'template_preview') &&
          typeof safeProps.viewportPreset === 'string' &&
          safeProps.viewportPreset !== 'custom'
        ) {
          applyPreviewViewportPreset(node, safeProps.viewportPreset as Exclude<PreviewViewportPreset, 'custom'>);
        } else if (typeof safeProps.width === 'number' || typeof safeProps.height === 'number') {
          setNodeSize(node, {
            width: typeof safeProps.width === 'number' ? safeProps.width : undefined,
            height: typeof safeProps.height === 'number' ? safeProps.height : undefined,
            sizingMode: typeof safeProps.sizingMode === 'string' ? (safeProps.sizingMode as NodeSizingMode) : 'fixed'
          });
        }
        this.syncActiveGraphToSolution();
        return toolJsonResult({ updated: true, node, effectiveSize: getEffectiveNodeSize(node) });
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
        const autoSizeNodes = Boolean(args.autoSizeNodes);
        const density =
          args.density === 'compact' || args.density === 'expanded' ? (args.density as AutoSizeDensity) : 'comfortable';
        applyLayoutMode(this.graph.nodes, this.graph.edges, mode, { autoSizeNodes, density });
        this.syncActiveGraphToSolution();
        return toolJsonResult({
          layoutMode: mode,
          autoSizeNodes,
          nodeCount: this.graph.nodes.length,
          positions: this.graph.nodes.map((n) => {
            const sz = getEffectiveNodeSize(n);
            return { id: n.id, name: n.name, kind: n.kind, x: n.x, y: n.y, width: sz.width, height: sz.height };
          })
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
        const target = String(args.target ?? 'lean');
        if (target === 'list') {
          const targets = defaultCodegenRegistry.list().map((p) => {
            const effSchema = defaultCodegenRegistry.getEffectiveOptionsSchema(p.id);
            return {
              id: p.id,
              label: p.label,
              category: p.category,
              aliases: p.aliases ?? [],
              language: p.language,
              fileExtension: p.fileExtension,
              supportsProjectZip: p.supportsProjectZip,
              supportsSolutionZip: p.supportsSolutionZip,
              supportsNativeFormalVerification: effSchema.some((o) => o.key === 'verificationMode'),
              optionsSchema: effSchema
            };
          });
          return toolJsonResult({ targetCount: targets.length, targets });
        }
        const targetGraph = this.resolveTargetGraph(args.preset);
        const targetOpts =
          args.options && typeof args.options === 'object' ? (args.options as Record<string, unknown>) : undefined;
        const wantProject = Boolean(args.project);

        if (target === 'lean' && !wantProject && !targetOpts) {
          return toolJsonResult({ target, title: targetGraph.title, code: generateLeanSpec(targetGraph, { importLeanUI: true }) });
        }
        if (target === 'lean_standalone') {
          return toolJsonResult({ target, title: targetGraph.title, code: generateLeanSpec(targetGraph, { importLeanUI: false }) });
        }
        if (target === 'html' && !wantProject && !targetOpts) {
          return toolJsonResult({ target, title: targetGraph.title, code: generateStandaloneHtml(targetGraph) });
        }
        if (target === 'tsx' && !wantProject && !targetOpts) {
          return toolJsonResult({ target, title: targetGraph.title, code: generateReactTsx(targetGraph) });
        }
        if (target === 'react_project') {
          const files = defaultCodegenRegistry.generateProject('react', targetGraph, targetOpts);
          return toolJsonResult({ target, title: targetGraph.title, fileCount: Object.keys(files).length, files });
        }
        if (target === 'uno_reactor' && !wantProject) {
          const merged: Record<string, unknown> = { mode: 'reactor', ...(targetOpts || {}) };
          return toolJsonResult({
            target,
            title: targetGraph.title,
            mode: String(merged.mode),
            language: String(merged.language || 'csharp'),
            code: defaultCodegenRegistry.generateSingle('uno_reactor', targetGraph, merged)
          });
        }
        if (target === 'uno_mvvm_xaml') {
          if (targetOpts?.language === 'vbnet') {
            const files = defaultCodegenRegistry.generateProject('uno_reactor', targetGraph, { mode: 'mvvm_xaml', ...targetOpts });
            return toolJsonResult({ target, title: targetGraph.title, mode: 'mvvm_xaml', language: 'vbnet', fileCount: Object.keys(files).length, files });
          }
          const bundle = generateUnoMvvmXamlBundle(targetGraph);
          return toolJsonResult({
            target,
            title: targetGraph.title,
            mode: 'mvvm_xaml',
            viewXaml: bundle.viewXaml,
            viewModelCs: bundle.viewModelCs,
            viewCodeBehindCs: bundle.viewCodeBehindCs
          });
        }
        if (target === 'uno_project') {
          const unoMode = args.unoMode === 'mvvm_xaml' || targetOpts?.mode === 'mvvm_xaml' ? 'mvvm_xaml' : 'reactor';
          const files = defaultCodegenRegistry.generateProject('uno_reactor', targetGraph, { ...(targetOpts || {}), mode: unoMode });
          return toolJsonResult({ target, title: targetGraph.title, mode: unoMode, fileCount: Object.keys(files).length, files });
        }
        if (target === 'uno_mvvm_project') {
          const files = defaultCodegenRegistry.generateProject('uno_reactor', targetGraph, { ...(targetOpts || {}), mode: 'mvvm_xaml' });
          return toolJsonResult({ target, title: targetGraph.title, mode: 'mvvm_xaml', fileCount: Object.keys(files).length, files });
        }
        if (target === 'ferro_rsx') {
          return toolJsonResult({ target, title: targetGraph.title, syntax: 'rsx', code: generateFerroUIRs(targetGraph, { syntax: 'rsx' }) });
        }
        if (target === 'ferro_builder') {
          return toolJsonResult({ target, title: targetGraph.title, syntax: 'builder', code: generateFerroUIRs(targetGraph, { syntax: 'builder' }) });
        }
        if (target === 'ferro_mvvm_xaml') {
          const bundle = generateFerroUIMvvmXamlBundle(targetGraph);
          return toolJsonResult({
            target,
            title: targetGraph.title,
            syntax: 'mvvm_xaml',
            viewXaml: bundle.viewXaml,
            viewModelRs: bundle.viewModelRs,
            viewRs: bundle.viewRs
          });
        }
        if (target === 'ferro_project') {
          const syntax = args.syntax === 'builder' ? 'builder' : args.syntax === 'mvvm_xaml' ? 'mvvm_xaml' : 'rsx';
          const files = defaultCodegenRegistry.generateProject('ferroui', targetGraph, { ...(targetOpts || {}), syntax });
          return toolJsonResult({ target, title: targetGraph.title, syntax, fileCount: Object.keys(files).length, files });
        }
        if (target === 'ferro_mvvm_project') {
          const files = defaultCodegenRegistry.generateProject('ferroui', targetGraph, { ...(targetOpts || {}), syntax: 'mvvm_xaml' });
          return toolJsonResult({ target, title: targetGraph.title, syntax: 'mvvm_xaml', fileCount: Object.keys(files).length, files });
        }
        if (target === 'svg') {
          const mode = (typeof args.mode === 'string' ? args.mode : 'graph') as DiagramExportMode;
          const stateCapture = (typeof args.stateCapture === 'string' ? args.stateCapture : 'clean') as DiagramStateCapture;
          const theme: DiagramTheme = args.theme === 'dark' ? 'dark' : 'light';
          const rendered = renderDiagramSvg(targetGraph, {
            mode,
            stateCapture,
            theme,
            autoAnnotate: Boolean(args.autoAnnotate),
            solution: this.solution
          });
          return toolJsonResult({
            target,
            title: targetGraph.title,
            mode: rendered.mode,
            width: rendered.width,
            height: rendered.height,
            code: rendered.svg
          });
        }
        if (defaultCodegenRegistry.has(target)) {
          const plugin = defaultCodegenRegistry.require(target);
          const mergedOpts = { ...defaultCodegenRegistry.getDefaultOptions(plugin.id), ...(targetOpts || {}) };
          if (wantProject) {
            const files = defaultCodegenRegistry.generateProject(plugin.id, targetGraph, mergedOpts);
            return toolJsonResult({
              target: plugin.id,
              label: plugin.label,
              title: targetGraph.title,
              options: mergedOpts,
              fileCount: Object.keys(files).length,
              files
            });
          }
          const code = defaultCodegenRegistry.generateSingle(plugin.id, targetGraph, mergedOpts);
          const fileName = plugin.getFileName(targetGraph, mergedOpts);
          return toolJsonResult({
            target: plugin.id,
            label: plugin.label,
            title: targetGraph.title,
            fileName,
            language: plugin.language,
            options: mergedOpts,
            code
          });
        }
        return toolJsonResult({ error: `Unsupported target '${target}'. Pass target="list" to inspect all ${defaultCodegenRegistry.listIds().length} targets.` }, true);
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

      // =========================================================================
      // FULL-IDE PARITY TOOLS (29..40)
      // =========================================================================
      case 'get_solution_overview': {
        this.syncActiveGraphToSolution();
        const ver = verifySolution(this.solution);
        const arch = analyzeSolutionArchitecture(this.solution);
        return toolJsonResult({
          id: this.solution.id,
          name: this.solution.name,
          description: this.solution.description,
          version: this.solution.version,
          entryModuleId: arch.entryModuleId,
          activeModuleId: this.activeModuleId ?? this.solution.activeModuleId,
          projectCount: this.solution.projects.length,
          totalModuleCount: ver.totalModuleCount,
          errorCount: ver.errorCount,
          warningCount: ver.warningCount,
          projects: this.solution.projects.map((p) => ({
            id: p.id,
            name: p.name,
            namespace: p.namespace,
            color: p.color,
            references: p.references,
            folders: getProjectFolders(p),
            modules: p.modules.map((m) => ({
              id: m.id,
              name: m.name,
              kind: m.kind,
              folder: m.folder,
              nodeCount: m.graph.nodes.length,
              edgeCount: m.graph.edges.length,
              errors: ver.moduleResults.get(m.id)?.errorCount ?? 0
            }))
          })),
          workflows: this.solution.workflows,
          architecture: {
            reachableCount: arch.reachableModuleIds.length,
            unreachableViewIds: arch.unreachableViewIds,
            brokenPortCount: arch.brokenPortLinks.length
          }
        });
      }

      case 'get_active_solution': {
        this.syncActiveGraphToSolution();
        return toolJsonResult({
          solution: this.solution,
          activeModuleId: this.activeModuleId
        });
      }

      case 'set_active_solution': {
        const parsed = parseAndNormalizeSolution(args.solution);
        this.setSolution(parsed);
        const ver = verifySolution(this.solution);
        return toolJsonResult({
          updated: true,
          solutionName: this.solution.name,
          projectCount: this.solution.projects.length,
          moduleCount: ver.totalModuleCount,
          activeModuleId: this.activeModuleId,
          errorCount: ver.errorCount
        });
      }

      case 'select_module': {
        const ref = String(args.moduleId ?? '').trim();
        this.syncActiveGraphToSolution();
        const all = getAllModules(this.solution);
        const target = all.find((x) => x.module.id === ref || x.module.name === ref);
        if (!target) {
          return toolJsonResult({ error: `Module '${ref}' not found in active Solution '${this.solution.name}'` }, true);
        }
        this.activeModuleId = target.module.id;
        this.solution.activeModuleId = target.module.id;
        this.graph = cloneGraph(target.module.graph);
        const ver = verifyGraph(this.resolveTargetGraph());
        return toolJsonResult({
          selected: {
            projectId: target.project.id,
            projectName: target.project.name,
            moduleId: target.module.id,
            moduleName: target.module.name,
            kind: target.module.kind,
            folder: target.module.folder,
            nodeCount: this.graph.nodes.length,
            edgeCount: this.graph.edges.length
          },
          errorCount: ver.errorCount,
          warningCount: ver.warningCount
        });
      }

      case 'manage_solution_items': {
        this.syncActiveGraphToSolution();
        const op = String(args.action ?? '');
        if (op === 'rename_solution') {
          const next = renameSolution(this.solution, String(args.name ?? ''));
          return toolJsonResult({ renamed: true, solutionName: next });
        }
        if (op === 'rename_project') {
          const ok = renameProject(
            this.solution,
            String(args.projectId ?? ''),
            String(args.name ?? ''),
            typeof args.namespace === 'string' ? args.namespace : undefined
          );
          return toolJsonResult({ ok }, !ok);
        }
        if (op === 'delete_project') {
          const ok = deleteProjectFromSolution(this.solution, String(args.projectId ?? ''));
          return toolJsonResult({ ok, projectCount: this.solution.projects.length }, !ok);
        }
        if (op === 'rename_folder') {
          const res = renameFolderInProject(
            this.solution,
            String(args.projectId ?? ''),
            String(args.folder ?? ''),
            String(args.newFolder ?? '')
          );
          return toolJsonResult({ renamed: Boolean(res), folder: res }, !res);
        }
        if (op === 'delete_folder') {
          const res = deleteFolderInProject(this.solution, String(args.projectId ?? ''), String(args.folder ?? ''));
          return toolJsonResult(res, !res.deleted);
        }
        if (op === 'rename_module') {
          const mod = renameModuleInSolution(this.solution, String(args.moduleId ?? ''), String(args.name ?? ''));
          if (mod && this.activeModuleId === mod.id) this.graph.title = mod.name;
          return toolJsonResult({ ok: Boolean(mod), moduleName: mod?.name }, !mod);
        }
        if (op === 'duplicate_module') {
          const dup = duplicateModuleInSolution(this.solution, String(args.moduleId ?? ''));
          return toolJsonResult(
            dup ? { duplicated: true, id: dup.id, name: dup.name, folder: dup.folder } : { error: 'Module not found' },
            !dup
          );
        }
        if (op === 'move_module') {
          const ok = moveModuleToFolder(
            this.solution,
            String(args.moduleId ?? ''),
            String(args.targetProjectId ?? args.projectId ?? ''),
            String(args.folder ?? 'Views')
          );
          return toolJsonResult({ moved: ok }, !ok);
        }
        if (op === 'delete_module') {
          const ok = deleteModuleFromSolution(this.solution, String(args.moduleId ?? ''));
          return toolJsonResult({ deleted: ok, moduleCount: getAllModules(this.solution).length }, !ok);
        }
        if (op === 'set_entry_module') {
          const modId = String(args.moduleId ?? '');
          const found = findModuleInSolution(this.solution, modId);
          if (!found) return toolJsonResult({ error: `Module '${modId}' not found` }, true);
          this.solution.entryModuleId = found.module.id;
          return toolJsonResult({ entryModuleId: found.module.id, moduleName: found.module.name });
        }
        return toolJsonResult({ error: `Unknown manage_solution_items action '${op}'` }, true);
      }

      case 'build_solution_targets': {
        this.syncActiveGraphToSolution();
        const targets = Array.isArray(args.targets) && args.targets.length > 0 ? args.targets.map(String) : ['lean', 'lakefile'];
        const filterProjId = typeof args.projectId === 'string' && args.projectId.trim() ? args.projectId.trim() : null;
        const filterModId = typeof args.moduleId === 'string' && args.moduleId.trim() ? args.moduleId.trim() : null;
        const includeCode = Boolean(args.includeCode);

        const slnVer = verifySolution(this.solution);
        const scopedMods = getAllModules(this.solution).filter(
          ({ project, module }) =>
            (!filterProjId || project.id === filterProjId) && (!filterModId || module.id === filterModId)
        );

        const files: Array<{ path: string; target: string; bytes: number; content?: string }> = [];
        const addArtifact = (path: string, target: string, content: string) => {
          files.push({
            path,
            target,
            bytes: Buffer.byteLength(content, 'utf8'),
            ...(includeCode ? { content } : {})
          });
        };

        if (targets.includes('lakefile')) {
          addArtifact('lakefile.lean', 'lakefile', generateSolutionLakefile(this.solution));
          addArtifact(
            `${sanitizeIdent(this.solution.name, 'Solution')}.lean`,
            'lean',
            generateSolutionLeanIndex(this.solution)
          );
        }
        for (const { project, module } of scopedMods) {
          const ns = sanitizeIdent(project.namespace || project.name, 'Project');
          const mn = sanitizeIdent(module.name, 'Module');
          const graph = resolveModuleGraph(this.solution, module.id, module.graph);
          if (targets.includes('lean')) {
            addArtifact(`${ns}/${mn}.lean`, 'lean', generateLeanSpec(graph, { importLeanUI: true }));
          }
          if (targets.includes('html')) {
            addArtifact(`html/${ns}/${mn}.html`, 'html', generateStandaloneHtml(graph));
          }
          if (targets.includes('tsx')) {
            addArtifact(`tsx/${ns}/${mn}.tsx`, 'tsx', generateReactTsx(graph));
          }
          if (targets.includes('uno_reactor')) {
            addArtifact(`uno/${ns}/${mn}Component.cs`, 'uno_reactor', generateUnoReactorCs(graph));
          }
          if (targets.includes('uno_mvvm_xaml')) {
            const b = generateUnoMvvmXamlBundle(graph);
            addArtifact(`uno-mvvm/${ns}/Views/${mn}Page.xaml`, 'uno_mvvm_xaml', b.viewXaml);
            addArtifact(`uno-mvvm/${ns}/ViewModels/${mn}ViewModel.cs`, 'uno_mvvm_xaml', b.viewModelCs);
            addArtifact(`uno-mvvm/${ns}/Views/${mn}Page.xaml.cs`, 'uno_mvvm_xaml', b.viewCodeBehindCs);
          }
          if (targets.includes('ferro_rsx')) {
            addArtifact(`ferro/${ns}/${mn}.rs`, 'ferro_rsx', generateFerroUIRs(graph, { syntax: 'rsx' }));
          }
          if (targets.includes('ferro_builder')) {
            addArtifact(`ferro-builder/${ns}/${mn}.rs`, 'ferro_builder', generateFerroUIRs(graph, { syntax: 'builder' }));
          }
          if (targets.includes('ferro_mvvm_xaml')) {
            const b = generateFerroUIMvvmXamlBundle(graph);
            addArtifact(`ferro-mvvm/${ns}/views/${mn}View.xaml`, 'ferro_mvvm_xaml', b.viewXaml);
            addArtifact(`ferro-mvvm/${ns}/view_models/${b.modSnake}_view_model.rs`, 'ferro_mvvm_xaml', b.viewModelRs);
            addArtifact(`ferro-mvvm/${ns}/views/${b.modSnake}_view.rs`, 'ferro_mvvm_xaml', b.viewRs);
          }
        }
        if (targets.includes('prototype')) {
          addArtifact(
            `${sanitizeIdent(this.solution.name, 'Solution')}-prototype.html`,
            'prototype',
            generatePrototypeHtml(this.solution, this.solution.entryModuleId || this.solution.activeModuleId)
          );
        }
        const legacyHandled = new Set([
          'lakefile',
          'lean',
          'html',
          'tsx',
          'uno_reactor',
          'uno_mvvm_xaml',
          'ferro_rsx',
          'ferro_builder',
          'ferro_mvvm_xaml',
          'prototype'
        ]);
        const targetOptionsMap =
          args.targetOptions && typeof args.targetOptions === 'object'
            ? (args.targetOptions as Record<string, Record<string, unknown>>)
            : {};
        for (const t of targets) {
          if (legacyHandled.has(t)) continue;
          if (!defaultCodegenRegistry.has(t)) continue;
          const plugin = defaultCodegenRegistry.require(t);
          const tOpts = { ...defaultCodegenRegistry.getDefaultOptions(plugin.id), ...(targetOptionsMap[plugin.id] || targetOptionsMap[t] || {}) };
          const slnFiles = defaultCodegenRegistry.generateSolutionProject(plugin.id, this.solution, tOpts);
          for (const [relPath, content] of Object.entries(slnFiles)) {
            addArtifact(`${plugin.id}/${relPath}`, plugin.id, content);
          }
        }

        return toolJsonResult({
          solutionName: this.solution.name,
          ok: slnVer.errorCount === 0,
          verifiedModuleCount: slnVer.verifiedModuleCount,
          totalModuleCount: slnVer.totalModuleCount,
          errorCount: slnVer.errorCount,
          warningCount: slnVer.warningCount,
          fileCount: files.length,
          totalBytes: files.reduce((s, f) => s + f.bytes, 0),
          files
        });
      }

      case 'edit_graph_batch': {
        if (typeof args.moduleId === 'string' && args.moduleId.trim()) {
          const sel = findModuleInSolution(this.solution, args.moduleId.trim());
          if (!sel) return toolJsonResult({ error: `Module '${args.moduleId}' not found` }, true);
          this.syncActiveGraphToSolution();
          this.activeModuleId = sel.module.id;
          this.graph = cloneGraph(sel.module.graph);
        }

        const aliasMap = new Map<string, string>();
        const createdIds: string[] = [];
        const addList = Array.isArray(args.addNodes) ? (args.addNodes as Array<Record<string, unknown>>) : [];
        for (const spec of addList) {
          const kind = String(spec.kind ?? '') as NodeKind;
          if (!ALL_NODE_KINDS.includes(kind)) {
            return toolJsonResult({ error: `Invalid node kind '${kind}' in edit_graph_batch` }, true);
          }
          const x = typeof spec.x === 'number' ? spec.x : 80 + this.graph.nodes.length * 40;
          const y = typeof spec.y === 'number' ? spec.y : 80 + (this.graph.nodes.length % 5) * 140;
          const node = createDefaultNode(kind, this.graph.nodes.length + 1, x, y);
          if (typeof spec.name === 'string' && spec.name.trim()) node.name = spec.name.trim();
          if (spec.props && typeof spec.props === 'object') {
            Object.assign(node, spec.props as Record<string, unknown>);
          }
          this.graph.nodes.push(node);
          createdIds.push(node.id);
          if (typeof spec.tempId === 'string' && spec.tempId.trim()) {
            aliasMap.set(spec.tempId.trim(), node.id);
          }
        }

        const resolveId = (raw: string) => aliasMap.get(raw) ?? raw;

        const updateList = Array.isArray(args.updateNodes) ? (args.updateNodes as Array<Record<string, unknown>>) : [];
        let updatedCount = 0;
        for (const u of updateList) {
          const target = getNodeById(this.graph.nodes, resolveId(String(u.nodeId ?? '')));
          if (target && u.props && typeof u.props === 'object') {
            Object.assign(target, u.props as Record<string, unknown>);
            updatedCount++;
          }
        }

        const delNodeIds = new Set(
          (Array.isArray(args.deleteNodeIds) ? args.deleteNodeIds : []).map((x) => resolveId(String(x)))
        );
        if (delNodeIds.size > 0) {
          this.graph.nodes = this.graph.nodes.filter((n) => !delNodeIds.has(n.id));
          this.graph.edges = this.graph.edges.filter((e) => !delNodeIds.has(e.fromNode) && !delNodeIds.has(e.toNode));
        }

        const delEdgeIds = new Set((Array.isArray(args.deleteEdgeIds) ? args.deleteEdgeIds : []).map(String));
        if (delEdgeIds.size > 0) {
          this.graph.edges = this.graph.edges.filter((e) => !delEdgeIds.has(e.id));
        }

        const connectList = Array.isArray(args.connect) ? (args.connect as Array<Record<string, unknown>>) : [];
        const createdEdges: string[] = [];
        const skippedEdges: Array<{ reason: string; spec: Record<string, unknown> }> = [];
        for (const c of connectList) {
          const fromNode = resolveId(String(c.fromNode ?? ''));
          const fromPort = String(c.fromPort ?? '');
          const toNode = resolveId(String(c.toNode ?? ''));
          const toPort = String(c.toPort ?? '');
          const src = getNodeById(this.graph.nodes, fromNode);
          const dst = getNodeById(this.graph.nodes, toNode);
          const outDef = findPortDef(src, fromPort, 'out');
          const inDef = findPortDef(dst, toPort, 'in');
          if (!src || !dst || !outDef || !inDef || !isPortCompatible(outDef, inDef)) {
            skippedEdges.push({ reason: `Incompatible or missing ports (${fromNode}.${fromPort} -> ${toNode}.${toPort})`, spec: c });
            continue;
          }
          const edge = { id: uid('e'), fromNode, fromPort, toNode, toPort };
          this.graph.edges.push(edge);
          createdEdges.push(edge.id);
        }

        if (typeof args.autoLayout === 'string') {
          applyLayoutMode(this.graph.nodes, this.graph.edges, args.autoLayout as LayoutMode);
        }

        this.syncActiveGraphToSolution();
        const ver = verifyGraph(this.resolveTargetGraph());
        return toolJsonResult({
          title: this.graph.title,
          createdNodeIds: createdIds,
          aliasMap: Object.fromEntries(aliasMap.entries()),
          updatedCount,
          createdEdgeIds: createdEdges,
          skippedEdges,
          nodeCount: this.graph.nodes.length,
          edgeCount: this.graph.edges.length,
          errorCount: ver.errorCount,
          warningCount: ver.warningCount,
          diagnostics: ver.diagnostics.filter((d) => d.severity !== 'info').slice(0, 20)
        });
      }

      case 'manage_subprogram_or_group': {
        const op = String(args.action ?? '');
        const ids = new Set((Array.isArray(args.nodeIds) ? args.nodeIds : []).map(String));
        if (op === 'list_templates') {
          return toolJsonResult({
            templates: COMPONENT_TEMPLATES.map((t) => ({
              id: t.id,
              name: t.name,
              category: t.category,
              description: t.description,
              nodeCount: t.nodes.length
            }))
          });
        }
        if (op === 'group') {
          const grp = createGroupForSelection(this.graph.nodes, ids, typeof args.name === 'string' ? args.name : 'Group');
          if (!grp) return toolJsonResult({ error: 'Select at least 1 valid nodeId to group' }, true);
          this.graph.nodes.push(grp);
          this.syncActiveGraphToSolution();
          return toolJsonResult({ grouped: true, groupId: grp.id, name: grp.name });
        }
        if (op === 'extract_subprogram') {
          const extracted = extractSelectionToSubProgram(this.graph, ids, typeof args.name === 'string' ? args.name : 'SubModule');
          if (!extracted) return toolJsonResult({ error: 'Select at least 1 valid nodeId to extract' }, true);
          this.graph.nodes = [...extracted.remainingNodes, extracted.subProgram];
          this.graph.edges = extracted.remainingEdges;
          this.syncActiveGraphToSolution();
          return toolJsonResult({
            extracted: true,
            subProgramId: extracted.subProgram.id,
            name: extracted.subProgram.name
          });
        }
        if (op === 'insert_template') {
          const tpl = COMPONENT_TEMPLATES.find((t) => t.id === String(args.templateId ?? ''));
          if (!tpl) return toolJsonResult({ error: `Template '${args.templateId}' not found` }, true);
          const inserted = instantiateTemplate(
            tpl,
            typeof args.x === 'number' ? args.x : 120,
            typeof args.y === 'number' ? args.y : 120,
            this.graph.nodes
          );
          this.graph.nodes.push(...inserted.nodes);
          this.graph.edges.push(...inserted.edges);
          this.syncActiveGraphToSolution();
          return toolJsonResult({
            inserted: true,
            templateId: tpl.id,
            addedNodeIds: inserted.nodes.map((n) => n.id),
            addedEdgeCount: inserted.edges.length
          });
        }
        if (op === 'align') {
          const count = alignNodes(this.graph.nodes, ids, (String(args.alignment ?? 'left') as AlignmentKind));
          this.syncActiveGraphToSolution();
          return toolJsonResult({ alignedCount: count });
        }
        if (op === 'distribute') {
          const count = distributeNodes(this.graph.nodes, ids, String(args.axis ?? 'horizontal') === 'vertical' ? 'vertical' : 'horizontal');
          this.syncActiveGraphToSolution();
          return toolJsonResult({ distributedCount: count });
        }
        if (op === 'splice_reroute') {
          const res = spliceRerouteOnEdge(
            this.graph,
            String(args.edgeId ?? ''),
            typeof args.x === 'number' ? args.x : 240,
            typeof args.y === 'number' ? args.y : 160
          );
          this.syncActiveGraphToSolution();
          return toolJsonResult({ spliced: Boolean(res), rerouteId: res?.id }, !res);
        }
        if (op === 'split_portals') {
          const res = splitEdgeWithPortals(
            this.graph,
            String(args.edgeId ?? ''),
            typeof args.x === 'number' ? args.x : 240,
            typeof args.y === 'number' ? args.y : 160
          );
          this.syncActiveGraphToSolution();
          return toolJsonResult(
            res ? { split: true, portalOutId: res.sendNode.id, portalInId: res.recvNode.id } : { error: 'Edge not found' },
            !res
          );
        }
        if (op === 'auto_size_all' || op === 'auto_size_selected') {
          const density =
            args.density === 'compact' || args.density === 'expanded' ? (args.density as AutoSizeDensity) : 'comfortable';
          const targetSet = op === 'auto_size_selected' && ids.size > 0 ? ids : null;
          const updatedCount = applyAutoSizeToNodes(this.graph.nodes, targetSet, {
            density,
            resolveOverlaps: args.resolveOverlaps !== false && op === 'auto_size_all',
            respectLock: true
          });
          this.syncActiveGraphToSolution();
          return toolJsonResult({ action: op, density, updatedCount });
        }
        if (op === 'reset_sizes') {
          const resetCount = resetNodeSizes(this.graph.nodes, ids.size > 0 ? ids : null);
          this.syncActiveGraphToSolution();
          return toolJsonResult({ action: op, resetCount });
        }
        if (op === 'match_width' || op === 'match_height' || op === 'match_size') {
          const axis = op === 'match_width' ? 'width' : op === 'match_height' ? 'height' : 'both';
          const strategy =
            args.strategy === 'min' || args.strategy === 'average' || args.strategy === 'first'
              ? args.strategy
              : 'max';
          const matchedCount = matchNodeSizes(this.graph.nodes, ids, axis, strategy);
          this.syncActiveGraphToSolution();
          return toolJsonResult({ action: op, axis, strategy, matchedCount });
        }
        if (op === 'auto_fit_groups') {
          autoFitGroupFrames(this.graph.nodes);
          this.syncActiveGraphToSolution();
          return toolJsonResult({ action: op, fitted: true });
        }
        if (op === 'apply_preview_preset') {
          const preset = String(args.viewportPreset ?? 'desktop') as Exclude<PreviewViewportPreset, 'custom'>;
          let count = 0;
          for (const n of this.graph.nodes) {
            if (ids.size > 0 && !ids.has(n.id)) continue;
            if (n.kind === 'app_preview' || n.kind === 'template_preview') {
              applyPreviewViewportPreset(n, preset);
              count++;
            }
          }
          this.syncActiveGraphToSolution();
          return toolJsonResult({ action: op, viewportPreset: preset, updatedCount: count });
        }
        return toolJsonResult({ error: `Unknown manage_subprogram_or_group action '${op}'` }, true);
      }

      case 'manage_design_system': {
        const op = String(args.action ?? 'audit');
        if (op === 'upsert_style') {
          const tokName = String(args.tokenName ?? args.name ?? 'BrandSurface');
          let node = getNodesByKind(this.graph.nodes, 'style').find((s) => s.tokenName === tokName || s.name === tokName);
          if (!node) {
            node = createDefaultNode('style', this.graph.nodes.length + 1, 80, 320) as StyleTokenNode;
            this.graph.nodes.push(node);
          }
          node.name = String(args.name ?? tokName);
          node.tokenName = tokName;
          if (typeof args.extendsToken === 'string') node.extendsToken = args.extendsToken || undefined;
          if (typeof args.bgHex === 'string') node.bgHex = args.bgHex;
          if (typeof args.fgHex === 'string') node.fgHex = args.fgHex;
          if (typeof args.accentHex === 'string') node.accentHex = args.accentHex;
          if (typeof args.borderHex === 'string') node.borderHex = args.borderHex;
          if (typeof args.minContrastX10 === 'number') node.minContrastX10 = args.minContrastX10;
          this.syncActiveGraphToSolution();
          const ratioX10 = computeWcagContrastX10(node.fgHex || '#f8fafc', node.bgHex || '#0f172a');
          const ver = verifyGraph(this.graph);
          return toolJsonResult({
            style: node,
            contrastRatio: formatContrastRatio(ratioX10),
            passesAA: ratioX10 >= 45,
            passesAAA: ratioX10 >= 70,
            styleDiagnostics: ver.diagnostics.filter((d) => d.code.startsWith('STYLE'))
          });
        }
        if (op === 'upsert_resource') {
          const resName = String(args.name ?? 'AppResources');
          let node = getNodesByKind(this.graph.nodes, 'resource').find((r) => r.name === resName);
          if (!node) {
            node = createDefaultNode('resource', this.graph.nodes.length + 1, 80, 480) as ResourceBundleNode;
            this.graph.nodes.push(node);
          }
          node.name = resName;
          if (Array.isArray(args.locales)) node.locales = args.locales.map(String);
          if (Array.isArray(args.entries)) node.entries = args.entries as ResourceEntry[];
          if (Array.isArray(args.tokens)) node.tokens = args.tokens as ResourceToken[];
          this.syncActiveGraphToSolution();
          const ver = verifyGraph(this.graph);
          return toolJsonResult({
            resource: node,
            resourceDiagnostics: ver.diagnostics.filter((d) => d.code.startsWith('RES'))
          });
        }
        const ver = verifyGraph(this.graph);
        return toolJsonResult({
          styles: getNodesByKind(this.graph.nodes, 'style').map((s) => ({
            id: s.id,
            tokenName: s.tokenName,
            extendsToken: s.extendsToken,
            contrast: formatContrastRatio(computeWcagContrastX10(s.fgHex, s.bgHex))
          })),
          resources: getNodesByKind(this.graph.nodes, 'resource').map((r) => ({
            id: r.id,
            name: r.name,
            locales: r.locales,
            entryCount: r.entries.length,
            tokenCount: (r.tokens ?? []).length
          })),
          diagnostics: ver.diagnostics.filter((d) => d.code.startsWith('STYLE') || d.code.startsWith('RES'))
        });
      }

      case 'manage_control_template': {
        const op = String(args.action ?? 'create');
        if (op === 'create') {
          const tpl = createDefaultNode('control_template', this.graph.nodes.length + 1, 280, 220) as ControlTemplateNode;
          const nm = String(args.name ?? tpl.templateName);
          tpl.name = nm;
          tpl.templateName = nm;
          if (typeof args.targetKind === 'string') tpl.targetKind = args.targetKind as ControlTemplateNode['targetKind'];
          if (typeof args.rootContainer === 'string') tpl.rootContainer = args.rootContainer as ControlTemplateRootContainer;
          if (Array.isArray(args.props)) tpl.props = args.props as TemplatePropDef[];
          if (Array.isArray(args.parts)) tpl.parts = args.parts as ControlTemplatePart[];
          if (Array.isArray(args.stateTriggers)) tpl.stateTriggers = args.stateTriggers as ControlTemplateStateTrigger[];
          if (Array.isArray(args.events)) tpl.events = args.events.map(String);
          this.graph.nodes.push(tpl);
          this.syncActiveGraphToSolution();
          const ver = verifyGraph(this.graph);
          return toolJsonResult({
            created: true,
            template: tpl,
            diagnostics: ver.diagnostics.filter((d) => d.code.startsWith('TPL'))
          });
        }
        const ref = String(args.templateId ?? args.name ?? '');
        const tpl = getNodesByKind(this.graph.nodes, 'control_template').find(
          (t) => t.id === ref || t.name === ref || t.templateName === ref
        );
        if (!tpl) return toolJsonResult({ error: `ControlTemplate '${ref}' not found` }, true);
        if (op === 'update') {
          if (typeof args.rootContainer === 'string') tpl.rootContainer = args.rootContainer as ControlTemplateRootContainer;
          if (typeof args.targetKind === 'string') tpl.targetKind = args.targetKind as ControlTemplateNode['targetKind'];
          if (Array.isArray(args.props)) tpl.props = args.props as TemplatePropDef[];
          if (Array.isArray(args.parts)) tpl.parts = args.parts as ControlTemplatePart[];
          if (Array.isArray(args.stateTriggers)) tpl.stateTriggers = args.stateTriggers as ControlTemplateStateTrigger[];
          if (Array.isArray(args.events)) tpl.events = args.events.map(String);
        } else if (op === 'add_prop' && args.prop && typeof args.prop === 'object') {
          tpl.props.push(args.prop as TemplatePropDef);
        } else if (op === 'add_part' && args.part && typeof args.part === 'object') {
          tpl.parts.push(args.part as ControlTemplatePart);
        } else if (op === 'add_trigger' && args.trigger && typeof args.trigger === 'object') {
          if (!tpl.stateTriggers) tpl.stateTriggers = [];
          tpl.stateTriggers.push(args.trigger as ControlTemplateStateTrigger);
        }
        this.syncActiveGraphToSolution();
        const ver = verifyGraph(this.graph);
        return toolJsonResult({
          updated: true,
          templateId: tpl.id,
          name: tpl.templateName,
          propCount: tpl.props.length,
          partCount: tpl.parts.length,
          diagnostics: ver.diagnostics.filter((d) => d.code.startsWith('TPL'))
        });
      }

      case 'manage_lean_proof_nodes': {
        const kind = String(args.kind ?? 'lean_theorem') as 'lean_type' | 'lean_def' | 'lean_theorem' | 'lean_tactic';
        const existing =
          typeof args.nodeId === 'string' && args.nodeId.trim()
            ? getNodeById(this.graph.nodes, args.nodeId.trim())
            : this.graph.nodes.find((n) => n.kind === kind && n.name === String(args.name ?? ''));
        const node = (existing ?? createDefaultNode(kind, this.graph.nodes.length + 1, 60, 60)) as
          | LeanTypeNode
          | LeanDefNode
          | LeanTheoremNode
          | LeanTacticNode;
        if (!existing) this.graph.nodes.push(node);

        node.name = String(args.name ?? node.name);
        if (typeof args.declKind === 'string') (node as { declKind?: string }).declKind = args.declKind;
        if (typeof args.params === 'string' && 'params' in node) node.params = args.params;
        if (typeof args.returnType === 'string' && 'returnType' in node) node.returnType = args.returnType;
        if (typeof args.statement === 'string' && 'statement' in node) node.statement = args.statement;
        if (typeof args.tactics === 'string' && 'tactics' in node) node.tactics = args.tactics;
        if (typeof args.body === 'string' && 'body' in node) node.body = args.body;
        if (typeof args.appExpr === 'string' && 'appExpr' in node) node.appExpr = args.appExpr;
        if (Array.isArray(args.customImports) && 'customImports' in node) {
          node.customImports = args.customImports.map(String);
        }

        this.syncActiveGraphToSolution();
        const ver = verifyGraph(this.graph);
        let leanCheck: unknown = undefined;
        if (args.verifyWithLean) {
          const code = generateLeanSpec(this.graph, { importLeanUI: true });
          leanCheck = await verifyLeanCode(code, { leanProjectDir: this.leanProjectDir });
        }
        return toolJsonResult({
          node,
          staticOk: ver.errorCount === 0,
          staticErrors: ver.errorCount,
          ...(leanCheck ? { leanCheck } : {})
        });
      }

      case 'run_debugger_session': {
        const target = this.resolveTargetGraph(args.preset);
        const actions = Array.isArray(args.actions) ? args.actions.map(String) : [];
        const watches = Array.isArray(args.watches) ? args.watches.map(String) : [];
        const bpList = Array.isArray(args.breakpoints)
          ? (args.breakpoints as Array<{ nodeId: string; condition?: string }>)
          : [];
        const breakOnViolation = Boolean(args.breakOnViolation);

        const schemas = getCollectionSchemas(target.nodes);
        const customFuncs = getLeanDefFunctions(target.nodes);
        const invariants = getNodesByKind(target.nodes, 'invariant');
        const actionNodes = getNodesByKind(target.nodes, 'action');

        let curState = computeInitialStateMap(target);
        const evalWatchMap = (env: RuntimeStateMap) => {
          const out: Record<string, unknown> = {};
          for (const expr of watches) {
            try {
              out[expr] = ExprEngine.evaluate(ExprEngine.parse(expr), env, schemas, customFuncs);
            } catch (err) {
              out[expr] = `Error: ${err instanceof Error ? err.message : String(err)}`;
            }
          }
          return out;
        };

        const checkInvs = (env: RuntimeStateMap) =>
          invariants.every((inv) => {
            try {
              return Boolean(ExprEngine.evaluate(ExprEngine.parse(inv.expr), env, schemas, customFuncs));
            } catch {
              return false;
            }
          });

        const initEnv = evaluateFullEnv(target, curState);
        const frames: RecordedTraceFrame[] = [
          { step: 0, action: 'init', state: { ...initEnv }, allInvariantsHold: checkInvs(initEnv) }
        ];
        const hits: Array<{ step: number; reason: string; nodeId?: string }> = [];
        const stepWatches: Array<{ step: number; action: string; watches: Record<string, unknown>; allInvariantsHold: boolean }> = [
          { step: 0, action: 'init', watches: evalWatchMap(initEnv), allInvariantsHold: frames[0].allInvariantsHold }
        ];

        for (let i = 0; i < actions.length; i++) {
          const actName = actions[i];
          const act = actionNodes.find((a) => a.name === actName || a.id === actName);
          if (act) curState = applyActionToState(target, act, curState);
          const env = evaluateFullEnv(target, curState);
          const ok = checkInvs(env);
          frames.push({ step: i + 1, action: `dispatch Action.${actName}`, state: { ...env }, allInvariantsHold: ok });
          stepWatches.push({ step: i + 1, action: actName, watches: evalWatchMap(env), allInvariantsHold: ok });

          if (breakOnViolation && !ok) {
            hits.push({ step: i + 1, reason: 'Invariant violation' });
          }
          for (const bp of bpList) {
            if (act && bp.nodeId === act.id) {
              let condOk = true;
              if (bp.condition && bp.condition.trim()) {
                try {
                  condOk = Boolean(ExprEngine.evaluate(ExprEngine.parse(bp.condition), env, schemas, customFuncs));
                } catch {
                  condOk = false;
                }
              }
              if (condOk) hits.push({ step: i + 1, reason: bp.condition ? `Breakpoint (${bp.condition})` : 'Breakpoint', nodeId: bp.nodeId });
            }
          }
        }

        const testTarget =
          args.exportTestTarget === 'node' || args.exportTestTarget === 'playwright'
            ? (args.exportTestTarget as TraceTestTarget)
            : null;
        const exportedTestCode = testTarget ? generateTraceTestSuite(target, frames, testTarget) : undefined;

        return toolJsonResult({
          title: target.title,
          totalSteps: actions.length,
          allInvariantsHold: frames.every((f) => f.allInvariantsHold),
          breakpointHits: hits,
          finalState: frames[frames.length - 1].state,
          stepWatches,
          ...(exportedTestCode ? { exportedTestTarget: testTarget, exportedTestCode } : {})
        });
      }

      case 'list_ide_capabilities': {
        return toolJsonResult({
          protocolVersion: MCP_PROTOCOL_VERSION,
          toolCount: LEANUI_MCP_TOOLS.length,
          tools: LEANUI_MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
          nodeKindCount: ALL_NODE_KINDS.length,
          presetCount: PRESET_LIST.length,
          solutionTemplates: SOLUTION_TEMPLATES.map((t) => t.id),
          projectTemplates: PROJECT_TEMPLATES.map((t) => t.id),
          moduleTemplates: MODULE_TEMPLATES.map((t) => ({ id: t.id, kind: t.kind, category: t.category })),
          dataProviders: Object.keys(DATA_PROVIDER_META),
          layoutModes: ['layered', 'hierarchical', 'grouped', 'tree', 'grid'],
          appFlowLayouts: ['layered', 'swimlanes', 'clusters']
        });
      }

      default: {
        const extra = await handleExtraMcpTool(name, args, {
          allNodeKinds: ALL_NODE_KINDS,
          leanProjectDir: this.leanProjectDir,
          getGraph: () => this.graph,
          setGraph: (g) => {
            this.graph = g;
          },
          getSolution: () => this.solution,
          getActiveModuleId: () => this.activeModuleId,
          selectModuleById: (idOrName) => {
            this.syncActiveGraphToSolution();
            const found =
              findModuleInSolution(this.solution, idOrName) ??
              getAllModules(this.solution).find((m) => m.module.name.toLowerCase() === idOrName.toLowerCase());
            if (!found) return false;
            this.activeModuleId = found.module.id;
            this.solution.activeModuleId = found.module.id;
            this.graph = cloneGraph(found.module.graph);
            return true;
          },
          syncActiveGraphToSolution: () => this.syncActiveGraphToSolution()
        });
        if (extra) return extra;
        const vcsAgent = await handleVcsAgentMcpTool(name, args, {
          getGraph: () => this.graph,
          setGraph: (g) => {
            this.graph = g;
          },
          getSolution: () => this.solution,
          getActiveModuleId: () => this.activeModuleId,
          syncActiveGraphToSolution: () => this.syncActiveGraphToSolution(),
          getVcsRepo: () => this.vcsRepo,
          getChangeSets: () => this.changeSets
        });
        if (vcsAgent) return vcsAgent;
        const ideWb = await handleIdeWorkbenchMcpTool(name, args, {
          getGraph: () => this.graph,
          setGraph: (g) => {
            this.graph = g;
          },
          getSolution: () => this.solution,
          syncActiveGraphToSolution: () => this.syncActiveGraphToSolution()
        });
        if (ideWb) return ideWb;
        const jbRes = await handleJetBrainsMcpTool(name, args, {
          getGraph: () => this.graph,
          setGraph: (g) => {
            this.graph = g;
          },
          getSolution: () => this.solution,
          syncActiveGraphToSolution: () => this.syncActiveGraphToSolution()
        });
        if (jbRes) return jbRes;
        const profRes = await handleProfilingMcpTool(name, args, {
          getGraph: () => this.graph,
          setGraph: (g) => {
            this.graph = g;
          },
          getSolution: () => this.solution,
          syncActiveGraphToSolution: () => this.syncActiveGraphToSolution()
        });
        if (profRes) return profRes;
        const refRes = await handleRefactoringMcpTool(name, args, {
          getSolution: () => this.solution,
          getActiveGraph: () => this.graph,
          applySolutionAndGraph: (sln, g) => {
            this.solution = sln;
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (refRes) return refRes;
        const nativeRes = await handleNativeCompilerMcpTool(name, args, {
          getActiveGraph: () => this.graph
        });
        if (nativeRes) return nativeRes;
        const vectorRes = await handleVectorStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (vectorRes) return vectorRes;
        const rasterRes = await handleRasterStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (rasterRes) return rasterRes;
        const cadOntoRes = await handleCadOntologyMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (cadOntoRes) return cadOntoRes;
        const pdfRes = await handlePdfStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (pdfRes) return pdfRes;
        const mdRes = await handleMarkdownStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (mdRes) return mdRes;
        const xlRes = await handleExcelStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (xlRes) return xlRes;
        const htmlRes = await handleHtmlStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (htmlRes) return htmlRes;
        const visioRes = await handleVisioStudioMcpTool(name, args, {
          getActiveGraph: () => this.graph,
          setActiveGraph: (g) => {
            this.graph = g;
            this.syncActiveGraphToSolution();
          }
        });
        if (visioRes) return visioRes;
        return toolJsonResult({ error: `Unknown tool '${name}'` }, true);
      }
    }
  }

  private readResource(uri: string): Array<{ uri: string; mimeType: string; text: string }> {
    if (uri === 'leanui://guidelines') {
      return [{ uri, mimeType: 'text/markdown', text: formatGuidelinesMarkdown('all') }];
    }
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
    if (uri === 'leanui://solution/active') {
      this.syncActiveGraphToSolution();
      return [{ uri, mimeType: 'application/json', text: serializeSolution(this.solution) }];
    }
    if (uri === 'leanui://solution/architecture') {
      this.syncActiveGraphToSolution();
      return [{ uri, mimeType: 'application/json', text: JSON.stringify(analyzeSolutionArchitecture(this.solution), null, 2) }];
    }

    const match = uri.match(/^leanui:\/\/preset\/([a-z0-9_]+)(?:\/(lean|html|tsx))?$/);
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
    if (name === 'build_full_solution_app') {
      const solutionName = args.solutionName || 'VerifiedEnterpriseApp';
      const brief = args.domainBrief || 'Multi-screen application with shared ViewModel, verified ControlTemplate, and Lean 4 proofs.';
      return {
        description: `Build full multi-project LeanUI Solution "${solutionName}"`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Build the multi-project LeanUI Solution "${solutionName}" using LeanUI's high-velocity MCP tools.\n\nBrief:\n${brief}\n\nWorkflow:\n1. Review get_architecture_guidelines(topic="solution") if needed, then call scaffold_solution(action="create_solution", templateId="mvvm_app", name="${solutionName}").\n2. Use build_viewmodel, build_view_ui, and build_proof_suite to build each ViewModel, View, and Proof module cleanly in 1 call per module.\n3. Wire cross-module navigation/event/state_sync links with manage_module_contracts / manage_solution_workflow.\n4. Run organize_solution, auto_fix_diagnostics, analyze_solution_architecture(action="analyze"), and verify_solution to guarantee 0 errors and clean reachability.\n5. Run prove_lean on key modules and call render_genui_card(kind="solution_map") + render_genui_card(kind="live_preview").`
            }
          }
        ]
      };
    }
    if (name === 'organize_and_audit_solution') {
      const autoLayout = args.autoLayout === 'true';
      return {
        description: 'Organize & audit the active multi-project LeanUI Solution',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Inspect get_solution_overview, run organize_solution(autoLayoutModules=${autoLayout}), run auto_fix_diagnostics(scope="solution"), validate project references via manage_project_references(action="validate_dag"), and render render_genui_card(kind="solution_map") + render_genui_card(kind="kpi_dashboard").`
            }
          }
        ]
      };
    }
    if (name === 'build_mvvm_feature') {
      const featureName = args.featureName || 'FeatureOverview';
      const spec = args.spec || 'Bounded metric state, actions, accessible dashboard UI, and Lean 4 safety theorem.';
      return {
        description: `Fast MVVM feature authoring for ${featureName}`,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Build MVVM feature "${featureName}" rapidly using LeanUI macro tools:\n\nSpec:\n${spec}\n\n1. Call build_viewmodel(createModule=true, name="${featureName}Store", ...) with bounded states, computeds, actions, and invariants.\n2. Call build_view_ui(createModule=true, name="${featureName}View", ...) with an accessible nested tree + WCAG StyleToken.\n3. Wire the ViewModel and View via manage_module_contracts(action="bind_modules", linkKind="state_sync").\n4. Add formal theorems via build_proof_suite(verifyWithLean=true).\n5. Call render_genui_card(kind="live_preview") and render_genui_card(kind="proof_matrix").`
            }
          }
        ]
      };
    }
    throw new Error(`Prompt not found: ${name}`);
  }
}
