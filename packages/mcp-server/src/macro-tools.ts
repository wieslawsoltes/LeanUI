import {
  DATA_PROVIDER_META,
  PRESETS,
  SCRATCHPAD_BOARD_TEMPLATES,
  advanceStateMachine,
  analyzeSolutionArchitecture,
  addWorkflowLink,
  applyActionToState,
  applyLayoutMode,
  applyFrameworkUxEvent,
  applyOsHardwareSimEvent,
  auditDesignHeuristics,
  auditGraphFeatureCoverage,
  autoFixDesignHeuristics,
  base64ToBytes,
  bytesToBase64,
  cloneGraph,
  clonePreset,
  createInitialFrameworkUxRuntime,
  createInitialOsHardwareRuntime,
  evaluateAtomicRuntime,
  exportDesignFile,
  exportGraphToFigmaBundle,
  exportGraphToFigmaClipboardHtml,
  exportGraphToSketchJsonBundle,
  extractFrameworkUxSummary,
  extractOsHardwareGraphSummary,
  generateDesignGraphFromPrompt,
  importDesignFile,
  importFigmaToGraph,
  importSketchToGraph,
  inspectDesignFile,
  convertGraphIrToLean,
  convertLlvmIrToLean,
  compileLuiFullPipeline,
  compileLuiToSpecGraph,
  getLuiCompletions,
  getLuiDocumentSymbols,
  getLuiHover,
  getLuiInlayHints,
  getLuiSemanticTokens,
  lowerSpecGraphToGraphIr,
  parseAndAnalyzeLlvmIr,
  printSpecGraphToLui,
  renderLlvmCfgAscii,
  runLlvmIrPasses,
  validateLlvmPassRefinement,
  auditLlvmSecurityAndWcet,
  type LlvmOptPassId,
  computeFolderClusterGraph,
  computeInitialStateMap,
  computeWcagContrastX10,
  createAutoScratchpadBoard,
  createDefaultNode,
  createFolderInProject,
  createModuleFromTemplate,
  createScratchpadBoardFromTemplate,
  deleteFolderInProject,
  diffSpecGraphs,
  evaluateFullEnv,
  evaluateScratchpadBoard,
  extractModuleExports,
  fetchDataSourceRows,
  findModuleInSolution,
  findProjectInSolution,
  formatContrastRatio,
  getAllModules,
  getNodeById,
  getNodePorts,
  getNodesByKind,
  getProjectFolders,
  getSolutionGraphIndex,
  isPortCompatible,
  moveModuleToFolder,
  removeWorkflowLink,
  runScratchpadTestSuite,
  sanitizeIdent,
  resolveModuleGraph,
  stepScratchpadGenerator,
  uid,
  type ControlTemplateNode,
  type DataQueryNode,
  type DataSourceNode,
  type DataSourceProvider,
  type GraphNode,
  type LayoutMode,
  type LeanDefNode,
  type LeanTacticNode,
  type LeanTheoremNode,
  type LeanType,
  type LeanTypeNode,
  type LeanUISolution,
  type ModuleKind,
  type ModuleRefNode,
  type NodeKind,
  type PresetKey,
  type ProofRuleKind,
  type ProofRuleNode,
  type RuntimeRecord,
  type ScratchpadAssertionKind,
  type ScratchpadBoard,
  type ScratchpadBoardTemplateId,
  type ScratchpadDataNode,
  type ScratchpadPreviewCard,
  type ScratchpadWire,
  type SpecGraph,
  type StateMachineNode,
  type StateMachineTransition,
  type StyleTokenNode,
  type WorkflowLinkKind
} from '@leanui/core';
import { defaultCodegenRegistry, generateLeanSpec, generateReactTsx, generateStandaloneHtml } from '@leanui/codegen';
import { verifyLeanCode } from '@leanui/lean-server';
import { verifyGraph, verifySolution } from '@leanui/verifier';
import {
  formatGuidelinesMarkdown,
  getGuidelinesForTopic,
  type GuidelineTopic
} from './guidelines.js';
import { toolJsonResult, type McpToolCallResult, type McpToolDefinition } from './protocol.js';

export const EXTRA_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'get_architecture_guidelines',
    description:
      'Return official LeanUI Architecture, Graph Hygiene, ViewModel/View, Formal Proof, Project Organization, and GenUI Guidelines (filterable by topic).',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: [
            'all',
            'solution',
            'projects',
            'viewmodels',
            'views',
            'graphs',
            'proofs',
            'design_system',
            'templates',
            'genui'
          ],
          description: 'Guideline topic to retrieve (default: "all")'
        }
      }
    }
  },
  {
    name: 'describe_node_kinds',
    description:
      'Inspect exact default properties, input/output port IDs, and port types for any LeanUI node kind(s) or category so agents never guess port names.',
    inputSchema: {
      type: 'object',
      properties: {
        kinds: { type: 'array', items: { type: 'string' }, description: 'Specific node kinds to describe (e.g. ["state", "button", "stat"])' },
        category: {
          type: 'string',
          enum: ['proof', 'viewmodel', 'data', 'design', 'template', 'organization', 'view'],
          description: 'Optional category filter when kinds is omitted'
        }
      }
    }
  },
  {
    name: 'search_solution',
    description:
      'Search across the entire active multi-project Solution for projects, folders, modules, nodes (by name/kind/expression), workflows, or verification diagnostics.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Case-insensitive substring query (matches names, kinds, expressions, folders, diagnostics)' },
        kind: { type: 'string', description: 'Optional exact NodeKind or ModuleKind filter' },
        projectId: { type: 'string', description: 'Optional project ID scope' },
        onlyErrors: { type: 'boolean', description: 'When true, returns only modules/nodes that currently have verification diagnostics' },
        limit: { type: 'number', description: 'Maximum matches to return (default: 40)' }
      }
    }
  },
  {
    name: 'manage_project_references',
    description:
      'Add, remove, set, or validate acyclic inter-project references (`project.references`) and reorder projects in the active Solution.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'remove', 'set', 'validate_dag', 'reorder'] },
        projectId: { type: 'string', description: 'Source project ID or name' },
        targetProjectId: { type: 'string', description: 'Referenced project ID or name (for add/remove)' },
        references: { type: 'array', items: { type: 'string' }, description: 'Full reference project ID list (for set)' },
        projectOrder: { type: 'array', items: { type: 'string' }, description: 'Ordered project IDs (for reorder)' }
      },
      required: ['action']
    }
  },
  {
    name: 'organize_solution',
    description:
      'Automatically organize the active Solution: place modules into canonical folders by kind (Views/, ViewModels/, Components/, Templates/Controls/, Design/, Proofs/, Data/, Workflows/), prune unused empty folders, remove duplicate/broken WorkflowLinks, ensure valid entryModuleId, and optionally run grouped auto-layout on modules.',
    inputSchema: {
      type: 'object',
      properties: {
        dryRun: { type: 'boolean', description: 'Preview planned organization changes without mutating the Solution (default: false)' },
        autoLayoutModules: { type: 'boolean', description: 'Run grouped auto-layout on all modules during organization (default: false)' },
        pruneEmptyFolders: { type: 'boolean', description: 'Remove empty custom folders (default: true)' },
        cleanBrokenWorkflows: { type: 'boolean', description: 'Remove duplicate or dangling WorkflowLinks (default: true)' }
      }
    }
  },
  {
    name: 'build_viewmodel',
    description:
      'High-velocity macro tool: declaratively create (or update) a complete, wired, verified ViewModel with states, collections, computeds, predicates, validators, actions, FSMs, and invariants in ONE atomic call.',
    inputSchema: {
      type: 'object',
      properties: {
        moduleId: { type: 'string', description: 'Existing module ID to populate (omit to use active module or create a new module when createModule=true)' },
        createModule: { type: 'boolean', description: 'Create a new ViewModel module in the Solution (default: false)' },
        name: { type: 'string', description: 'Module name when createModule=true (e.g. "BillingStore")' },
        projectId: { type: 'string', description: 'Target project ID when createModule=true' },
        folder: { type: 'string', description: 'Target folder when createModule=true (default: "ViewModels")' },
        states: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, leanType: { type: 'string' }, initValue: { type: 'string' } },
            required: ['name']
          }
        },
        computeds: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, expr: { type: 'string' }, leanType: { type: 'string' } },
            required: ['name', 'expr']
          }
        },
        predicates: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, expr: { type: 'string' } },
            required: ['name', 'expr']
          }
        },
        validators: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              rules: { type: 'array', items: { type: 'object' } }
            },
            required: ['name']
          }
        },
        actions: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, expr: { type: 'string' } },
            required: ['name', 'expr']
          }
        },
        invariants: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, expr: { type: 'string' } },
            required: ['name', 'expr']
          }
        },
        stateMachines: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              states: { type: 'array', items: { type: 'string' } },
              initialState: { type: 'string' },
              terminalStates: { type: 'array', items: { type: 'string' } },
              transitions: { type: 'array', items: { type: 'object' } }
            },
            required: ['name', 'states', 'initialState']
          }
        },
        autoLayout: { type: 'string', enum: ['layered', 'hierarchical', 'grouped', 'tree', 'grid'] }
      }
    }
  },
  {
    name: 'build_view_ui',
    description:
      'High-velocity macro tool: declaratively construct a complete nested View UI hierarchy (`tree`) with automatic parent->children layout edges, automatic ViewModel bindings (`bind`), optional WCAG StyleToken, layout, and verification in ONE call.',
    inputSchema: {
      type: 'object',
      properties: {
        moduleId: { type: 'string', description: 'Optional existing module ID to edit (defaults to active module unless createModule=true)' },
        createModule: { type: 'boolean', description: 'Create a new Screen/View module in the Solution (default: false)' },
        name: { type: 'string', description: 'Screen name when createModule=true (e.g. "AnalyticsScreen")' },
        projectId: { type: 'string' },
        folder: { type: 'string', description: 'Folder path when createModule=true (default: "Views")' },
        replaceExistingViews: { type: 'boolean', description: 'When true, clears existing view nodes in the target module before inserting tree (default: false)' },
        styleToken: {
          type: 'object',
          description: 'Optional WCAG AA/AAA style token to create and bind to the root container',
          properties: { name: { type: 'string' }, bgHex: { type: 'string' }, fgHex: { type: 'string' }, accentHex: { type: 'string' } }
        },
        tree: {
          type: 'object',
          description: 'Recursive UI tree node: { kind, name?, props?, bind?: { value?, text?, disabled?, visible?, onClick?, onChange? }, children?: [...] }',
          properties: {
            kind: { type: 'string' },
            name: { type: 'string' },
            props: { type: 'object' },
            bind: { type: 'object' },
            children: { type: 'array', items: { type: 'object' } }
          },
          required: ['kind']
        },
        autoLayout: { type: 'string', enum: ['layered', 'hierarchical', 'grouped', 'tree', 'grid'] }
      },
      required: ['tree']
    }
  },
  {
    name: 'build_proof_suite',
    description:
      'High-velocity macro tool: declaratively author a complete Lean 4 formal proof bundle (`lean_type`, `lean_def`, `lean_theorem`, `lean_tactic`, `invariant`, `proof_rule`) on any module and optionally prove it immediately with real Lean 4.',
    inputSchema: {
      type: 'object',
      properties: {
        moduleId: { type: 'string', description: 'Target module ID (defaults to active module unless createModule=true)' },
        createModule: { type: 'boolean', description: 'Create a new Proof module in the Solution (default: false)' },
        name: { type: 'string', description: 'Proof module name when createModule=true (e.g. "SafetyProofs")' },
        projectId: { type: 'string' },
        folder: { type: 'string', description: 'Folder path (default: "Proofs")' },
        types: { type: 'array', items: { type: 'object' } },
        defs: { type: 'array', items: { type: 'object' } },
        theorems: { type: 'array', items: { type: 'object' } },
        tactics: { type: 'array', items: { type: 'object' } },
        invariants: { type: 'array', items: { type: 'object' } },
        proofRules: { type: 'array', items: { type: 'object' } },
        verifyWithLean: { type: 'boolean', description: 'Run real Lean 4 compiler check immediately after authoring (default: false)' }
      }
    }
  },
  {
    name: 'manage_data_nodes',
    description:
      'Create or update DataSource (REST, GraphQL, WebSocket, HN, Firebase, Firestore, MS Access, SQL, CSV/JSON) and DataQuery (filter, join, sort, aggregate) nodes and optionally wire them to a Table/List/Chart view node.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['create_source', 'create_query', 'wire_pipeline'] },
        name: { type: 'string' },
        provider: {
          type: 'string',
          enum: ['rest', 'graphql', 'websocket', 'hacker_news', 'firebase_rtdb', 'firestore', 'ms_access', 'sql', 'file_json']
        },
        endpoint: { type: 'string' },
        itemName: { type: 'string' },
        schema: { type: 'array', items: { type: 'object' } },
        seedRows: { type: 'array', items: { type: 'object' } },
        sourceNodeId: { type: 'string' },
        queryNodeId: { type: 'string' },
        targetViewNodeId: { type: 'string' },
        whereExpr: { type: 'string' },
        sortBy: { type: 'string' },
        sortDir: { type: 'string', enum: ['asc', 'desc'] },
        limit: { type: 'number' }
      },
      required: ['action']
    }
  },
  {
    name: 'manage_state_machine',
    description:
      'Create or update a formal `state_machine` (FSM) node with states, initialState, terminalStates, and guarded transitions, with optional live event simulation.',
    inputSchema: {
      type: 'object',
      properties: {
        nodeId: { type: 'string', description: 'Existing state_machine node ID/name to update (omit to create new)' },
        name: { type: 'string' },
        states: { type: 'array', items: { type: 'string' } },
        initialState: { type: 'string' },
        terminalStates: { type: 'array', items: { type: 'string' } },
        transitions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              from: { type: 'string' },
              to: { type: 'string' },
              event: { type: 'string' },
              guard: { type: 'string' },
              effect: { type: 'string' }
            },
            required: ['from', 'to', 'event']
          }
        },
        simulateEvents: { type: 'array', items: { type: 'string' }, description: 'Optional event trace to test immediately' }
      },
      required: ['name', 'states', 'initialState']
    }
  },
  {
    name: 'manage_module_contracts',
    description:
      'Inspect exported ports of any Solution module, add a `module_ref` import node into the active module, or bind a View to a ViewModel/Design/Proof module with a validated cross-module WorkflowLink.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list_exports', 'add_module_ref', 'bind_modules'] },
        moduleId: { type: 'string', description: 'Target module ID/name to inspect or reference' },
        sourceModuleId: { type: 'string', description: 'Source module ID/name (for bind_modules)' },
        targetModuleId: { type: 'string', description: 'Target module ID/name (for bind_modules)' },
        importedSymbol: { type: 'string', description: 'Exported state/computed/action symbol name' },
        linkKind: { type: 'string', enum: ['state_sync', 'navigate', 'event', 'dependency'] },
        label: { type: 'string' }
      },
      required: ['action']
    }
  },
  {
    name: 'auto_fix_diagnostics',
    description:
      'Automatically repair common LeanUI diagnostics across the active graph or entire Solution: low-contrast WCAG StyleTokens, missing accessible labels on interactive View controls, broken WorkflowLinks, and overlapping node layouts.',
    inputSchema: {
      type: 'object',
      properties: {
        scope: { type: 'string', enum: ['graph', 'solution'], description: 'Repair active graph or entire Solution (default: "solution")' },
        dryRun: { type: 'boolean', description: 'Preview fixes without mutating (default: false)' },
        fixContrast: { type: 'boolean', description: 'Auto-adjust failing StyleToken fgHex to pass AA/AAA (default: true)' },
        fixLabels: { type: 'boolean', description: 'Auto-fill missing button/input/toggle labels (default: true)' },
        fixWorkflows: { type: 'boolean', description: 'Remove broken dangling workflow links (default: true)' },
        applyGroupedLayout: { type: 'boolean', description: 'Run grouped layout on fixed modules (default: false)' }
      }
    }
  },
  {
    name: 'render_genui_card',
    description:
      'Render any of the 16 interactive GenUI widgets inside LeanUI Studio Agent Chat — reusing LeanUI native live UI renderer, ViewModel engine, FSM stepper, ControlTemplates, Data Explorer, Proof Matrix, Syntax-Highlighted Code Inspector, Trace Debugger, Spec Diff, WCAG Palette, Interactive Form, Guidelines Browser, or an ephemeral verified GenUI Spec App.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: [
            'live_preview',
            'solution_map',
            'kpi_dashboard',
            'proof_matrix',
            'wcag_palette',
            'action_checklist',
            'diff_summary',
            'interactive_form',
            'guidelines_browser',
            'viewmodel_workbench',
            'fsm_simulator',
            'control_template_showcase',
            'data_explorer',
            'code_inspector',
            'trace_debugger',
            'genui_spec_app',
            'design_studio_card'
          ],
          description: 'Interactive GenUI card widget type (17 full-IDE widget kinds)'
        },
        title: { type: 'string', description: 'Card title' },
        subtitle: { type: 'string', description: 'Optional subtitle / context caption' },
        moduleId: { type: 'string', description: 'Optional module ID or name to inspect/preview' },
        target: { type: 'string', enum: ['lean', 'tsx', 'html'], description: 'Default code tab for code_inspector' },
        basePreset: { type: 'string', description: 'Optional baseline preset key for diff_summary' },
        traceActions: { type: 'array', items: { type: 'string' }, description: 'Action names to simulate for trace_debugger' },
        graph: { type: 'object', description: 'Optional custom SpecGraph JSON for genui_spec_app or live_preview' },
        metrics: { type: 'array', items: { type: 'object' }, description: 'Custom KPI metric tiles for kpi_dashboard' },
        actions: { type: 'array', items: { type: 'object' }, description: 'Interactive action buttons for action_checklist' },
        fields: { type: 'array', items: { type: 'object' }, description: 'Structured form fields for interactive_form' },
        submitPromptTemplate: { type: 'string', description: 'Prompt template for interactive_form submission' },
        diff: { type: 'object', description: 'Optional diff summary object for diff_summary' },
        topic: { type: 'string', description: 'Optional topic filter for guidelines_browser' }
      },
      required: ['kind']
    }
  },
  {
    name: 'inspect_folder_clusters',
    description:
      'Compute Level-0.5 Folder Sub-Clusters and aggregated inter-folder workflow edges for any Project in large-scale (1,000–10,000+ module) Solutions.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string', description: 'Project ID or name (defaults to first project)' }
      }
    }
  },
  {
    name: 'manage_scratchpad',
    description:
      'List, create, add view preview cards, add test-data nodes (fixture/scenario/generator), wire test data or cross-view bindings, switch scenarios, step generators, or evaluate live state & Lean 4 invariants across any Scratchpad board.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'list',
            'list_templates',
            'create_board',
            'create_from_template',
            'add_card',
            'add_data',
            'add_wire',
            'add_assertion',
            'set_scenario',
            'step_generator',
            'evaluate',
            'run_tests'
          ],
          description: 'Scratchpad operation to perform'
        },
        boardId: { type: 'string', description: 'Target board ID (defaults to first board)' },
        templateId: { type: 'string', description: 'Scratchpad template ID for create_from_template' },
        name: { type: 'string', description: 'Board, node, or assertion title' },
        moduleId: { type: 'string', description: 'Module ID for add_card or create_from_template' },
        cardId: { type: 'string', description: 'Target card ID or "*" for add_assertion' },
        assertionKind: { type: 'string', enum: ['invariant_holds', 'invariant_fails', 'expr'], description: 'Assertion kind for add_assertion' },
        expr: { type: 'string', description: 'Boolean expression for add_assertion when assertionKind is "expr"' },
        viewport: { type: 'string', enum: ['mobile', 'tablet', 'desktop'], description: 'Viewport preset for add_card' },
        dataKind: { type: 'string', enum: ['fixture', 'scenario', 'generator'], description: 'Data node kind for add_data' },
        values: { type: 'object', description: 'Initial key-value map for add_data' },
        fromKind: { type: 'string', enum: ['data', 'preview'], description: 'Wire source kind' },
        fromNodeId: { type: 'string', description: 'Wire source node/card ID' },
        fromField: { type: 'string', description: 'Source field or "*"' },
        toCardId: { type: 'string', description: 'Destination preview card ID' },
        toField: { type: 'string', description: 'Target state field or "*"' },
        transformExpr: { type: 'string', description: 'Optional pure transform expression in x' },
        dataNodeId: { type: 'string', description: 'Data node ID for set_scenario / step_generator' },
        scenarioId: { type: 'string', description: 'Scenario preset ID for set_scenario' }
      },
      required: ['action']
    }
  },
  {
    name: 'generate_vector_design',
    description:
      'Heuristic & agent-powered product design generator: synthesizes a complete, Auto-Layout, tokenized, componentized LeanUI SpecGraph (with Light/Dark Design Variables, Components, Instances, Vector graphics & Heuristic Audit >= 90/100) from a natural-language design prompt and optionally loads it into the active workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Natural-language product design prompt (e.g. "Dark SaaS Analytics Dashboard with KPI cards and violet accent")' },
        title: { type: 'string', description: 'Optional module/artboard title' },
        applyToActive: { type: 'boolean', description: 'When true (default), replaces the active module graph with the generated design graph' }
      },
      required: ['prompt']
    }
  },
  {
    name: 'audit_design_heuristics',
    description:
      'Runs the 10-rule visual design heuristic auditor (8pt grid rhythm, typography scale, WCAG AA/AAA contrast, 44px touch targets, Auto-Layout, padding, overlap, nested radius, token coverage & Figma readiness) and optionally applies deterministic 1-click Auto-Fix directly onto the active graph.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['Light', 'Dark', 'Compact'], description: 'Variable theme mode to audit' },
        autoFix: { type: 'boolean', description: 'When true, applies deterministic heuristic auto-fixes directly onto the active SpecGraph' }
      }
    }
  },
  {
    name: 'export_figma_design',
    description:
      'Exports the active LeanUI graph or full Solution to native binary Figma (.fig ZIP + fig-kiwi stream), Figma REST JSON (.figma.json), Figma Clipboard HTML, executable Figma Plugin (code.js + manifest.json), W3C DTCG Design Tokens (.tokens.json), and vector SVG.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['Light', 'Dark', 'Compact'], description: 'Active variable mode for exported values' },
        scope: { type: 'string', enum: ['module', 'solution'], description: 'Export active module or multi-page Solution .fig archive' },
        includeBinaryBase64: { type: 'boolean', description: 'When true (default), includes base64-encoded native .fig binary archive' }
      }
    }
  },
  {
    name: 'import_figma_design',
    description:
      'Imports a Figma design from native binary .fig (base64), raw fig-kiwi binary (base64), Figma REST API JSON (.figma.json), or Figma Clipboard HTML into a verified LeanUI SpecGraph and optionally loads it into the active workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        figBase64: { type: 'string', description: 'Base64-encoded binary .fig archive or raw fig-kiwi stream' },
        figmaJson: { type: 'string', description: 'Figma REST API JSON string (.figma.json)' },
        clipboardHtml: { type: 'string', description: 'Figma HTML clipboard snippet containing <!--(figma)...(/figma)-->' },
        fileName: { type: 'string', description: 'Optional source filename (e.g. "AppDesign.fig")' },
        pageIndex: { type: 'number', description: 'Zero-based page index to import (default 0)' },
        autoFixHeuristics: { type: 'boolean', description: 'Run deterministic heuristic auto-fix after import' },
        applyToActive: { type: 'boolean', description: 'When true (default), replaces the active module graph with the imported design' }
      }
    }
  },
  {
    name: 'export_sketch_design',
    description:
      'Exports the active LeanUI graph or full multi-page Solution to native binary Sketch (.sketch v146 PKZIP archive with document.json, meta.json, user.json, pages/*.json, previews/preview.png) and structured Sketch JSON bundle.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['Light', 'Dark', 'Compact'], description: 'Active variable mode for exported colors/styles' },
        scope: { type: 'string', enum: ['module', 'solution'], description: 'Export active module or multi-page Solution .sketch archive' },
        includeBinaryBase64: { type: 'boolean', description: 'When true (default), includes base64-encoded native .sketch binary archive' }
      }
    }
  },
  {
    name: 'import_sketch_design',
    description:
      'Imports a native Sketch (.sketch PKZIP archive as base64) or Sketch JSON bundle into a verified LeanUI SpecGraph (preserving artboards, symbolMasters, symbolInstances, shared swatches, Bezier vector paths, typography, fills, borders, shadows & Auto-Layout) and optionally loads it into the active workspace.',
    inputSchema: {
      type: 'object',
      properties: {
        sketchBase64: { type: 'string', description: 'Base64-encoded native .sketch ZIP archive' },
        sketchJson: { type: 'string', description: 'Raw Sketch JSON bundle/page string' },
        fileName: { type: 'string', description: 'Optional source filename (e.g. "AppDesign.sketch")' },
        pageIndex: { type: 'number', description: 'Zero-based page index to import (default 0)' },
        autoFixHeuristics: { type: 'boolean', description: 'Run deterministic heuristic auto-fix after import' },
        applyToActive: { type: 'boolean', description: 'When true (default), replaces the active module graph with the imported design' }
      }
    }
  },
  {
    name: 'inspect_design_file',
    description:
      'Auto-detects and inspects any Figma (.fig, .figma.json, clipboard) or Sketch (.sketch, .sketch.json) file without mutating the workspace — returns detected format, archive entries, pages, layer counts, components/symbols, and variables/swatches.',
    inputSchema: {
      type: 'object',
      properties: {
        dataBase64: { type: 'string', description: 'Base64-encoded binary .fig or .sketch file' },
        text: { type: 'string', description: 'UTF-8 JSON or Figma clipboard HTML string' },
        fileName: { type: 'string', description: 'Optional filename hint' }
      }
    }
  },
  {
    name: 'inspect_os_hardware',
    description:
      'Inspects all OS Integration (Windowing, Clipboard, Pickers, Notifications, Permissions), Hardware Peripherals (Camera, BLE, USB/HID, Serial UART, NFC, Biometrics, Printer, Gamepad), and Mobile/Touch/Sensor nodes in the active LeanUI graph and returns a live simulated runtime snapshot.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'simulate_os_hardware_event',
    description:
      'Simulates an OS, Hardware, Mobile, or Multi-Touch event (clipboard_write, picker_select, window_action, permission_set, notification_send, device_toggle, touch_gesture, haptic_trigger, sensor_update) against the active graph runtime and returns updated state & permission enforcement log.',
    inputSchema: {
      type: 'object',
      properties: {
        eventType: {
          type: 'string',
          enum: [
            'clipboard_write',
            'picker_select',
            'window_action',
            'permission_set',
            'notification_send',
            'device_toggle',
            'touch_gesture',
            'haptic_trigger',
            'sensor_update'
          ]
        },
        payload: { type: 'object', description: 'Event-specific fields (e.g. text, files, capability, status, deviceId, kind, style)' }
      },
      required: ['eventType']
    }
  },
  {
    name: 'inspect_codegen_coverage',
    description:
      'Audits 234-node feature coverage, Tier-0 atomic primitives, active domain subsystems, and deterministic atomic runtime outputs for the active graph across all 26 LeanUI code generation targets.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'inspect_framework_ux',
    description:
      'Inspects all Cross-Framework Modern UI nodes (Declarative Springs/Motion, Router & Deep Links, Keyboard Shortcuts/Focus/DnD, A11y/ARIA/UIA/VoiceOver, i18n/RTL, Breakpoints, Overlays, Async Suspense & Virtualized Lists) in the active graph and returns a live simulated UX runtime snapshot.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'simulate_framework_ux_event',
    description:
      'Simulates a Cross-Framework UX event (navigate, navigate_back, open_deep_link, set_auth, spring_trigger, set_locale, toggle_rtl, toggle_reduced_motion, announce_a11y, trigger_shortcut, set_viewport_width, push_toast, set_async_status, retry_async, virtual_scroll) against the active graph runtime.',
    inputSchema: {
      type: 'object',
      properties: {
        eventType: { type: 'string' },
        payload: { type: 'object' }
      },
      required: ['eventType']
    }
  },
  {
    name: 'inspect_llvm_ir',
    description:
      'Compiles the active graph (or analyzes user-supplied raw LLVM IR) into raw LLVM 18+/21 IR (.ll), runs SSA/CFG structural verification (LLVM001-LLVM007), applies optimization passes (verify, mem2reg, constprop, dce, simplifycfg), and returns metrics, diagnostics, ASCII CFG, and optimized .ll code.',
    inputSchema: {
      type: 'object',
      properties: {
        targetTriple: { type: 'string' },
        optLevel: { type: 'string' },
        vectorizeSimd: { type: 'string' },
        debugInfo: { type: 'string' },
        proofCarryingProfile: { type: 'string' },
        passes: { type: 'array', items: { type: 'string' } },
        rawIr: { type: 'string' }
      }
    }
  },
  {
    name: 'convert_llvm_ir_to_lean',
    description:
      'Osprey-inspired IrToLean converter: translates ANY arbitrary raw LLVM IR (.ll) program (or the active graph compiled to LLVM IR) into an executable Lean 4 LlvmSubset verification module with Allocation-Ledger memory ownership checking (LLVM008 UAF, LLVM009 Double-Free, LLVM010 Leak, LLVM011 Undef SSA, LLVM012 Arithmetic Hazards).',
    inputSchema: {
      type: 'object',
      properties: {
        rawIr: { type: 'string' },
        moduleName: { type: 'string' },
        targetTriple: { type: 'string' },
        optLevel: { type: 'string' },
        vectorizeSimd: { type: 'string' },
        debugInfo: { type: 'string' },
        proofCarryingProfile: { type: 'string' }
      }
    }
  },
  {
    name: 'verify_graph_ir',
    description:
      'Lowers the active LeanUI SpecGraph into canonical typed SSA GraphIR (topological DAG ranks, port-type witnesses, SSA single-assignment, allocation ledger, pure/effect barrier isolation, stack/WCET accounting) and compiles a standalone zero-sorry Lean 4 self-verification proof module.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'validate_llvm_translation',
    description:
      'Alive2 & Lean-MLIR style Translation Validation (src ⊑ tgt): runs LLVM IR optimization passes (mem2reg, instcombine, constprop, dce, simplifycfg), verifies bit-precise BitVec 64 + poison refinement across differential test vectors, and returns a standalone zero-sorry Lean 4 refinement certificate.',
    inputSchema: {
      type: 'object',
      properties: {
        rawIr: { type: 'string' },
        moduleName: { type: 'string' },
        passes: { type: 'array', items: { type: 'string' } },
        proofCarryingProfile: { type: 'string' }
      }
    }
  },
  {
    name: 'audit_llvm_security_wcet',
    description:
      'Runs production Constant-Time Cryptographic side-channel verification (LLVM013 secret branches, LLVM014 secret cache indexing, LLVM015 secret variable-latency division) and Embedded/Linux eBPF WCET & static stack-frame ceiling verification (LLVM016–LLVM018), emitting a unified zero-sorry Lean 4 proof module.',
    inputSchema: {
      type: 'object',
      properties: {
        rawIr: { type: 'string' },
        moduleName: { type: 'string' },
        secretParams: { type: 'array', items: { type: 'string' } },
        maxStackBytes: { type: 'number' },
        maxWcetCycles: { type: 'number' },
        forbidHeap: { type: 'boolean' },
        forbidCycles: { type: 'boolean' },
        proofCarryingProfile: { type: 'string' }
      }
    }
  },
  {
    name: 'compile_lui_code',
    description:
      'Compiles LeanUI Graph Language (.lui) source code into a verified SpecGraph (all 246 NodeKinds), runs GraphIR self-verification, emits the machine-checked Lean 4 compiler & round-trip bijection proof, and optionally applies the compiled graph directly to the active IDE canvas.',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string' },
        applyToActiveGraph: { type: 'boolean' }
      },
      required: ['source']
    }
  },
  {
    name: 'export_graph_to_lui',
    description:
      'Decompiles the active LeanUI SpecGraph losslessly into canonical LeanUI Graph Language (.lui) source code with exact @id and @(x, y) layout annotations.',
    inputSchema: {
      type: 'object',
      properties: {
        includeLayout: { type: 'boolean' },
        sectionComments: { type: 'boolean' }
      }
    }
  },
  {
    name: 'inspect_lui_lsp',
    description:
      'Queries the built-in LSP 3.17 language service over .lui source code (or the active graph printed as .lui), returning document symbols, inlay hints, semantic token counts, diagnostics, and optional hover/completions at a given line/character.',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string' },
        line: { type: 'number' },
        character: { type: 'number' }
      }
    }
  }
];

export interface MacroToolContext {
  allNodeKinds: NodeKind[];
  leanProjectDir: string;
  getGraph: () => SpecGraph;
  setGraph: (g: SpecGraph) => void;
  getSolution: () => LeanUISolution;
  getActiveModuleId: () => string | null;
  selectModuleById: (idOrName: string) => boolean;
  syncActiveGraphToSolution: () => void;
}

const CANONICAL_FOLDER_BY_KIND: Record<ModuleKind, string> = {
  screen: 'Views',
  viewmodel: 'ViewModels',
  component: 'Components',
  control_template: 'Templates/Controls',
  design: 'Design',
  proof: 'Proofs',
  data: 'Data',
  workflow: 'Workflows',
  domain: 'Domain',
  service: 'Services'
};

function hasReferenceCycle(solution: LeanUISolution): { hasCycle: boolean; cyclePath: string[] } {
  const adj = new Map<string, string[]>();
  for (const p of solution.projects) adj.set(p.id, p.references ?? []);
  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const stack: string[] = [];

  const dfs = (id: string): string[] | null => {
    state.set(id, 1);
    stack.push(id);
    for (const next of adj.get(id) ?? []) {
      const st = state.get(next) ?? 0;
      if (st === 1) {
        const idx = stack.indexOf(next);
        return [...stack.slice(idx), next];
      }
      if (st === 0) {
        const cyc = dfs(next);
        if (cyc) return cyc;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };

  for (const p of solution.projects) {
    if ((state.get(p.id) ?? 0) === 0) {
      const cyc = dfs(p.id);
      if (cyc) return { hasCycle: true, cyclePath: cyc };
    }
  }
  return { hasCycle: false, cyclePath: [] };
}

function resolveProjectRef(solution: LeanUISolution, idOrName?: string) {
  if (!idOrName) return solution.projects[0] ?? null;
  return (
    findProjectInSolution(solution, idOrName) ??
    solution.projects.find((p) => p.name.toLowerCase() === idOrName.toLowerCase()) ??
    null
  );
}

function tryConnectSafe(graph: SpecGraph, fromNode: string, fromPort: string, toNode: string, toPort: string): boolean {
  const src = getNodeById(graph.nodes, fromNode);
  const dst = getNodeById(graph.nodes, toNode);
  if (!src || !dst) return false;
  const sp = getNodePorts(src).outputs.find((p) => p.id === fromPort);
  const dp = getNodePorts(dst).inputs.find((p) => p.id === toPort);
  if (!sp || !dp || !isPortCompatible(sp, dp)) return false;
  const dup = graph.edges.some(
    (e) => e.fromNode === fromNode && e.fromPort === fromPort && e.toNode === toNode && e.toPort === toPort
  );
  if (dup) return true;
  graph.edges.push({ id: uid('e'), fromNode, fromPort, toNode, toPort });
  return true;
}

function pickHighContrastFg(bgHex: string, minContrastX10 = 45): string {
  const darkInk = '#0f172a';
  const lightInk = '#f8fafc';
  const cDark = computeWcagContrastX10(darkInk, bgHex);
  const cLight = computeWcagContrastX10(lightInk, bgHex);
  if (cLight >= minContrastX10 && cLight >= cDark) return lightInk;
  if (cDark >= minContrastX10) return darkInk;
  return cLight >= cDark ? lightInk : darkInk;
}

export async function handleExtraMcpTool(
  name: string,
  args: Record<string, unknown>,
  ctx: MacroToolContext
): Promise<McpToolCallResult | null> {
  switch (name) {
    case 'get_architecture_guidelines': {
      const topic = (typeof args.topic === 'string' ? args.topic : 'all') as GuidelineTopic;
      const sections = getGuidelinesForTopic(topic);
      return toolJsonResult({
        topic,
        sectionCount: sections.length,
        sections,
        markdown: formatGuidelinesMarkdown(topic)
      });
    }

    case 'describe_node_kinds': {
      const requestedKinds = Array.isArray(args.kinds) ? args.kinds.map(String) : [];
      const catFilter = typeof args.category === 'string' ? args.category.toLowerCase() : '';
      const targetKinds =
        requestedKinds.length > 0
          ? ctx.allNodeKinds.filter((k) => requestedKinds.includes(k))
          : ctx.allNodeKinds;

      const items = targetKinds
        .map((kind) => {
          const sample = createDefaultNode(kind, 1, 0, 0);
          const ports = getNodePorts(sample);
          const { id: _id, x: _x, y: _y, ...defaultProps } = sample as unknown as Record<string, unknown>;
          void _id;
          void _x;
          void _y;
          return {
            kind,
            category: sample.category,
            inputs: ports.inputs.map((p) => ({ id: p.id, label: p.label, type: p.portType })),
            outputs: ports.outputs.map((p) => ({ id: p.id, label: p.label, type: p.portType })),
            defaultProps
          };
        })
        .filter((item) => {
          if (!catFilter) return true;
          if (catFilter === 'proof') return item.kind.startsWith('lean_') || item.kind === 'invariant' || item.kind === 'proof_rule';
          if (catFilter === 'template') return item.kind === 'control_template' || item.kind.startsWith('tpl_') || item.kind === 'templated_control';
          return item.category === catFilter;
        });

      return toolJsonResult({ count: items.length, nodeKinds: items });
    }

    case 'search_solution': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const q = String(args.query ?? '').trim().toLowerCase();
      const kindFilter = String(args.kind ?? '').trim().toLowerCase();
      const projectFilter = String(args.projectId ?? '').trim();
      const onlyErrors = Boolean(args.onlyErrors);
      const limit = Math.max(1, Math.min(200, typeof args.limit === 'number' ? args.limit : 40));

      const slnVer = onlyErrors ? verifySolution(sln) : null;
      const hits: Array<Record<string, unknown>> = [];
      for (const proj of sln.projects) {
        if (projectFilter && proj.id !== projectFilter && proj.name.toLowerCase() !== projectFilter.toLowerCase()) {
          continue;
        }
        for (const mod of proj.modules) {
          if (hits.length >= limit) break;
          const modErrCount = slnVer ? (slnVer.moduleResults.get(mod.id)?.errorCount ?? 0) : 0;
          if (onlyErrors && modErrCount === 0) continue;

          const modMatches =
            (!q ||
              mod.name.toLowerCase().includes(q) ||
              mod.folder.toLowerCase().includes(q) ||
              mod.kind.toLowerCase().includes(q) ||
              proj.name.toLowerCase().includes(q)) &&
            (!kindFilter || mod.kind.toLowerCase() === kindFilter);

          if (modMatches && hits.length < limit) {
            hits.push({
              hitType: 'module',
              projectId: proj.id,
              projectName: proj.name,
              moduleId: mod.id,
              moduleName: mod.name,
              moduleKind: mod.kind,
              folder: mod.folder,
              nodeCount: mod.graph.nodes.length,
              errorCount: modErrCount
            });
          }

          const modVer = slnVer?.moduleResults.get(mod.id);
          for (const node of mod.graph.nodes) {
            if (hits.length >= limit) break;
            if (kindFilter && node.kind.toLowerCase() !== kindFilter && mod.kind.toLowerCase() !== kindFilter) continue;
            const nodeDiags = modVer ? modVer.diagnostics.filter((d) => d.nodeId === node.id && d.severity === 'error') : [];
            if (onlyErrors && nodeDiags.length === 0) continue;
            const exprText = String((node as { expr?: string }).expr ?? '');
            const labelText = String((node as { label?: string }).label ?? '');
            const matches =
              !q ||
              node.name.toLowerCase().includes(q) ||
              node.kind.toLowerCase().includes(q) ||
              exprText.toLowerCase().includes(q) ||
              labelText.toLowerCase().includes(q) ||
              nodeDiags.some((d) => d.message.toLowerCase().includes(q));
            if (matches) {
              hits.push({
                hitType: 'node',
                projectId: proj.id,
                projectName: proj.name,
                moduleId: mod.id,
                moduleName: mod.name,
                nodeId: node.id,
                kind: node.kind,
                name: node.name,
                ...(exprText ? { expr: exprText } : {}),
                ...(nodeDiags.length ? { errors: nodeDiags.map((d) => d.message) } : {})
              });
            }
          }
        }
      }

      return toolJsonResult({
        solutionName: sln.name,
        query: q || '*',
        hitCount: hits.length,
        hits
      });
    }

    case 'manage_project_references': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const action = String(args.action ?? 'list');

      if (action === 'list') {
        const dag = hasReferenceCycle(sln);
        return toolJsonResult({
          dagValid: !dag.hasCycle,
          cyclePath: dag.cyclePath,
          projects: sln.projects.map((p) => ({
            id: p.id,
            name: p.name,
            namespace: p.namespace,
            references: p.references ?? []
          }))
        });
      }

      if (action === 'validate_dag') {
        const dag = hasReferenceCycle(sln);
        return toolJsonResult({ dagValid: !dag.hasCycle, cyclePath: dag.cyclePath });
      }

      if (action === 'reorder') {
        const order = Array.isArray(args.projectOrder) ? args.projectOrder.map(String) : [];
        if (order.length === 0) return toolJsonResult({ error: 'projectOrder array is required' }, true);
        const byId = new Map(sln.projects.map((p) => [p.id, p]));
        const next: typeof sln.projects = [];
        for (const id of order) {
          const found = byId.get(id);
          if (found) {
            next.push(found);
            byId.delete(id);
          }
        }
        for (const rest of byId.values()) next.push(rest);
        sln.projects = next;
        return toolJsonResult({ reordered: true, projectIds: sln.projects.map((p) => p.id) });
      }

      const srcProj = resolveProjectRef(sln, typeof args.projectId === 'string' ? args.projectId : undefined);
      if (!srcProj) return toolJsonResult({ error: `Project '${args.projectId}' not found` }, true);
      const prevRefs = [...(srcProj.references ?? [])];

      if (action === 'add') {
        const target = resolveProjectRef(sln, typeof args.targetProjectId === 'string' ? args.targetProjectId : undefined);
        if (!target) return toolJsonResult({ error: `Target project '${args.targetProjectId}' not found` }, true);
        if (target.id === srcProj.id) return toolJsonResult({ error: 'A project cannot reference itself.' }, true);
        srcProj.references = [...new Set([...prevRefs, target.id])];
      } else if (action === 'remove') {
        const target = resolveProjectRef(sln, typeof args.targetProjectId === 'string' ? args.targetProjectId : undefined);
        const targetId = target?.id ?? String(args.targetProjectId ?? '');
        srcProj.references = prevRefs.filter((r) => r !== targetId);
      } else if (action === 'set') {
        const validIds = new Set(sln.projects.map((p) => p.id));
        const incoming = (Array.isArray(args.references) ? args.references.map(String) : []).filter(
          (id) => validIds.has(id) && id !== srcProj.id
        );
        srcProj.references = [...new Set(incoming)];
      } else {
        return toolJsonResult({ error: `Unknown action '${action}'` }, true);
      }

      const dag = hasReferenceCycle(sln);
      if (dag.hasCycle) {
        srcProj.references = prevRefs;
        return toolJsonResult(
          { error: `Rejected: would create circular project reference (${dag.cyclePath.join(' -> ')})`, cyclePath: dag.cyclePath },
          true
        );
      }

      return toolJsonResult({
        updated: true,
        projectId: srcProj.id,
        projectName: srcProj.name,
        references: srcProj.references,
        dagValid: true
      });
    }

    case 'organize_solution': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const dryRun = Boolean(args.dryRun);
      const autoLayoutModules = Boolean(args.autoLayoutModules);
      const pruneEmptyFolders = args.pruneEmptyFolders !== false;
      const cleanBrokenWorkflows = args.cleanBrokenWorkflows !== false;

      const moves: Array<{ moduleId: string; moduleName: string; fromFolder: string; toFolder: string; projectId: string }> = [];
      const prunedFolders: Array<{ projectId: string; folder: string }> = [];
      const removedWorkflowIds: string[] = [];
      let relaidOutCount = 0;

      for (const proj of sln.projects) {
        for (const mod of proj.modules) {
          const canonical = CANONICAL_FOLDER_BY_KIND[mod.kind] || 'Views';
          const currentRoot = (mod.folder || '').split('/')[0];
          const canonicalRoot = canonical.split('/')[0];
          if (currentRoot !== canonicalRoot) {
            moves.push({
              moduleId: mod.id,
              moduleName: mod.name,
              fromFolder: mod.folder || '(root)',
              toFolder: canonical,
              projectId: proj.id
            });
            if (!dryRun) {
              createFolderInProject(sln, proj.id, canonical);
              moveModuleToFolder(sln, mod.id, proj.id, canonical);
            }
          }
          if (autoLayoutModules && mod.graph.nodes.length > 0) {
            relaidOutCount++;
            if (!dryRun) {
              applyLayoutMode(mod.graph.nodes, mod.graph.edges, 'grouped');
            }
          }
        }

        if (pruneEmptyFolders) {
          const usedPrefixes = new Set<string>();
          for (const m of proj.modules) {
            const parts = (m.folder || '').split('/').filter(Boolean);
            for (let i = 1; i <= parts.length; i++) {
              usedPrefixes.add(parts.slice(0, i).join('/'));
            }
          }
          for (const folder of getProjectFolders(proj)) {
            if (!usedPrefixes.has(folder)) {
              prunedFolders.push({ projectId: proj.id, folder });
              if (!dryRun) {
                deleteFolderInProject(sln, proj.id, folder);
              }
            }
          }
        }
      }

      if (cleanBrokenWorkflows) {
        const allModIds = new Set(getAllModules(sln).map((m) => m.module.id));
        const seenLinkKeys = new Set<string>();
        for (const wf of [...sln.workflows]) {
          const key = `${wf.fromModuleId}:${wf.fromPort}->${wf.toModuleId}:${wf.toPort}:${wf.kind}`;
          if (!allModIds.has(wf.fromModuleId) || !allModIds.has(wf.toModuleId) || seenLinkKeys.has(key)) {
            removedWorkflowIds.push(wf.id);
            if (!dryRun) removeWorkflowLink(sln, wf.id);
          } else {
            seenLinkKeys.add(key);
          }
        }
      }

      // Ensure entryModuleId points to a valid screen (or first module)
      let entryFixed: string | null = null;
      const allMods = getAllModules(sln);
      if (!sln.entryModuleId || !allMods.some((m) => m.module.id === sln.entryModuleId)) {
        const firstScreen = allMods.find((m) => m.module.kind === 'screen') ?? allMods[0];
        if (firstScreen) {
          entryFixed = firstScreen.module.id;
          if (!dryRun) sln.entryModuleId = firstScreen.module.id;
        }
      }

      // Refresh active graph if it was laid out
      if (!dryRun && autoLayoutModules && ctx.getActiveModuleId()) {
        const found = findModuleInSolution(sln, ctx.getActiveModuleId()!);
        if (found) ctx.setGraph(cloneGraph(found.module.graph));
      }

      const dag = hasReferenceCycle(sln);
      const ver = verifySolution(sln);
      return toolJsonResult({
        dryRun,
        movedModules: moves.length,
        moves,
        prunedFolders: prunedFolders.length,
        prunedFolderList: prunedFolders,
        removedWorkflowLinks: removedWorkflowIds.length,
        relaidOutModules: relaidOutCount,
        entryModuleFixed: entryFixed,
        dagValid: !dag.hasCycle,
        verification: { totalModules: ver.totalModuleCount, errorCount: ver.errorCount, warningCount: ver.warningCount }
      });
    }

    case 'build_viewmodel': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      let targetModuleId = typeof args.moduleId === 'string' ? args.moduleId : undefined;

      if (args.createModule) {
        const proj = resolveProjectRef(sln, typeof args.projectId === 'string' ? args.projectId : undefined);
        if (!proj) return toolJsonResult({ error: 'No project available in active Solution' }, true);
        const modName = String(args.name || 'AppViewModel').trim() || 'AppViewModel';
        const folder = typeof args.folder === 'string' && args.folder.trim() ? args.folder.trim() : 'ViewModels';
        createFolderInProject(sln, proj.id, folder);
        const createdMod = createModuleFromTemplate(sln, proj.id, 'viewmodel_store', modName, folder);
        if (!createdMod) return toolJsonResult({ error: 'Failed to scaffold ViewModel module' }, true);
        // Start clean inside the newly created module so requested specs are exact
        createdMod.graph.nodes = [];
        createdMod.graph.edges = [];
        targetModuleId = createdMod.id;
      }

      if (targetModuleId) {
        if (!ctx.selectModuleById(targetModuleId)) {
          return toolJsonResult({ error: `Module '${targetModuleId}' not found` }, true);
        }
      }

      const graph = ctx.getGraph();
      const createdIds: Record<string, string> = {};
      const stateNodesByName = new Map<string, GraphNode>();

      // Index any existing state/computed nodes so wiring works on updates too
      for (const existing of graph.nodes) {
        if (existing.kind === 'state' || existing.kind === 'computed' || existing.kind === 'predicate') {
          stateNodesByName.set(existing.name, existing);
        }
      }

      const addItem = (kind: NodeKind, rawName: string, props: Record<string, unknown>): GraphNode => {
        const idx = graph.nodes.filter((n) => n.kind === kind).length + 1;
        const node = createDefaultNode(kind, idx, 80 + ((graph.nodes.length * 60) % 520), 80 + ((graph.nodes.length * 48) % 360));
        node.name = rawName.trim() || node.name;
        Object.assign(node, props);
        node.kind = kind as never;
        graph.nodes.push(node);
        createdIds[node.name] = node.id;
        return node;
      };

      const statesSpec = Array.isArray(args.states) ? (args.states as Array<Record<string, unknown>>) : [];
      for (const s of statesSpec) {
        const leanType = (String(s.leanType || 'Nat') as LeanType) || 'Nat';
        const initValue =
          s.initValue !== undefined ? String(s.initValue) : leanType === 'Bool' ? 'false' : leanType === 'String' ? '""' : '0';
        const node = addItem('state', String(s.name || 'value'), { leanType, initValue });
        stateNodesByName.set(node.name, node);
      }

      const wireReferencedStates = (expr: string, targetNode: GraphNode) => {
        const targetInputs = getNodePorts(targetNode).inputs;
        const valInput = targetInputs.find((p) => p.portType === 'AnyValue' || p.portType === 'Display' || p.portType === 'Nat' || p.portType === 'Int' || p.portType === 'Bool' || p.portType === 'String');
        if (!valInput) return;
        for (const [stName, stNode] of stateNodesByName.entries()) {
          if (stNode.id === targetNode.id) continue;
          const re = new RegExp(`\\b${stName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
          if (re.test(expr)) {
            const outPort = getNodePorts(stNode).outputs[0];
            if (outPort) tryConnectSafe(graph, stNode.id, outPort.id, targetNode.id, valInput.id);
          }
        }
      };

      for (const c of Array.isArray(args.computeds) ? (args.computeds as Array<Record<string, unknown>>) : []) {
        const expr = String(c.expr || '0');
        const node = addItem('computed', String(c.name || 'derived'), {
          leanType: (String(c.leanType || 'Nat') as LeanType) || 'Nat',
          expr
        });
        stateNodesByName.set(node.name, node);
        wireReferencedStates(expr, node);
      }

      for (const p of Array.isArray(args.predicates) ? (args.predicates as Array<Record<string, unknown>>) : []) {
        const expr = String(p.expr || 'true');
        const node = addItem('predicate', String(p.name || 'isValid'), { expr });
        stateNodesByName.set(node.name, node);
        wireReferencedStates(expr, node);
      }

      for (const v of Array.isArray(args.validators) ? (args.validators as Array<Record<string, unknown>>) : []) {
        const rules = Array.isArray(v.rules)
          ? (v.rules as Array<Record<string, unknown>>).map((r) => ({
              label: String(r.label || 'Rule'),
              expr: String(r.expr || 'true'),
              message: String(r.message || 'Validation failed')
            }))
          : [{ label: 'NonEmpty', expr: 'true', message: 'Required' }];
        addItem('validator', String(v.name || 'FormValidator'), { rules });
      }

      for (const a of Array.isArray(args.actions) ? (args.actions as Array<Record<string, unknown>>) : []) {
        const expr = String(a.expr || '');
        const node = addItem('action', String(a.name || 'Update'), { expr });
        wireReferencedStates(expr, node);
      }

      for (const inv of Array.isArray(args.invariants) ? (args.invariants as Array<Record<string, unknown>>) : []) {
        const expr = String(inv.expr || 'true');
        const node = addItem('invariant', String(inv.name || 'invSafe'), { expr });
        wireReferencedStates(expr, node);
      }

      for (const fsm of Array.isArray(args.stateMachines) ? (args.stateMachines as Array<Record<string, unknown>>) : []) {
        const stList = Array.isArray(fsm.states) ? fsm.states.map(String) : ['Idle', 'Active', 'Done'];
        const initSt = String(fsm.initialState || stList[0] || 'Idle');
        const transitions: StateMachineTransition[] = Array.isArray(fsm.transitions)
          ? (fsm.transitions as Array<Record<string, unknown>>).map((t) => ({
              from: String(t.from || initSt),
              to: String(t.to || stList[stList.length - 1] || 'Done'),
              event: String(t.event || 'Next'),
              ...(typeof t.guard === 'string' && t.guard ? { guard: t.guard } : {}),
              ...(typeof t.effect === 'string' && t.effect ? { effect: t.effect } : {})
            }))
          : [];
        addItem('state_machine', String(fsm.name || 'WorkflowFSM'), {
          states: stList,
          initialState: initSt,
          terminalStates: Array.isArray(fsm.terminalStates) ? fsm.terminalStates.map(String) : [],
          transitions
        });
      }

      const layoutMode = (typeof args.autoLayout === 'string' ? args.autoLayout : 'grouped') as LayoutMode;
      applyLayoutMode(graph.nodes, graph.edges, layoutMode);
      ctx.syncActiveGraphToSolution();
      const ver = verifyGraph(graph);

      return toolJsonResult({
        built: true,
        moduleId: ctx.getActiveModuleId(),
        moduleTitle: graph.title,
        createdCount: Object.keys(createdIds).length,
        createdIds,
        nodeCount: graph.nodes.length,
        edgeCount: graph.edges.length,
        errorCount: ver.diagnostics.filter((d) => d.severity === 'error').length,
        diagnostics: ver.diagnostics
      });
    }

    case 'build_view_ui': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      let targetModuleId = typeof args.moduleId === 'string' ? args.moduleId : undefined;

      if (args.createModule) {
        const proj = resolveProjectRef(sln, typeof args.projectId === 'string' ? args.projectId : undefined);
        if (!proj) return toolJsonResult({ error: 'No project available in active Solution' }, true);
        const modName = String(args.name || 'GeneratedView').trim() || 'GeneratedView';
        const folder = typeof args.folder === 'string' && args.folder.trim() ? args.folder.trim() : 'Views';
        createFolderInProject(sln, proj.id, folder);
        const createdMod = createModuleFromTemplate(sln, proj.id, 'screen_dashboard', modName, folder);
        if (!createdMod) return toolJsonResult({ error: 'Failed to create View module' }, true);
        createdMod.graph.nodes = [];
        createdMod.graph.edges = [];
        targetModuleId = createdMod.id;
      }

      if (targetModuleId) {
        if (!ctx.selectModuleById(targetModuleId)) {
          return toolJsonResult({ error: `Module '${targetModuleId}' not found` }, true);
        }
      }

      const graph = ctx.getGraph();
      if (args.replaceExistingViews) {
        const keepIds = new Set(graph.nodes.filter((n) => n.category !== 'view').map((n) => n.id));
        graph.nodes = graph.nodes.filter((n) => keepIds.has(n.id));
        graph.edges = graph.edges.filter((e) => keepIds.has(e.fromNode) && keepIds.has(e.toNode));
      }

      const tree = args.tree as Record<string, unknown> | undefined;
      if (!tree || typeof tree.kind !== 'string') {
        return toolJsonResult({ error: 'tree object with a valid root kind (e.g. "container" or "card") is required' }, true);
      }

      let styleNode: StyleTokenNode | null = null;
      if (args.styleToken && typeof args.styleToken === 'object') {
        const st = args.styleToken as Record<string, unknown>;
        const bgHex = String(st.bgHex || '#0f172a');
        const fgHex = String(st.fgHex || pickHighContrastFg(bgHex, 45));
        const count = graph.nodes.filter((n) => n.kind === 'style').length + 1;
        styleNode = createDefaultNode('style', count, 80, 80) as StyleTokenNode;
        styleNode.name = String(st.name || 'SurfaceStyle');
        styleNode.tokenName = sanitizeIdent(styleNode.name);
        styleNode.bgHex = bgHex;
        styleNode.fgHex = fgHex;
        if (typeof st.accentHex === 'string') styleNode.accentHex = st.accentHex;
        graph.nodes.push(styleNode);
      }

      // Index existing ViewModel nodes by name for automatic bindings
      const byName = new Map<string, GraphNode>();
      for (const n of graph.nodes) byName.set(n.name.toLowerCase(), n);

      const createdNodes: Array<{ id: string; kind: NodeKind; name: string }> = [];
      let wiredBindings = 0;

      const buildNodeRecursive = (spec: Record<string, unknown>, parentNode: GraphNode | null): GraphNode | null => {
        const kind = String(spec.kind || 'container') as NodeKind;
        if (!ctx.allNodeKinds.includes(kind)) return null;
        const count = graph.nodes.filter((n) => n.kind === kind).length + 1;
        const node = createDefaultNode(kind, count, 120, 120);
        if (typeof spec.name === 'string' && spec.name.trim()) node.name = spec.name.trim();
        if (spec.props && typeof spec.props === 'object') {
          const { id: _id, kind: _k, category: _c, ...safe } = spec.props as Record<string, unknown>;
          void _id;
          void _k;
          void _c;
          Object.assign(node, safe);
        }
        // Ensure accessible labels on interactive controls
        if ((kind === 'button' || kind === 'input' || kind === 'slider' || kind === 'toggle') && !(node as { label?: string }).label) {
          (node as { label?: string }).label = node.name;
        }
        graph.nodes.push(node);
        createdNodes.push({ id: node.id, kind, name: node.name });
        byName.set(node.name.toLowerCase(), node);

        if (parentNode) {
          tryConnectSafe(graph, parentNode.id, 'children', node.id, 'parent');
        } else if (styleNode) {
          tryConnectSafe(graph, styleNode.id, 'style', node.id, 'style');
        }

        // Bindings: { value: "cpuLoad", text: "summary", disabled: "isFull", onClick: "AddLoad" }
        if (spec.bind && typeof spec.bind === 'object') {
          const bindMap = spec.bind as Record<string, unknown>;
          for (const [portKey, targetRef] of Object.entries(bindMap)) {
            const refName = String(targetRef || '').trim().toLowerCase();
            if (!refName) continue;
            const target = byName.get(refName) ?? graph.nodes.find((n) => n.id === targetRef);
            if (!target) continue;
            if (portKey === 'onClick' || portKey === 'onChange' || portKey === 'onSubmit') {
              const outPort = getNodePorts(node).outputs.find((p) => p.id === portKey || p.portType === 'Event')?.id;
              const inPort = getNodePorts(target).inputs.find((p) => p.id === 'trigger' || p.portType === 'Event')?.id;
              if (outPort && inPort && tryConnectSafe(graph, node.id, outPort, target.id, inPort)) wiredBindings++;
            } else {
              const outPort = getNodePorts(target).outputs[0]?.id;
              const inPort = getNodePorts(node).inputs.find((p) => p.id === portKey)?.id;
              if (outPort && inPort && tryConnectSafe(graph, target.id, outPort, node.id, inPort)) wiredBindings++;
            }
          }
        }

        const kids = Array.isArray(spec.children) ? (spec.children as Array<Record<string, unknown>>) : [];
        for (const childSpec of kids) {
          buildNodeRecursive(childSpec, node);
        }
        return node;
      };

      const rootNode = buildNodeRecursive(tree, null);
      const layoutMode = (typeof args.autoLayout === 'string' ? args.autoLayout : 'grouped') as LayoutMode;
      applyLayoutMode(graph.nodes, graph.edges, layoutMode);
      ctx.syncActiveGraphToSolution();
      const ver = verifyGraph(graph);

      return toolJsonResult({
        built: true,
        moduleId: ctx.getActiveModuleId(),
        moduleTitle: graph.title,
        rootNodeId: rootNode?.id ?? null,
        createdNodes,
        wiredBindings,
        nodeCount: graph.nodes.length,
        edgeCount: graph.edges.length,
        errorCount: ver.diagnostics.filter((d) => d.severity === 'error').length,
        diagnostics: ver.diagnostics
      });
    }

    case 'build_proof_suite': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      let targetModuleId = typeof args.moduleId === 'string' ? args.moduleId : undefined;

      if (args.createModule) {
        const proj = resolveProjectRef(sln, typeof args.projectId === 'string' ? args.projectId : undefined);
        if (!proj) return toolJsonResult({ error: 'No project available in active Solution' }, true);
        const modName = String(args.name || 'DomainProofs').trim() || 'DomainProofs';
        const folder = typeof args.folder === 'string' && args.folder.trim() ? args.folder.trim() : 'Proofs';
        createFolderInProject(sln, proj.id, folder);
        const createdMod = createModuleFromTemplate(sln, proj.id, 'proof_workspace', modName, folder);
        if (!createdMod) return toolJsonResult({ error: 'Failed to create Proof module' }, true);
        targetModuleId = createdMod.id;
      }

      if (targetModuleId && !ctx.selectModuleById(targetModuleId)) {
        return toolJsonResult({ error: `Module '${targetModuleId}' not found` }, true);
      }

      const graph = ctx.getGraph();
      const created: Array<{ id: string; kind: NodeKind; name: string }> = [];

      const pushNode = <T extends GraphNode>(kind: NodeKind, nameStr: string, patch: Partial<T>) => {
        const idx = graph.nodes.filter((n) => n.kind === kind).length + 1;
        const node = createDefaultNode(kind, idx, 100, 100) as T;
        node.name = nameStr.trim() || node.name;
        Object.assign(node, patch);
        node.kind = kind as never;
        graph.nodes.push(node);
        created.push({ id: node.id, kind, name: node.name });
        return node;
      };

      for (const t of Array.isArray(args.types) ? (args.types as Array<Record<string, unknown>>) : []) {
        pushNode<LeanTypeNode>('lean_type', String(t.name || 'DomainState'), {
          declKind: (String(t.declKind || 'structure') as LeanTypeNode['declKind']) || 'structure',
          typeParams: typeof t.params === 'string' ? t.params : typeof t.typeParams === 'string' ? t.typeParams : '',
          body: String(t.body || '  value : Nat')
        });
      }
      for (const d of Array.isArray(args.defs) ? (args.defs as Array<Record<string, unknown>>) : []) {
        pushNode<LeanDefNode>('lean_def', String(d.name || 'clampValue'), {
          params: String(d.params || '(x : Nat) (cap : Nat)'),
          returnType: String(d.returnType || 'Nat'),
          body: String(d.body || 'Nat.min cap x'),
          appExpr: typeof d.appExpr === 'string' ? d.appExpr : ''
        });
      }
      for (const th of Array.isArray(args.theorems) ? (args.theorems as Array<Record<string, unknown>>) : []) {
        pushNode<LeanTheoremNode>('lean_theorem', String(th.name || 'safety_holds'), {
          declKind: (String(th.declKind || 'theorem') as LeanTheoremNode['declKind']) || 'theorem',
          params: typeof th.params === 'string' ? th.params : '',
          statement: String(th.statement || 'True'),
          tactics: String(th.tactics || 'trivial'),
          customImports: Array.isArray(th.customImports) ? th.customImports.map(String) : []
        });
      }
      for (const tac of Array.isArray(args.tactics) ? (args.tactics as Array<Record<string, unknown>>) : []) {
        pushNode<LeanTacticNode>('lean_tactic', String(tac.name || 'leanui_auto'), {
          declKind: (String(tac.declKind || 'macro') as LeanTacticNode['declKind']) || 'macro',
          pattern: String(tac.pattern || '"leanui_auto" : tactic'),
          expansion: String(tac.expansion || tac.body || '`(tactic| first | omega | simp | decide | trivial)')
        });
      }
      for (const inv of Array.isArray(args.invariants) ? (args.invariants as Array<Record<string, unknown>>) : []) {
        pushNode('invariant', String(inv.name || 'invSafety'), { expr: String(inv.expr || 'true') } as Partial<GraphNode>);
      }
      for (const pr of Array.isArray(args.proofRules) ? (args.proofRules as Array<Record<string, unknown>>) : []) {
        pushNode<ProofRuleNode>('proof_rule', String(pr.name || 'ruleSafety'), {
          ruleKind: (String(pr.ruleKind || 'invariant') as ProofRuleKind) || 'invariant',
          preconditionExpr: String(pr.preconditionExpr || 'true'),
          expr: String(pr.expr || 'true'),
          ...(typeof pr.targetActionName === 'string' ? { targetActionName: pr.targetActionName } : {}),
          ...(Array.isArray(pr.witnessActions) ? { witnessActions: pr.witnessActions.map(String) } : {}),
          ...(typeof pr.description === 'string' ? { description: pr.description } : {})
        });
      }

      applyLayoutMode(graph.nodes, graph.edges, 'grouped');
      ctx.syncActiveGraphToSolution();
      const staticVer = verifyGraph(graph);
      let leanResult: unknown = null;
      if (args.verifyWithLean) {
        const leanCode = generateLeanSpec(graph, { importLeanUI: true });
        leanResult = await verifyLeanCode(leanCode, { leanProjectDir: ctx.leanProjectDir });
      }

      return toolJsonResult({
        built: true,
        moduleId: ctx.getActiveModuleId(),
        moduleTitle: graph.title,
        createdCount: created.length,
        created,
        staticErrorCount: staticVer.diagnostics.filter((d) => d.severity === 'error').length,
        diagnostics: staticVer.diagnostics,
        ...(leanResult ? { leanProof: leanResult } : {})
      });
    }

    case 'manage_data_nodes': {
      const graph = ctx.getGraph();
      const action = String(args.action ?? 'create_source');

      if (action === 'create_source') {
        const idx = graph.nodes.filter((n) => n.kind === 'datasource').length + 1;
        const src = createDefaultNode('datasource', idx, 80, 120) as DataSourceNode;
        src.name = String(args.name || `DataSource${idx}`);
        if (typeof args.provider === 'string') src.provider = args.provider as DataSourceProvider;
        if (typeof args.endpoint === 'string') src.endpoint = args.endpoint;
        if (typeof args.itemName === 'string') src.itemName = args.itemName;
        if (Array.isArray(args.schema)) src.schema = args.schema as DataSourceNode['schema'];
        if (Array.isArray(args.seedRows)) src.seedRows = args.seedRows as DataSourceNode['seedRows'];
        graph.nodes.push(src);
        ctx.syncActiveGraphToSolution();
        return toolJsonResult({ created: true, node: src, ports: getNodePorts(src) });
      }

      if (action === 'create_query') {
        const idx = graph.nodes.filter((n) => n.kind === 'data_query').length + 1;
        const qNode = createDefaultNode('data_query', idx, 320, 120) as DataQueryNode;
        qNode.name = String(args.name || `DataQuery${idx}`);
        if (typeof args.itemName === 'string') qNode.itemName = args.itemName;
        if (typeof args.whereExpr === 'string') qNode.whereExpr = args.whereExpr;
        if (typeof args.sortBy === 'string') qNode.sortBy = args.sortBy;
        if (args.sortDir === 'asc' || args.sortDir === 'desc') qNode.sortDir = args.sortDir;
        if (typeof args.limit === 'number') qNode.limit = args.limit;
        graph.nodes.push(qNode);
        let wiredFromSource = false;
        if (typeof args.sourceNodeId === 'string') {
          wiredFromSource = tryConnectSafe(graph, args.sourceNodeId, 'rows', qNode.id, 'source');
        }
        ctx.syncActiveGraphToSolution();
        return toolJsonResult({ created: true, node: qNode, wiredFromSource, ports: getNodePorts(qNode) });
      }

      if (action === 'wire_pipeline') {
        const srcId = String(args.sourceNodeId ?? '');
        const qryId = String(args.queryNodeId ?? '');
        const viewId = String(args.targetViewNodeId ?? '');
        const edgesCreated: string[] = [];
        if (srcId && qryId && tryConnectSafe(graph, srcId, 'rows', qryId, 'source')) {
          edgesCreated.push(`${srcId}.rows -> ${qryId}.source`);
        }
        const upstreamId = qryId || srcId;
        if (upstreamId && viewId) {
          const targetView = getNodeById(graph.nodes, viewId);
          const inPort = targetView
            ? getNodePorts(targetView).inputs.find((p) => p.id === 'rows' || p.id === 'items' || p.id === 'data' || p.portType === 'List')?.id
            : undefined;
          if (inPort && tryConnectSafe(graph, upstreamId, 'rows', viewId, inPort)) {
            edgesCreated.push(`${upstreamId}.rows -> ${viewId}.${inPort}`);
          }
        }
        ctx.syncActiveGraphToSolution();
        return toolJsonResult({ wired: edgesCreated.length > 0, edgesCreated });
      }

      return toolJsonResult({ error: `Unknown manage_data_nodes action '${action}'` }, true);
    }

    case 'manage_state_machine': {
      const graph = ctx.getGraph();
      const states = Array.isArray(args.states) ? args.states.map(String) : ['Idle', 'Running', 'Done'];
      const initialState = String(args.initialState || states[0] || 'Idle');
      const terminalStates = Array.isArray(args.terminalStates) ? args.terminalStates.map(String) : [];
      const transitions: StateMachineTransition[] = Array.isArray(args.transitions)
        ? (args.transitions as Array<Record<string, unknown>>).map((t) => ({
            from: String(t.from || initialState),
            to: String(t.to || states[states.length - 1] || initialState),
            event: String(t.event || 'Next'),
            ...(typeof t.guard === 'string' && t.guard ? { guard: t.guard } : {}),
            ...(typeof t.effect === 'string' && t.effect ? { effect: t.effect } : {})
          }))
        : [];

      let fsm =
        typeof args.nodeId === 'string'
          ? (graph.nodes.find((n) => n.kind === 'state_machine' && (n.id === args.nodeId || n.name === args.nodeId)) as
              | StateMachineNode
              | undefined)
          : undefined;
      let created = false;
      if (!fsm) {
        const idx = graph.nodes.filter((n) => n.kind === 'state_machine').length + 1;
        fsm = createDefaultNode('state_machine', idx, 160, 140) as StateMachineNode;
        graph.nodes.push(fsm);
        created = true;
      }
      fsm.name = String(args.name || fsm.name);
      fsm.states = states;
      fsm.initialState = initialState;
      fsm.terminalStates = terminalStates;
      fsm.transitions = transitions;

      const simTrace: Array<Record<string, unknown>> = [];
      if (Array.isArray(args.simulateEvents) && args.simulateEvents.length > 0) {
        let rtState: Record<string, string | number | boolean> = { [fsm.name]: fsm.initialState };
        for (const ev of args.simulateEvents.map(String)) {
          const beforeSt = String(rtState[fsm.name] ?? fsm.initialState);
          const nextRt = advanceStateMachine(graph, fsm.id, rtState, ev);
          const afterSt = String(nextRt[fsm.name] ?? beforeSt);
          simTrace.push({ event: ev, from: beforeSt, to: afterSt, transitioned: afterSt !== beforeSt });
          rtState = nextRt as Record<string, string | number | boolean>;
        }
      }

      ctx.syncActiveGraphToSolution();
      const ver = verifyGraph(graph);
      return toolJsonResult({
        created,
        node: fsm,
        simulation: simTrace,
        errorCount: ver.diagnostics.filter((d) => d.severity === 'error').length
      });
    }

    case 'manage_module_contracts': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const action = String(args.action ?? 'list_exports');

      const findMod = (idOrName?: string) => {
        if (!idOrName) {
          const activeId = ctx.getActiveModuleId();
          return activeId ? findModuleInSolution(sln, activeId) : null;
        }
        return (
          findModuleInSolution(sln, idOrName) ??
          getAllModules(sln).find((m) => m.module.name.toLowerCase() === idOrName.toLowerCase()) ??
          null
        );
      };

      if (action === 'list_exports') {
        const found = findMod(typeof args.moduleId === 'string' ? args.moduleId : undefined);
        if (!found) return toolJsonResult({ error: `Module '${args.moduleId}' not found` }, true);
        return toolJsonResult({
          projectId: found.project.id,
          moduleId: found.module.id,
          moduleName: found.module.name,
          kind: found.module.kind,
          exports: extractModuleExports(found.module)
        });
      }

      if (action === 'add_module_ref') {
        const target = findMod(typeof args.moduleId === 'string' ? args.moduleId : typeof args.targetModuleId === 'string' ? args.targetModuleId : undefined);
        if (!target) return toolJsonResult({ error: 'Target module not found' }, true);
        const graph = ctx.getGraph();
        const idx = graph.nodes.filter((n) => n.kind === 'module_ref').length + 1;
        const refNode = createDefaultNode('module_ref', idx, 80, 80) as ModuleRefNode;
        const exportsList = extractModuleExports(target.module);
        const symbol = typeof args.importedSymbol === 'string' && args.importedSymbol.trim() ? args.importedSymbol.trim() : exportsList[0]?.name || 'state';
        refNode.name = `${target.module.name}_${symbol}`;
        refNode.targetModuleId = target.module.id;
        refNode.targetProjectId = target.project.id;
        refNode.targetModuleName = target.module.name;
        refNode.importedSymbol = symbol;
        graph.nodes.push(refNode);
        ctx.syncActiveGraphToSolution();
        return toolJsonResult({ added: true, node: refNode, targetExports: exportsList });
      }

      if (action === 'bind_modules') {
        const src = findMod(typeof args.sourceModuleId === 'string' ? args.sourceModuleId : undefined);
        const dst = findMod(typeof args.targetModuleId === 'string' ? args.targetModuleId : undefined);
        if (!src || !dst) return toolJsonResult({ error: 'Both sourceModuleId and targetModuleId must resolve to modules in the active Solution' }, true);
        const kind = (String(args.linkKind || 'state_sync') as WorkflowLinkKind) || 'state_sync';
        const srcExports = extractModuleExports(src.module);
        const dstExports = extractModuleExports(dst.module);
        const fromPort = typeof args.importedSymbol === 'string' && args.importedSymbol ? args.importedSymbol : srcExports[0]?.name || 'output';
        const toPort = dstExports[0]?.name || 'input';
        const link = addWorkflowLink(sln, {
          fromModuleId: src.module.id,
          fromPort,
          toModuleId: dst.module.id,
          toPort,
          kind,
          label: typeof args.label === 'string' && args.label ? args.label : `${src.module.name} → ${dst.module.name}`
        });
        return toolJsonResult({ bound: true, link });
      }

      return toolJsonResult({ error: `Unknown manage_module_contracts action '${action}'` }, true);
    }

    case 'auto_fix_diagnostics': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const scope = String(args.scope ?? 'solution');
      const dryRun = Boolean(args.dryRun);
      const fixContrast = args.fixContrast !== false;
      const fixLabels = args.fixLabels !== false;
      const fixWorkflows = args.fixWorkflows !== false;
      const applyGrouped = Boolean(args.applyGroupedLayout);

      const beforeErrors =
        scope === 'graph'
          ? verifyGraph(ctx.getGraph()).diagnostics.filter((d) => d.severity === 'error').length
          : verifySolution(sln).errorCount;

      const fixes: Array<{ moduleName: string; nodeId?: string; kind: string; detail: string }> = [];
      const targetGraphs: Array<{ name: string; graph: SpecGraph }> =
        scope === 'graph'
          ? [{ name: ctx.getGraph().title, graph: ctx.getGraph() }]
          : getAllModules(sln).map((m) => ({ name: m.module.name, graph: m.module.graph }));

      for (const item of targetGraphs) {
        for (const node of item.graph.nodes) {
          if (fixContrast && node.kind === 'style') {
            const st = node as StyleTokenNode;
            const minX10 = st.minContrastX10 ?? 45;
            const ratioX10 = computeWcagContrastX10(st.fgHex || '#000000', st.bgHex || '#ffffff');
            if (ratioX10 < minX10) {
              const repairedFg = pickHighContrastFg(st.bgHex || '#ffffff', minX10);
              const newRatioX10 = computeWcagContrastX10(repairedFg, st.bgHex || '#ffffff');
              fixes.push({
                moduleName: item.name,
                nodeId: st.id,
                kind: 'wcag_contrast',
                detail: `Style '${st.name}': fgHex ${st.fgHex} -> ${repairedFg} (${formatContrastRatio(ratioX10)} -> ${formatContrastRatio(newRatioX10)})`
              });
              if (!dryRun) st.fgHex = repairedFg;
            }
          }
          if (fixLabels && (node.kind === 'button' || node.kind === 'input' || node.kind === 'slider' || node.kind === 'toggle')) {
            const labeled = node as GraphNode & { label?: string; ariaLabel?: string };
            if (!labeled.label?.trim() && !labeled.ariaLabel?.trim()) {
              fixes.push({
                moduleName: item.name,
                nodeId: node.id,
                kind: 'a11y_label',
                detail: `Added accessible label '${node.name}' on ${node.kind}`
              });
              if (!dryRun) {
                labeled.label = node.name;
                labeled.ariaLabel = node.name;
              }
            }
          }
        }
        if (applyGrouped && item.graph.nodes.length > 0 && !dryRun) {
          applyLayoutMode(item.graph.nodes, item.graph.edges, 'grouped');
        }
      }

      if (scope === 'solution' && fixWorkflows) {
        const modIds = new Set(getAllModules(sln).map((m) => m.module.id));
        for (const wf of [...sln.workflows]) {
          if (!modIds.has(wf.fromModuleId) || !modIds.has(wf.toModuleId)) {
            fixes.push({
              moduleName: sln.name,
              kind: 'broken_workflow',
              detail: `Removed dangling workflow link '${wf.id}' (${wf.fromModuleId} -> ${wf.toModuleId})`
            });
            if (!dryRun) removeWorkflowLink(sln, wf.id);
          }
        }
      }

      if (!dryRun && scope === 'solution' && ctx.getActiveModuleId()) {
        const active = findModuleInSolution(sln, ctx.getActiveModuleId()!);
        if (active) ctx.setGraph(cloneGraph(active.module.graph));
      }

      const afterErrors =
        scope === 'graph'
          ? verifyGraph(ctx.getGraph()).diagnostics.filter((d) => d.severity === 'error').length
          : verifySolution(sln).errorCount;

      return toolJsonResult({
        scope,
        dryRun,
        fixCount: fixes.length,
        beforeErrors,
        afterErrors,
        fixes
      });
    }

    case 'render_genui_card': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const kind = String(args.kind ?? 'kpi_dashboard');
      const targetMod =
        typeof args.moduleId === 'string'
          ? findModuleInSolution(sln, args.moduleId)?.module ?? getAllModules(sln).find((m) => m.module.name === args.moduleId)?.module
          : ctx.getActiveModuleId()
            ? findModuleInSolution(sln, ctx.getActiveModuleId()!)?.module
            : null;
      const targetGraph = targetMod ? resolveModuleGraph(sln, targetMod.id, targetMod.graph) : ctx.getGraph();
      const verSln = verifySolution(sln);
      const arch = analyzeSolutionArchitecture(sln);

      const baseCard: Record<string, unknown> = {
        id: uid('genui'),
        kind,
        title: typeof args.title === 'string' && args.title.trim() ? args.title.trim() : undefined,
        subtitle: typeof args.subtitle === 'string' && args.subtitle.trim() ? args.subtitle.trim() : undefined
      };

      if (kind === 'live_preview') {
        const previewGraph =
          args.graph && typeof args.graph === 'object' && Array.isArray((args.graph as SpecGraph).nodes)
            ? (args.graph as SpecGraph)
            : targetGraph;
        const html = generateStandaloneHtml(previewGraph);
        baseCard.title = baseCard.title || `Live Preview · ${previewGraph.title}`;
        baseCard.subtitle = baseCard.subtitle || `${previewGraph.nodes.length} nodes · Live interactive LeanUI runtime`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.moduleName = previewGraph.title;
        baseCard.graph = cloneGraph(previewGraph);
        baseCard.html = html;
      } else if (kind === 'genui_spec_app') {
        const customGraph =
          args.graph && typeof args.graph === 'object' && Array.isArray((args.graph as SpecGraph).nodes)
            ? cloneGraph(args.graph as SpecGraph)
            : cloneGraph(targetGraph);
        const verG = verifyGraph(customGraph);
        const errCnt = verG.diagnostics.filter((d) => d.severity === 'error').length;
        baseCard.title = baseCard.title || `GenUI Live App · ${customGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle || `${customGraph.nodes.length} nodes · ${errCnt === 0 ? '✓ Verified (0 err)' : `${errCnt} err`} · Native LeanUI SpecGraph`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.moduleName = customGraph.title;
        baseCard.graph = customGraph;
        baseCard.errorCount = errCnt;
        baseCard.leanCode = generateLeanSpec(customGraph, { importLeanUI: true });
        baseCard.html = generateStandaloneHtml(customGraph);
      } else if (kind === 'viewmodel_workbench') {
        const states = getNodesByKind(targetGraph.nodes, 'state');
        const computeds = getNodesByKind(targetGraph.nodes, 'computed');
        const actions = getNodesByKind(targetGraph.nodes, 'action');
        const invariants = getNodesByKind(targetGraph.nodes, 'invariant');
        baseCard.title = baseCard.title || `ViewModel Workbench · ${targetGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle || `${states.length} states · ${computeds.length} computed · ${actions.length} actions · ${invariants.length} invariants`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.moduleName = targetGraph.title;
        baseCard.graph = cloneGraph(targetGraph);
      } else if (kind === 'fsm_simulator') {
        let fsmGraph = targetGraph;
        let fsmModId = targetMod?.id ?? ctx.getActiveModuleId();
        let fsms = getNodesByKind(fsmGraph.nodes, 'state_machine') as StateMachineNode[];
        if (fsms.length === 0) {
          for (const entry of getAllModules(sln)) {
            const foundFsms = getNodesByKind(entry.module.graph.nodes, 'state_machine') as StateMachineNode[];
            if (foundFsms.length > 0) {
              fsmGraph = entry.module.graph;
              fsmModId = entry.module.id;
              fsms = foundFsms;
              break;
            }
          }
        }
        baseCard.title = baseCard.title || `FSM Simulator · ${fsmGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle ||
          (fsms.length > 0 ? `${fsms.length} state machine(s) · Interactive live stepping` : 'No state_machine nodes in Solution yet');
        baseCard.moduleId = fsmModId;
        baseCard.graph = cloneGraph(fsmGraph);
        baseCard.fsms = fsms.map((f) => ({
          id: f.id,
          name: f.name,
          states: f.states,
          initialState: f.initialState,
          terminalStates: f.terminalStates ?? [],
          transitions: f.transitions ?? []
        }));
      } else if (kind === 'control_template_showcase') {
        let tplGraph = targetGraph;
        let tplModId = targetMod?.id ?? ctx.getActiveModuleId();
        let tpls = getNodesByKind(tplGraph.nodes, 'control_template') as ControlTemplateNode[];
        if (tpls.length === 0) {
          for (const entry of getAllModules(sln)) {
            const foundTpls = getNodesByKind(entry.module.graph.nodes, 'control_template') as ControlTemplateNode[];
            if (foundTpls.length > 0) {
              tplGraph = entry.module.graph;
              tplModId = entry.module.id;
              tpls = foundTpls;
              break;
            }
          }
        }
        baseCard.title = baseCard.title || `ControlTemplates · ${tplGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle || `${tpls.length} reusable ControlTemplate(s) · Interactive state triggers`;
        baseCard.moduleId = tplModId;
        baseCard.graph = cloneGraph(tplGraph);
        baseCard.templates = tpls.map((t) => ({
          id: t.id,
          name: t.name,
          targetKind: t.targetKind,
          rootContainer: t.rootContainer || 'border',
          propsCount: (t.props ?? []).length,
          partsCount: (t.parts ?? []).length,
          triggers: (t.stateTriggers ?? []).map((tr) => tr.state),
          events: t.events ?? []
        }));
      } else if (kind === 'data_explorer') {
        let dataGraph = targetGraph;
        let dataModId = targetMod?.id ?? ctx.getActiveModuleId();
        let sources = getNodesByKind(dataGraph.nodes, 'datasource') as DataSourceNode[];
        let collections = getNodesByKind(dataGraph.nodes, 'collection');
        if (sources.length === 0 && collections.length === 0) {
          for (const entry of getAllModules(sln)) {
            const s = getNodesByKind(entry.module.graph.nodes, 'datasource') as DataSourceNode[];
            const c = getNodesByKind(entry.module.graph.nodes, 'collection');
            if (s.length > 0 || c.length > 0) {
              dataGraph = entry.module.graph;
              dataModId = entry.module.id;
              sources = s;
              collections = c;
              break;
            }
          }
        }
        const tables: Array<{
          nodeId: string;
          name: string;
          kind: string;
          providerLabel: string;
          columns: string[];
          rows: RuntimeRecord[];
        }> = [];
        for (const ds of sources) {
          const rows = (ds.seedRows ?? []).slice(0, 25);
          const cols =
            ds.schema?.length > 0
              ? ds.schema.map((f) => f.name)
              : rows[0]
                ? Object.keys(rows[0])
                : [];
          tables.push({
            nodeId: ds.id,
            name: ds.name,
            kind: 'datasource',
            providerLabel: DATA_PROVIDER_META[ds.provider]?.label || ds.provider,
            columns: cols,
            rows
          });
        }
        for (const col of collections) {
          const rows = ((col as { initialRows?: RuntimeRecord[] }).initialRows ?? []).slice(0, 25);
          const cols =
            ((col as { schema?: Array<{ name: string }> }).schema ?? []).map((f) => f.name) ||
            (rows[0] ? Object.keys(rows[0]) : []);
          tables.push({
            nodeId: col.id,
            name: col.name,
            kind: 'collection',
            providerLabel: 'Collection State',
            columns: cols,
            rows
          });
        }
        baseCard.title = baseCard.title || `Data & Collections · ${dataGraph.title}`;
        baseCard.subtitle = baseCard.subtitle || `${tables.length} data table(s) · Filter & inspect live rows`;
        baseCard.moduleId = dataModId;
        baseCard.tables = tables;
      } else if (kind === 'code_inspector') {
        const lean = generateLeanSpec(targetGraph, { importLeanUI: true });
        const tsx = generateReactTsx(targetGraph);
        const html = generateStandaloneHtml(targetGraph);
        baseCard.title = baseCard.title || `Verified Code · ${targetGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle ||
          `Lean 4 (${lean.split('\n').length}L) · React TSX (${tsx.split('\n').length}L) · HTML (${html.split('\n').length}L)`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.defaultTarget = typeof args.target === 'string' ? args.target : 'lean';
        baseCard.files = { lean, tsx, html };
      } else if (kind === 'trace_debugger') {
        const actionNodes = getNodesByKind(targetGraph.nodes, 'action');
        const requested =
          Array.isArray(args.traceActions) && args.traceActions.length > 0
            ? args.traceActions.map(String)
            : actionNodes.slice(0, 4).map((a) => a.name);
        let rtState = cloneGraph(computeInitialStateMap(targetGraph));
        const invNodes = getNodesByKind(targetGraph.nodes, 'invariant');
        const evalInvs = (st: typeof rtState) => {
          const env = evaluateFullEnv(targetGraph, st);
          return invNodes.map((inv) => ({
            id: inv.id,
            name: inv.name,
            expr: (inv as { expr?: string }).expr || '',
            holds: Boolean(env[inv.name] ?? true)
          }));
        };
        const frames: Array<{
          step: number;
          action: string;
          state: Record<string, unknown>;
          changedKeys: string[];
          invariants: Array<{ id: string; name: string; expr: string; holds: boolean }>;
          allHold: boolean;
        }> = [];
        const initInvs = evalInvs(rtState);
        frames.push({
          step: 0,
          action: 'Initial State',
          state: cloneGraph(rtState),
          changedKeys: [],
          invariants: initInvs,
          allHold: initInvs.every((i) => i.holds)
        });
        for (let i = 0; i < requested.length; i++) {
          const actName = requested[i];
          const actNode = actionNodes.find((a) => a.name === actName || a.id === actName);
          if (!actNode) continue;
          const prev = rtState;
          const next = applyActionToState(targetGraph, actNode, prev);
          const changedKeys = Object.keys(next).filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(next[k]));
          rtState = next;
          const invs = evalInvs(rtState);
          frames.push({
            step: frames.length,
            action: actNode.name,
            state: cloneGraph(rtState),
            changedKeys,
            invariants: invs,
            allHold: invs.every((x) => x.holds)
          });
        }
        baseCard.title = baseCard.title || `Time-Travel Trace · ${targetGraph.title}`;
        baseCard.subtitle =
          baseCard.subtitle || `${frames.length} step(s) · ${frames.every((f) => f.allHold) ? '✓ All invariants hold' : '✕ Invariant violation detected'}`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.frames = frames;
      } else if (kind === 'guidelines_browser') {
        const topic = (typeof args.topic === 'string' ? args.topic : 'all') as GuidelineTopic;
        baseCard.title = baseCard.title || 'LeanUI Architecture & Agentic Guidelines';
        baseCard.subtitle = baseCard.subtitle || 'Interactive reference — click any topic or MCP tool';
        baseCard.sections = getGuidelinesForTopic(topic);
      } else if (kind === 'solution_map') {
        baseCard.title = baseCard.title || `Solution Architecture · ${sln.name}`;
        baseCard.subtitle =
          baseCard.subtitle || `${sln.projects.length} projects · ${verSln.totalModuleCount} modules · ${sln.workflows.length} workflows`;
        baseCard.solutionName = sln.name;
        baseCard.entryModuleId = sln.entryModuleId;
        baseCard.errorCount = verSln.errorCount;
        baseCard.reachableCount = arch.reachableModuleIds.length;
        baseCard.projects = sln.projects.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          references: p.references ?? [],
          modules: p.modules.map((m) => ({
            id: m.id,
            name: m.name,
            kind: m.kind,
            folder: m.folder,
            nodeCount: m.graph.nodes.length,
            errors: verifyGraph(m.graph).diagnostics.filter((d) => d.severity === 'error').length
          }))
        }));
        baseCard.workflows = sln.workflows.slice(0, 12).map((w) => ({
          id: w.id,
          fromModuleId: w.fromModuleId,
          toModuleId: w.toModuleId,
          kind: w.kind,
          label: w.label
        }));
      } else if (kind === 'proof_matrix') {
        const verG = verifyGraph(targetGraph);
        const invariants = getNodesByKind(targetGraph.nodes, 'invariant');
        const rules = getNodesByKind(targetGraph.nodes, 'proof_rule');
        const theorems = getNodesByKind(targetGraph.nodes, 'lean_theorem');
        baseCard.title = baseCard.title || `Proof & Invariant Matrix · ${targetGraph.title}`;
        baseCard.subtitle = baseCard.subtitle || `${invariants.length} invariants · ${rules.length} rules · ${theorems.length} Lean theorems`;
        baseCard.moduleId = targetMod?.id ?? ctx.getActiveModuleId();
        baseCard.leanCode = generateLeanSpec(targetGraph, { importLeanUI: true });
        baseCard.items = [
          ...invariants.map((n) => ({
            nodeId: n.id,
            name: n.name,
            kind: 'invariant',
            expr: (n as { expr?: string }).expr || '',
            status: verG.diagnostics.some((d) => d.nodeId === n.id && d.severity === 'error') ? 'fail' : 'ok'
          })),
          ...rules.map((n) => ({
            nodeId: n.id,
            name: n.name,
            kind: `proof_rule (${(n as ProofRuleNode).ruleKind})`,
            expr: (n as ProofRuleNode).expr || '',
            status: verG.diagnostics.some((d) => d.nodeId === n.id && d.severity === 'error') ? 'fail' : 'ok'
          })),
          ...theorems.map((n) => ({
            nodeId: n.id,
            name: n.name,
            kind: 'lean_theorem',
            expr: (n as LeanTheoremNode).statement || '',
            status: verG.diagnostics.some((d) => d.nodeId === n.id && d.severity === 'error') ? 'fail' : 'ok'
          }))
        ];
      } else if (kind === 'wcag_palette') {
        const styles = getNodesByKind(targetGraph.nodes, 'style') as StyleTokenNode[];
        baseCard.title = baseCard.title || `WCAG Contrast Palette · ${targetGraph.title}`;
        baseCard.subtitle = baseCard.subtitle || `${styles.length} verified StyleToken(s)`;
        baseCard.swatches = styles.map((s) => {
          const rx10 = computeWcagContrastX10(s.fgHex || '#000000', s.bgHex || '#ffffff');
          const minX10 = s.minContrastX10 ?? 45;
          return {
            nodeId: s.id,
            name: s.name,
            bgHex: s.bgHex || '#ffffff',
            fgHex: s.fgHex || '#000000',
            accentHex: s.accentHex || '#3b82f6',
            ratioText: formatContrastRatio(rx10),
            grade: rx10 >= 70 ? 'AAA' : rx10 >= 45 ? 'AA' : 'FAIL',
            passes: rx10 >= minX10
          };
        });
      } else if (kind === 'action_checklist') {
        baseCard.title = baseCard.title || 'Quick Actions';
        baseCard.actions =
          Array.isArray(args.actions) && args.actions.length > 0
            ? args.actions
            : [
                { label: 'Organize Solution', prompt: 'Organize my solution folders and verify DAG references', icon: '⊞' },
                { label: 'Run Lean 4 Proofs', studioAction: 'prove_lean', icon: 'λ' },
                { label: 'Open App Flow', studioAction: 'open_flow', icon: '⬡' },
                { label: 'Auto-Fix Diagnostics', prompt: 'Run auto_fix_diagnostics across the entire solution', icon: '✓' }
              ];
      } else if (kind === 'diff_summary') {
        const baseKey = typeof args.basePreset === 'string' && args.basePreset in PRESETS ? (args.basePreset as PresetKey) : null;
        if (baseKey) {
          const computedDiff = diffSpecGraphs(clonePreset(baseKey), targetGraph);
          baseCard.title = baseCard.title || `Spec Diff · ${baseKey} → ${targetGraph.title}`;
          baseCard.diff = {
            added: computedDiff.addedNodes.length,
            modified: computedDiff.modifiedNodes.length,
            removed: computedDiff.removedNodes.length,
            addedEdges: computedDiff.addedEdges.length,
            removedEdges: computedDiff.removedEdges.length,
            addedNodes: computedDiff.addedNodes.slice(0, 10).map((n) => ({ id: n.id, name: n.name, kind: n.kind })),
            modifiedNodes: computedDiff.modifiedNodes.slice(0, 10).map((n) => ({ id: n.id, name: n.name, kind: n.kind, fields: n.changedFields })),
            proofChanges: computedDiff.proofChanges.slice(0, 8),
            summary: `${computedDiff.baseTitle} → ${computedDiff.headTitle}`
          };
        } else {
          baseCard.title = baseCard.title || `Changes · ${targetGraph.title}`;
          baseCard.diff = args.diff ?? {
            added: 0,
            modified: 0,
            removed: 0,
            summary: `${targetGraph.nodes.length} nodes · ${targetGraph.edges.length} edges`
          };
        }
      } else if (kind === 'design_studio_card') {
        const audit = auditDesignHeuristics(targetGraph);
        const figma = exportGraphToFigmaBundle(targetGraph);
        baseCard.title = baseCard.title || `Vector Design & Figma Export · ${targetGraph.title}`;
        baseCard.subtitle = baseCard.subtitle || `Heuristic Score ${audit.score}/100 (Grade ${audit.grade}) · ${figma.stats.frames} frames · ${figma.stats.components} components · ${figma.stats.variables} tokens`;
        baseCard.audit = audit;
        baseCard.figmaStats = figma.stats;
        baseCard.designSvg = figma.designSvg;
        baseCard.figmaFileName = figma.fileName;
      } else if (kind === 'interactive_form') {
        baseCard.title = baseCard.title || 'Configure Specification';
        baseCard.fields = Array.isArray(args.fields) ? args.fields : [];
        baseCard.submitPromptTemplate =
          typeof args.submitPromptTemplate === 'string'
            ? args.submitPromptTemplate
            : 'Apply these configuration choices: {{json}}';
      } else {
        // kpi_dashboard
        baseCard.title = baseCard.title || `Solution Telemetry · ${sln.name}`;
        baseCard.subtitle = baseCard.subtitle || `Active module: ${targetGraph.title}`;
        baseCard.metrics =
          Array.isArray(args.metrics) && args.metrics.length > 0
            ? args.metrics
            : [
                { label: 'Projects', value: String(sln.projects.length), tone: 'neutral' },
                { label: 'Modules', value: String(verSln.totalModuleCount), tone: 'neutral' },
                { label: 'Workflows', value: String(sln.workflows.length), tone: 'neutral' },
                { label: 'Errors', value: String(verSln.errorCount), tone: verSln.errorCount === 0 ? 'ok' : 'err' },
                { label: 'Reachable', value: `${arch.reachableModuleIds.length}`, tone: 'ok' },
                { label: 'Nodes', value: String(targetGraph.nodes.length), tone: 'neutral' }
              ];
      }

      return toolJsonResult({ rendered: true, genui: baseCard });
    }

    case 'inspect_folder_clusters': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      const proj = resolveProjectRef(sln, typeof args.projectId === 'string' ? args.projectId : undefined);
      if (!proj) return toolJsonResult({ error: 'Project not found' });
      const graph = computeFolderClusterGraph(sln, proj.id);
      return toolJsonResult({
        projectId: proj.id,
        projectName: proj.name,
        totalModules: proj.modules.length,
        folderCount: graph.clusters.length,
        clusters: graph.clusters,
        edges: graph.edges
      });
    }

    case 'manage_scratchpad': {
      ctx.syncActiveGraphToSolution();
      const sln = ctx.getSolution();
      if (!sln.scratchpads) sln.scratchpads = [];
      const action = String(args.action || 'list');

      const getBoard = (): ScratchpadBoard => {
        if (sln.scratchpads!.length === 0) {
          sln.scratchpads!.push(createAutoScratchpadBoard(sln, 'MCP Scratchpad'));
        }
        const bid = typeof args.boardId === 'string' ? args.boardId : '';
        return sln.scratchpads!.find((b) => b.id === bid) || sln.scratchpads![0];
      };

      if (action === 'list') {
        return toolJsonResult({
          count: sln.scratchpads.length,
          boards: sln.scratchpads.map((b) => ({
            id: b.id,
            name: b.name,
            cardCount: b.cards.length,
            dataNodeCount: b.dataNodes.length,
            wireCount: b.wires.length,
            assertionCount: b.assertions?.length ?? 0
          }))
        });
      }
      if (action === 'list_templates') {
        return toolJsonResult({
          count: SCRATCHPAD_BOARD_TEMPLATES.length,
          templates: SCRATCHPAD_BOARD_TEMPLATES
        });
      }
      if (action === 'create_board') {
        const b = createAutoScratchpadBoard(sln, typeof args.name === 'string' && args.name.trim() ? args.name.trim() : 'New Scratchpad');
        sln.scratchpads.push(b);
        return toolJsonResult({ created: true, board: b });
      }
      if (action === 'create_from_template') {
        const tplId = (String(args.templateId || 'responsive_trio')) as ScratchpadBoardTemplateId;
        const b = createScratchpadBoardFromTemplate(
          sln,
          tplId,
          typeof args.moduleId === 'string' ? args.moduleId : undefined,
          typeof args.name === 'string' && args.name.trim() ? args.name.trim() : undefined
        );
        sln.scratchpads.push(b);
        return toolJsonResult({ created: true, templateId: tplId, board: b });
      }

      const board = getBoard();
      if (action === 'add_assertion') {
        if (!board.assertions) board.assertions = [];
        const kind = (args.assertionKind === 'invariant_fails' || args.assertionKind === 'expr'
          ? args.assertionKind
          : 'invariant_holds') as ScratchpadAssertionKind;
        const ast = {
          id: uid('sp_ast'),
          name: typeof args.name === 'string' && args.name.trim() ? args.name.trim() : `Assert ${kind}`,
          cardId: typeof args.cardId === 'string' && args.cardId.trim() ? args.cardId.trim() : '*',
          kind,
          ...(kind === 'expr' && typeof args.expr === 'string' ? { expr: args.expr } : {}),
          enabled: true
        };
        board.assertions.push(ast);
        return toolJsonResult({ boardId: board.id, addedAssertion: ast });
      }
      if (action === 'run_tests') {
        const report = runScratchpadTestSuite(sln, board);
        return toolJsonResult({ ...report });
      }
      if (action === 'add_card') {
        const modId = String(args.moduleId || sln.activeModuleId || getSolutionGraphIndex(sln).allModules[0]?.module.id || '');
        const entry = getSolutionGraphIndex(sln).moduleById.get(modId);
        if (!entry) return toolJsonResult({ error: `Module '${modId}' not found` });
        const vp = (args.viewport === 'tablet' || args.viewport === 'desktop' ? args.viewport : 'mobile') as 'mobile' | 'tablet' | 'desktop';
        const card: ScratchpadPreviewCard = {
          id: uid('sp_card'),
          moduleId: entry.module.id,
          title: typeof args.name === 'string' && args.name.trim() ? args.name.trim() : entry.module.name,
          x: 420 + (board.cards.length % 3) * 420,
          y: 40 + Math.floor(board.cards.length / 3) * 400,
          width: vp === 'desktop' ? 640 : vp === 'tablet' ? 480 : 340,
          height: 360,
          viewport: vp
        };
        board.cards.push(card);
        return toolJsonResult({ boardId: board.id, addedCard: card });
      }
      if (action === 'add_data') {
        const dk = (args.dataKind === 'scenario' || args.dataKind === 'generator' ? args.dataKind : 'fixture') as ScratchpadDataNode['kind'];
        const values = args.values && typeof args.values === 'object' ? (args.values as Record<string, unknown>) : { count: 0 };
        const dn: ScratchpadDataNode = {
          id: uid('sp_dn'),
          kind: dk,
          title: typeof args.name === 'string' && args.name.trim() ? args.name.trim() : `Test ${dk}`,
          x: 36,
          y: 40 + board.dataNodes.length * 240,
          color: dk === 'scenario' ? '#8b5cf6' : dk === 'generator' ? '#10b981' : '#06b6d4',
          values,
          ...(dk === 'generator' ? { generator: { field: Object.keys(values)[0] || 'count', min: 0, max: 20, step: 2, mode: 'boundary', current: 0 } } : {})
        };
        board.dataNodes.push(dn);
        return toolJsonResult({ boardId: board.id, addedDataNode: dn });
      }
      if (action === 'add_wire') {
        const wire: ScratchpadWire = {
          id: uid('sp_w'),
          fromKind: args.fromKind === 'preview' ? 'preview' : 'data',
          fromNodeId: String(args.fromNodeId || board.dataNodes[0]?.id || ''),
          fromField: String(args.fromField || '*'),
          toCardId: String(args.toCardId || board.cards[0]?.id || ''),
          toField: String(args.toField || '*'),
          ...(typeof args.transformExpr === 'string' && args.transformExpr.trim() ? { transformExpr: args.transformExpr.trim() } : {}),
          label: `${String(args.fromField || '*')} → ${String(args.toField || '*')}`,
          enabled: true
        };
        board.wires.push(wire);
        return toolJsonResult({ boardId: board.id, addedWire: wire });
      }
      if (action === 'set_scenario') {
        const dn = board.dataNodes.find((d) => d.id === String(args.dataNodeId || '')) || board.dataNodes.find((d) => d.kind === 'scenario');
        if (!dn) return toolJsonResult({ error: 'Scenario node not found' });
        dn.activeScenarioId = String(args.scenarioId || dn.scenarios?.[0]?.id || '');
      }
      if (action === 'step_generator') {
        const dn = board.dataNodes.find((d) => d.id === String(args.dataNodeId || '')) || board.dataNodes.find((d) => d.kind === 'generator');
        if (!dn?.generator) return toolJsonResult({ error: 'Generator node not found' });
        stepScratchpadGenerator(dn);
      }

      const evaluated = evaluateScratchpadBoard(sln, board);
      const cards = board.cards.map((c) => {
        const ev = evaluated.get(c.id);
        return {
          cardId: c.id,
          title: c.title,
          moduleId: c.moduleId,
          effectiveState: ev?.effectiveState ?? {},
          wiredFields: ev ? [...ev.wiredFields] : []
        };
      });
      return toolJsonResult({ boardId: board.id, name: board.name, cards });
    }

    case 'generate_vector_design': {
      const prompt = String(args.prompt || 'SaaS Analytics Dashboard');
      const title = typeof args.title === 'string' && args.title.trim() ? args.title.trim() : undefined;
      const generated = generateDesignGraphFromPrompt(prompt, title);
      if (args.applyToActive !== false) {
        ctx.setGraph(generated.graph);
        ctx.syncActiveGraphToSolution();
      }
      const figma = exportGraphToFigmaBundle(generated.graph, generated.theme);
      return toolJsonResult({
        applied: args.applyToActive !== false,
        title: generated.graph.title,
        archetype: generated.archetype,
        theme: generated.theme,
        brandColor: generated.brandColor,
        nodeCount: generated.graph.nodes.length,
        edgeCount: generated.graph.edges.length,
        auditScore: generated.audit.score,
        auditGrade: generated.audit.grade,
        figmaStats: figma.stats,
        summary: generated.summary
      });
    }

    case 'audit_design_heuristics': {
      const g = ctx.getGraph();
      const mode = args.mode === 'Dark' || args.mode === 'Compact' ? args.mode : 'Light';
      let autoFixResult = null;
      if (args.autoFix === true) {
        autoFixResult = autoFixDesignHeuristics(g, mode);
        ctx.setGraph(g);
        ctx.syncActiveGraphToSolution();
      }
      const audit = auditDesignHeuristics(g, mode);
      return toolJsonResult({
        title: g.title,
        mode,
        score: audit.score,
        grade: audit.grade,
        metrics: audit.metrics,
        findings: audit.findings,
        autoFixResult
      });
    }

    case 'export_figma_design': {
      const g = ctx.getGraph();
      const mode = args.mode === 'Dark' || args.mode === 'Compact' ? args.mode : 'Light';
      const scope = args.scope === 'solution' ? 'solution' : 'module';
      const bundle = exportGraphToFigmaBundle(g, mode);
      const figArtifact = exportDesignFile(scope === 'solution' ? ctx.getSolution() : g, 'figma_fig', { mode });
      const includeBin = args.includeBinaryBase64 !== false;
      return toolJsonResult({
        fileName: figArtifact.fileName,
        scope,
        stats: bundle.stats,
        figBinaryBytes: figArtifact.bytes.length,
        figArchiveEntries: figArtifact.archiveEntries,
        ...(includeBin ? { figBinaryBase64: bytesToBase64(figArtifact.bytes) } : {}),
        figmaClipboardHtml: exportGraphToFigmaClipboardHtml(g, { mode }),
        figmaDocumentJsonBytes: bundle.figmaDocumentJson.length,
        figmaPluginCodeBytes: bundle.figmaPluginCode.length,
        figmaPluginManifest: JSON.parse(bundle.figmaPluginManifest),
        dtcgTokens: JSON.parse(bundle.dtcgTokensJson),
        figmaDocumentJson: bundle.figmaDocumentJson,
        figmaPluginCode: bundle.figmaPluginCode,
        designSvg: bundle.designSvg
      });
    }

    case 'import_figma_design': {
      const rawInput = args.figBase64
        ? base64ToBytes(String(args.figBase64))
        : args.clipboardHtml
          ? String(args.clipboardHtml)
          : String(args.figmaJson || '');
      if (!rawInput || (typeof rawInput === 'string' && !rawInput.trim())) {
        return toolJsonResult({ error: 'import_figma_design requires one of figBase64, figmaJson, or clipboardHtml.' }, true);
      }
      const imported = importFigmaToGraph(rawInput, {
        fileName: typeof args.fileName === 'string' ? args.fileName : 'imported.fig',
        pageIndex: typeof args.pageIndex === 'number' ? args.pageIndex : 0,
        autoFixHeuristics: Boolean(args.autoFixHeuristics)
      });
      const applyToActive = args.applyToActive !== false;
      if (applyToActive) {
        ctx.setGraph(imported.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({
        appliedToActive: applyToActive,
        format: imported.format,
        summary: imported.summary,
        stats: imported.stats,
        auditScore: imported.audit.score,
        auditGrade: imported.audit.grade,
        warnings: imported.warnings,
        pageCount: imported.pageGraphs.length,
        nodeCount: imported.graph.nodes.length,
        edgeCount: imported.graph.edges.length
      });
    }

    case 'export_sketch_design': {
      const g = ctx.getGraph();
      const mode = args.mode === 'Dark' || args.mode === 'Compact' ? args.mode : 'Light';
      const scope = args.scope === 'solution' ? 'solution' : 'module';
      const artifact = exportDesignFile(scope === 'solution' ? ctx.getSolution() : g, 'sketch', { mode });
      const jsonBundle = exportGraphToSketchJsonBundle(g, { mode });
      const includeBin = args.includeBinaryBase64 !== false;
      return toolJsonResult({
        fileName: artifact.fileName,
        scope,
        stats: jsonBundle.stats,
        sketchArchiveBytes: artifact.bytes.length,
        sketchArchiveEntries: artifact.archiveEntries,
        ...(includeBin ? { sketchArchiveBase64: bytesToBase64(artifact.bytes) } : {}),
        sketchMeta: jsonBundle.meta,
        sketchDocumentSummary: {
          pageCount: Object.keys(jsonBundle.pages).length,
          swatchCount: jsonBundle.stats.swatches
        }
      });
    }

    case 'import_sketch_design': {
      const rawInput = args.sketchBase64
        ? base64ToBytes(String(args.sketchBase64))
        : String(args.sketchJson || '');
      if (!rawInput || (typeof rawInput === 'string' && !rawInput.trim())) {
        return toolJsonResult({ error: 'import_sketch_design requires either sketchBase64 or sketchJson.' }, true);
      }
      const imported = importSketchToGraph(rawInput, {
        fileName: typeof args.fileName === 'string' ? args.fileName : 'imported.sketch',
        pageIndex: typeof args.pageIndex === 'number' ? args.pageIndex : 0,
        autoFixHeuristics: Boolean(args.autoFixHeuristics)
      });
      const applyToActive = args.applyToActive !== false;
      if (applyToActive) {
        ctx.setGraph(imported.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({
        appliedToActive: applyToActive,
        format: imported.format,
        summary: imported.summary,
        stats: imported.stats,
        auditScore: imported.audit.score,
        auditGrade: imported.audit.grade,
        warnings: imported.warnings,
        pageCount: imported.pageGraphs.length,
        nodeCount: imported.graph.nodes.length,
        edgeCount: imported.graph.edges.length
      });
    }

    case 'inspect_design_file': {
      const rawInput = args.dataBase64 ? base64ToBytes(String(args.dataBase64)) : String(args.text || '');
      if (!rawInput || (typeof rawInput === 'string' && !rawInput.trim())) {
        return toolJsonResult({ error: 'inspect_design_file requires dataBase64 or text.' }, true);
      }
      const info = inspectDesignFile(rawInput, typeof args.fileName === 'string' ? args.fileName : 'design');
      return toolJsonResult({
        detectedFormat: info.detectedFormat,
        documentName: info.document.documentName,
        schemaVersion: info.document.schemaVersion,
        totalLayers: info.totalLayers,
        variableCount: info.document.variables.length,
        pageSummaries: info.pageSummaries,
        archiveEntries: info.archiveEntries,
        warnings: info.document.warnings
      });
    }

    case 'inspect_os_hardware': {
      const g = ctx.getGraph();
      const summary = extractOsHardwareGraphSummary(g);
      const runtime = createInitialOsHardwareRuntime(g);
      return toolJsonResult({
        hasOsHardware: summary.hasOsHardware,
        counts: {
          windows: summary.windows.length,
          clipboards: summary.clipboards.length,
          pickers: summary.pickers.length,
          permissions: summary.permissions.length,
          devices: summary.devices.length,
          touches: summary.touches.length,
          shells: summary.shells.length,
          hwHubs: summary.hwHubs.length,
          mobileHubs: summary.mobileHubs.length,
          notifications: summary.notifications.length
        },
        capabilitiesUsed: summary.capabilitiesUsed,
        runtime
      });
    }

    case 'simulate_os_hardware_event': {
      const g = ctx.getGraph();
      const rt = createInitialOsHardwareRuntime(g);
      const evType = String(args.eventType || '');
      const payload = (args.payload && typeof args.payload === 'object' ? args.payload : {}) as Record<string, unknown>;
      const updated = applyOsHardwareSimEvent(rt, { type: evType, ...payload } as Parameters<typeof applyOsHardwareSimEvent>[1]);
      return toolJsonResult({
        eventType: evType,
        runtime: updated
      });
    }

    case 'inspect_codegen_coverage': {
      const g = ctx.getGraph();
      const coverage = auditGraphFeatureCoverage(g);
      const atomicRuntime = evaluateAtomicRuntime(g);
      return toolJsonResult({
        coverage,
        atomicRuntime,
        totalCatalogKinds: ctx.allNodeKinds.length
      });
    }

    case 'inspect_framework_ux': {
      const g = ctx.getGraph();
      const summary = extractFrameworkUxSummary(g);
      const runtime = createInitialFrameworkUxRuntime(g);
      return toolJsonResult({
        hasFrameworkUx: summary.hasFrameworkUx,
        activePillars: summary.activePillars,
        counts: {
          animations: summary.animations.length,
          routes: summary.routes.length,
          shortcuts: summary.shortcuts.length,
          a11yNodes: summary.a11yNodes.length,
          locales: summary.locales.length,
          breakpoints: summary.breakpoints.length,
          overlays: summary.overlays.length,
          virtualLists: summary.virtualLists.length,
          asyncBoundaries: summary.asyncBoundaries.length
        },
        runtime
      });
    }

    case 'simulate_framework_ux_event': {
      const g = ctx.getGraph();
      const rt = createInitialFrameworkUxRuntime(g);
      const evType = String(args.eventType || '');
      const payload = (args.payload && typeof args.payload === 'object' ? args.payload : {}) as Record<string, unknown>;
      const updated = applyFrameworkUxEvent(rt, { type: evType, ...payload } as Parameters<typeof applyFrameworkUxEvent>[1], g);
      return toolJsonResult({
        eventType: evType,
        runtime: updated
      });
    }

    case 'inspect_llvm_ir': {
      const g = ctx.getGraph();
      const rawIr =
        typeof args.rawIr === 'string' && args.rawIr.trim().length > 0
          ? args.rawIr
          : defaultCodegenRegistry.generateSingle('llvm_ir', g, {
              targetTriple: typeof args.targetTriple === 'string' ? args.targetTriple : 'native_auto',
              optLevel: typeof args.optLevel === 'string' ? args.optLevel : 'O2',
              vectorizeSimd: typeof args.vectorizeSimd === 'string' ? args.vectorizeSimd : 'off',
              debugInfo: typeof args.debugInfo === 'string' ? args.debugInfo : 'none',
              proofCarryingProfile: typeof args.proofCarryingProfile === 'string' ? args.proofCarryingProfile : 'proof_carrying_assume'
            });
      const passes = (
        Array.isArray(args.passes) && args.passes.length > 0
          ? args.passes.map(String)
          : ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']
      ) as LlvmOptPassId[];
      const pipe = runLlvmIrPasses(rawIr, passes);
      return toolJsonResult({
        metrics: pipe.analysis.metrics,
        beforeMetrics: pipe.beforeMetrics,
        instructionDelta: pipe.instructionDelta,
        reductionPct: pipe.reductionPct,
        passLogs: pipe.passLogs,
        diagnostics: pipe.analysis.diagnostics,
        functions: pipe.analysis.functions.map((f) => ({
          name: f.name,
          returnType: f.returnType,
          blockCount: f.blocks.length,
          instructionCount: f.instructionCount,
          cyclomaticComplexity: f.cyclomaticComplexity
        })),
        cfgAscii: renderLlvmCfgAscii(pipe.analysis),
        llvmIr: pipe.outputIr
      });
    }

    case 'convert_llvm_ir_to_lean': {
      const g = ctx.getGraph();
      const usingCustom = typeof args.rawIr === 'string' && args.rawIr.trim().length > 0;
      const rawIr = usingCustom
        ? String(args.rawIr)
        : defaultCodegenRegistry.generateSingle('llvm_ir', g, {
            targetTriple: typeof args.targetTriple === 'string' ? args.targetTriple : 'native_auto',
            optLevel: typeof args.optLevel === 'string' ? args.optLevel : 'O2',
            vectorizeSimd: typeof args.vectorizeSimd === 'string' ? args.vectorizeSimd : 'off',
            debugInfo: typeof args.debugInfo === 'string' ? args.debugInfo : 'none',
            proofCarryingProfile: typeof args.proofCarryingProfile === 'string' ? args.proofCarryingProfile : 'proof_carrying_assume'
          });
      const conv = convertLlvmIrToLean(rawIr, {
        moduleName: typeof args.moduleName === 'string' ? args.moduleName : usingCustom ? undefined : g.title,
        graphRefinement: !usingCustom
          ? {
              graphTitle: g.title || 'App',
              nodeCount: g.nodes.length,
              edgeCount: g.edges.length,
              stateFieldCount: g.nodes.filter((n) => n.kind === 'state').length,
              invariantCount: g.nodes.filter((n) => n.kind === 'invariant').length
            }
          : undefined
      });
      return toolJsonResult({
        moduleName: conv.moduleName,
        stats: conv.stats,
        ownership: conv.ownership,
        theorems: conv.theorems,
        leanCode: conv.leanCode
      });
    }

    case 'verify_graph_ir': {
      const g = ctx.getGraph();
      const graphIr = lowerSpecGraphToGraphIr(g);
      const res = convertGraphIrToLean(graphIr);
      return toolJsonResult({
        moduleName: res.moduleName,
        allValid: graphIr.allValid,
        stats: graphIr.stats,
        checks: graphIr.checks,
        allocLedger: graphIr.allocLedger,
        leanCode: res.leanCode
      });
    }

    case 'validate_llvm_translation': {
      const g = ctx.getGraph();
      const usingCustom = typeof args.rawIr === 'string' && args.rawIr.trim().length > 0;
      const beforeIr = usingCustom
        ? String(args.rawIr)
        : defaultCodegenRegistry.generateSingle('llvm_ir', g, {
            proofCarryingProfile:
              typeof args.proofCarryingProfile === 'string' ? args.proofCarryingProfile : 'proof_carrying_assume'
          });
      const passes = (
        Array.isArray(args.passes) && args.passes.length > 0
          ? args.passes.map(String)
          : ['verify', 'mem2reg', 'instcombine', 'constprop', 'dce', 'simplifycfg']
      ) as LlvmOptPassId[];
      const pipe = runLlvmIrPasses(beforeIr, passes);
      const tv = validateLlvmPassRefinement(beforeIr, pipe.outputIr, {
        moduleName: typeof args.moduleName === 'string' ? args.moduleName : usingCustom ? undefined : g.title,
        appliedRules: pipe.appliedPeepholeRules
      });
      return toolJsonResult({
        moduleName: tv.moduleName,
        refined: tv.refined,
        functionsChecked: tv.functionsChecked,
        vectorsTested: tv.vectorsTested,
        vectorsPassed: tv.vectorsPassed,
        instructionDelta: tv.instructionDelta,
        reductionPct: tv.reductionPct,
        appliedRules: tv.appliedRules,
        theorems: tv.theorems,
        leanCode: tv.leanCode
      });
    }

    case 'audit_llvm_security_wcet': {
      const g = ctx.getGraph();
      const usingCustom = typeof args.rawIr === 'string' && args.rawIr.trim().length > 0;
      const rawIr = usingCustom
        ? String(args.rawIr)
        : defaultCodegenRegistry.generateSingle('llvm_ir', g, {
            proofCarryingProfile:
              typeof args.proofCarryingProfile === 'string' ? args.proofCarryingProfile : 'proof_carrying_assume'
          });
      const audit = auditLlvmSecurityAndWcet(rawIr, {
        moduleName: typeof args.moduleName === 'string' ? args.moduleName : usingCustom ? undefined : g.title,
        secretParams: Array.isArray(args.secretParams) ? args.secretParams.map(String) : undefined,
        maxStackBytes: typeof args.maxStackBytes === 'number' ? args.maxStackBytes : 512,
        maxWcetCycles: typeof args.maxWcetCycles === 'number' ? args.maxWcetCycles : 4096,
        forbidHeap: typeof args.forbidHeap === 'boolean' ? args.forbidHeap : true,
        forbidCycles: typeof args.forbidCycles === 'boolean' ? args.forbidCycles : true
      });
      return toolJsonResult({
        moduleName: audit.moduleName,
        overallSafe: audit.overallSafe,
        constantTime: {
          constantTimeSafe: audit.constantTime.constantTimeSafe,
          secretBranchLeaks: audit.constantTime.secretBranchLeaks,
          secretCacheIndexLeaks: audit.constantTime.secretCacheIndexLeaks,
          secretVarLatencyDivs: audit.constantTime.secretVarLatencyDivs
        },
        wcet: {
          overallSafe: audit.wcet.overallSafe,
          maxObservedStackBytes: audit.wcet.maxObservedStackBytes,
          maxObservedWcetCycles: audit.wcet.maxObservedWcetCycles,
          totalHeapCalls: audit.wcet.totalHeapCalls,
          cyclicFunctions: audit.wcet.cyclicFunctions,
          policy: audit.wcet.policy
        },
        diagnostics: audit.diagnostics,
        theorems: audit.theorems,
        leanCode: audit.leanCode
      });
    }

    case 'compile_lui_code': {
      const source = String(args.source ?? '');
      const full = compileLuiFullPipeline(source);
      if (args.applyToActiveGraph === true && full.compile.ok) {
        ctx.setGraph(full.compile.graph);
        ctx.syncActiveGraphToSolution();
      }
      return toolJsonResult({
        ok: full.compile.ok,
        allCertified: full.allCertified,
        stats: full.compile.stats,
        diagnostics: full.compile.diagnostics,
        roundTripMatches: full.compilerProof.roundTripMatches,
        compilerTheorems: full.compilerProof.theorems,
        graphIrChecks: full.graphIr.theorems,
        compilerProofLean: full.compilerProof.leanCode,
        graph: full.compile.graph
      });
    }

    case 'export_graph_to_lui': {
      const g = ctx.getGraph();
      const lui = printSpecGraphToLui(g, {
        includeLayout: typeof args.includeLayout === 'boolean' ? args.includeLayout : true,
        sectionComments: typeof args.sectionComments === 'boolean' ? args.sectionComments : true
      });
      return toolJsonResult({
        title: g.title,
        nodeCount: g.nodes.length,
        edgeCount: g.edges.length,
        lui
      });
    }

    case 'inspect_lui_lsp': {
      const src =
        typeof args.source === 'string' && args.source.trim().length > 0
          ? args.source
          : printSpecGraphToLui(ctx.getGraph(), { includeLayout: true, sectionComments: true });
      const compiled = compileLuiToSpecGraph(src);
      const symbols = getLuiDocumentSymbols(src);
      const inlayHints = getLuiInlayHints(src);
      const sem = getLuiSemanticTokens(src);
      const line = typeof args.line === 'number' ? args.line : 0;
      const character = typeof args.character === 'number' ? args.character : 0;
      const hover = getLuiHover(src, { line, character });
      const completions = getLuiCompletions(src, { line, character }).slice(0, 25);
      return toolJsonResult({
        ok: compiled.ok,
        diagnosticCount: compiled.diagnostics.length,
        symbolCount: symbols[0]?.children?.length ?? 0,
        inlayHintCount: inlayHints.length,
        semanticTokenCount: Math.floor(sem.data.length / 5),
        hover,
        completions,
        symbols
      });
    }

    default:
      return null;
  }
}
