import type { PresetDefinition, PresetKey } from '../types.js';
import { cloneGraph } from '../utils.js';
import { ACCESS_CRM_PRESET } from './access-crm.js';
import { CART_PRESET } from './cart.js';
import { COUNTER_PRESET } from './counter.js';
import { CUSTOM_LOGIC_PRESET } from './custom-logic.js';
import { FIREBASE_BOARD_PRESET } from './firebase-board.js';
import { FORM_PRESET } from './form.js';
import { HACKER_NEWS_PRESET } from './hacker-news.js';
import { INVENTORY_PRESET } from './inventory.js';
import { LEAN_WORKBENCH_PRESET } from './lean-workbench.js';
import { TASKS_PRESET } from './tasks.js';
import { TEMPLATED_KIT_PRESET } from './templated-kit.js';
import { VERIFIED_PORTAL_PRESET } from './verified-portal.js';
import { VERIFIED_TEMPLATES_PRESET } from './verified-templates.js';
import { WORKSPACE_IDE_PRESET } from './workspace-ide.js';
import { NAV_DASHBOARD_PRESET } from './nav-dashboard.js';
import { DI_SIMPLE_PRESET } from './di-simple.js';
import { CLEAN_ARCH_ORM_PRESET } from './clean-arch-orm.js';
import { DI_NODE_GRAPH_STUDIO_PRESET } from './di-node-graph-studio.js';
import { DI_MODULAR_SUBPROGRAMS_PRESET } from './di-modular-subprograms.js';
import { CANVAS_2D_STUDIO_PRESET } from './canvas-2d-studio.js';
import { WEBGL_3D_STUDIO_PRESET } from './webgl-3d-studio.js';
import { DRAW_CTX_PROGRAM_STUDIO_PRESET } from './draw-ctx-program-studio.js';
import { PROCEDURAL_3D_ASSEMBLY_PRESET } from './procedural-3d-assembly.js';
import { HYBRID_2D_3D_CAD_HUD_PRESET } from './hybrid-2d-3d-cad-hud.js';
import { RICH_DOC_EDITOR_PRESET } from './rich-doc-editor.js';
import { CONTRACT_REPORT_BUILDER_PRESET } from './contract-report-builder.js';
import { RICH_DOC_NODE_GRAPH_PRESET } from './rich-doc-node-graph.js';
import { RICH_DOC_SUBPROGRAMS_PRESET } from './rich-doc-subprograms.js';
import { AUDIO_DSP_STUDIO_PRESET } from './audio-dsp-studio.js';
import { VIDEO_FRAME_DSP_STUDIO_PRESET } from './video-frame-dsp-studio.js';
import { OFFICE_RIBBON_WORD_PRESET } from './office-ribbon-word.js';
import { OFFICE_RIBBON_SPREADSHEET_PRESET } from './office-ribbon-spreadsheet.js';
import { ENTERPRISE_REPORTING_STUDIO_PRESET } from './enterprise-reporting-studio.js';
import { PROVABLE_FORMS_WIZARD_PRESET } from './provable-forms-wizard.js';
import { OFFICE_SUITE_PUBLISHER_PRESET } from './office-suite-publisher.js';
import { PHYSICS_ENGINE_STUDIO_PRESET } from './physics-engine-studio.js';
import { ATOMIC_PRIMITIVES_SHOWCASE_PRESET } from './atomic-primitives-showcase.js';
import { CUSTOM_RELATIONAL_DB_STUDIO_PRESET } from './custom-relational-db-studio.js';
import { CUSTOM_DOCUMENT_NOSQL_STUDIO_PRESET } from './custom-document-nosql-studio.js';
import { ATOMIC_BLOCK_FACTORY_STUDIO_PRESET } from './atomic-block-factory-studio.js';
import { DCS_PROCESS_PLANT_STUDIO_PRESET } from './dcs-process-plant-studio.js';
import { SCADA_POWER_WATER_TELEMETRY_PRESET } from './scada-power-water-telemetry.js';
import { SHADER_WEBGPU_UI_PIPELINE_STUDIO_PRESET } from './shader-webgpu-ui-pipeline-studio.js';
import { SHADER_COMPUTE_PHYSICS_LAB_PRESET } from './shader-compute-physics-lab.js';
import { MATRIX_ENGINE_GPU_STUDIO_PRESET } from './matrix-engine-gpu-studio.js';
import { DYNSYS_FLIGHT_CONTROL_STUDIO_PRESET } from './dynsys-flight-control-studio.js';
import { VECTOR_DESIGN_SAAS_STUDIO_PRESET } from './vector-design-saas-studio.js';
import { DESIGN_COMPONENT_KIT_STUDIO_PRESET } from './design-component-kit-studio.js';
import { OS_HARDWARE_MOBILE_STUDIO_PRESET } from './os-hardware-mobile-studio.js';
import { FRAMEWORK_UX_STUDIO_PRESET } from './framework-ux-studio.js';

export {
  COUNTER_PRESET,
  CART_PRESET,
  FORM_PRESET,
  TASKS_PRESET,
  INVENTORY_PRESET,
  VERIFIED_PORTAL_PRESET,
  HACKER_NEWS_PRESET,
  ACCESS_CRM_PRESET,
  FIREBASE_BOARD_PRESET,
  LEAN_WORKBENCH_PRESET,
  TEMPLATED_KIT_PRESET,
  VERIFIED_TEMPLATES_PRESET,
  CUSTOM_LOGIC_PRESET,
  WORKSPACE_IDE_PRESET,
  NAV_DASHBOARD_PRESET,
  DI_SIMPLE_PRESET,
  CLEAN_ARCH_ORM_PRESET,
  DI_NODE_GRAPH_STUDIO_PRESET,
  DI_MODULAR_SUBPROGRAMS_PRESET,
  CANVAS_2D_STUDIO_PRESET,
  WEBGL_3D_STUDIO_PRESET,
  DRAW_CTX_PROGRAM_STUDIO_PRESET,
  PROCEDURAL_3D_ASSEMBLY_PRESET,
  HYBRID_2D_3D_CAD_HUD_PRESET,
  RICH_DOC_EDITOR_PRESET,
  RICH_DOC_NODE_GRAPH_PRESET,
  RICH_DOC_SUBPROGRAMS_PRESET,
  CONTRACT_REPORT_BUILDER_PRESET,
  AUDIO_DSP_STUDIO_PRESET,
  VIDEO_FRAME_DSP_STUDIO_PRESET,
  OFFICE_RIBBON_WORD_PRESET,
  OFFICE_RIBBON_SPREADSHEET_PRESET,
  ENTERPRISE_REPORTING_STUDIO_PRESET,
  PROVABLE_FORMS_WIZARD_PRESET,
  OFFICE_SUITE_PUBLISHER_PRESET,
  PHYSICS_ENGINE_STUDIO_PRESET,
  ATOMIC_PRIMITIVES_SHOWCASE_PRESET,
  CUSTOM_RELATIONAL_DB_STUDIO_PRESET,
  CUSTOM_DOCUMENT_NOSQL_STUDIO_PRESET,
  ATOMIC_BLOCK_FACTORY_STUDIO_PRESET,
  DCS_PROCESS_PLANT_STUDIO_PRESET,
  SCADA_POWER_WATER_TELEMETRY_PRESET,
  SHADER_WEBGPU_UI_PIPELINE_STUDIO_PRESET,
  SHADER_COMPUTE_PHYSICS_LAB_PRESET,
  MATRIX_ENGINE_GPU_STUDIO_PRESET,
  DYNSYS_FLIGHT_CONTROL_STUDIO_PRESET,
  VECTOR_DESIGN_SAAS_STUDIO_PRESET,
  DESIGN_COMPONENT_KIT_STUDIO_PRESET,
  OS_HARDWARE_MOBILE_STUDIO_PRESET,
  FRAMEWORK_UX_STUDIO_PRESET
};

export const PRESETS: Record<PresetKey, PresetDefinition> = {
  counter: COUNTER_PRESET,
  cart: CART_PRESET,
  form: FORM_PRESET,
  tasks: TASKS_PRESET,
  inventory: INVENTORY_PRESET,
  design_system: VERIFIED_PORTAL_PRESET,
  hacker_news: HACKER_NEWS_PRESET,
  access_crm: ACCESS_CRM_PRESET,
  firebase_board: FIREBASE_BOARD_PRESET,
  lean_workbench: LEAN_WORKBENCH_PRESET,
  templated_kit: TEMPLATED_KIT_PRESET,
  verified_templates: VERIFIED_TEMPLATES_PRESET,
  custom_logic: CUSTOM_LOGIC_PRESET,
  workspace_ide: WORKSPACE_IDE_PRESET,
  nav_dashboard: NAV_DASHBOARD_PRESET,
  di_simple: DI_SIMPLE_PRESET,
  clean_arch_orm: CLEAN_ARCH_ORM_PRESET,
  di_node_graph_studio: DI_NODE_GRAPH_STUDIO_PRESET,
  di_modular_subprograms: DI_MODULAR_SUBPROGRAMS_PRESET,
  canvas_2d_studio: CANVAS_2D_STUDIO_PRESET,
  webgl_3d_studio: WEBGL_3D_STUDIO_PRESET,
  draw_ctx_program_studio: DRAW_CTX_PROGRAM_STUDIO_PRESET,
  procedural_3d_assembly: PROCEDURAL_3D_ASSEMBLY_PRESET,
  hybrid_2d_3d_cad_hud: HYBRID_2D_3D_CAD_HUD_PRESET,
  rich_doc_editor: RICH_DOC_EDITOR_PRESET,
  contract_report_builder: CONTRACT_REPORT_BUILDER_PRESET,
  rich_doc_node_graph: RICH_DOC_NODE_GRAPH_PRESET,
  rich_doc_subprograms: RICH_DOC_SUBPROGRAMS_PRESET,
  audio_dsp_studio: AUDIO_DSP_STUDIO_PRESET,
  video_frame_dsp_studio: VIDEO_FRAME_DSP_STUDIO_PRESET,
  office_ribbon_word: OFFICE_RIBBON_WORD_PRESET,
  office_ribbon_spreadsheet: OFFICE_RIBBON_SPREADSHEET_PRESET,
  enterprise_reporting_studio: ENTERPRISE_REPORTING_STUDIO_PRESET,
  provable_forms_wizard: PROVABLE_FORMS_WIZARD_PRESET,
  office_suite_publisher: OFFICE_SUITE_PUBLISHER_PRESET,
  physics_engine_studio: PHYSICS_ENGINE_STUDIO_PRESET,
  atomic_primitives_showcase: ATOMIC_PRIMITIVES_SHOWCASE_PRESET,
  custom_relational_db_studio: CUSTOM_RELATIONAL_DB_STUDIO_PRESET,
  custom_document_nosql_studio: CUSTOM_DOCUMENT_NOSQL_STUDIO_PRESET,
  atomic_block_factory_studio: ATOMIC_BLOCK_FACTORY_STUDIO_PRESET,
  dcs_process_plant_studio: DCS_PROCESS_PLANT_STUDIO_PRESET,
  scada_power_water_telemetry: SCADA_POWER_WATER_TELEMETRY_PRESET,
  shader_webgpu_ui_pipeline_studio: SHADER_WEBGPU_UI_PIPELINE_STUDIO_PRESET,
  shader_compute_physics_lab: SHADER_COMPUTE_PHYSICS_LAB_PRESET,
  matrix_engine_gpu_studio: MATRIX_ENGINE_GPU_STUDIO_PRESET,
  dynsys_flight_control_studio: DYNSYS_FLIGHT_CONTROL_STUDIO_PRESET,
  vector_design_saas_studio: VECTOR_DESIGN_SAAS_STUDIO_PRESET,
  design_component_kit_studio: DESIGN_COMPONENT_KIT_STUDIO_PRESET,
  os_hardware_mobile_studio: OS_HARDWARE_MOBILE_STUDIO_PRESET,
  framework_ux_studio: FRAMEWORK_UX_STUDIO_PRESET
};

export const PRESET_LIST: PresetDefinition[] = [
  COUNTER_PRESET,
  CART_PRESET,
  FORM_PRESET,
  TASKS_PRESET,
  INVENTORY_PRESET,
  VERIFIED_PORTAL_PRESET,
  HACKER_NEWS_PRESET,
  ACCESS_CRM_PRESET,
  FIREBASE_BOARD_PRESET,
  LEAN_WORKBENCH_PRESET,
  TEMPLATED_KIT_PRESET,
  VERIFIED_TEMPLATES_PRESET,
  CUSTOM_LOGIC_PRESET,
  WORKSPACE_IDE_PRESET,
  NAV_DASHBOARD_PRESET,
  DI_SIMPLE_PRESET,
  CLEAN_ARCH_ORM_PRESET,
  DI_NODE_GRAPH_STUDIO_PRESET,
  DI_MODULAR_SUBPROGRAMS_PRESET,
  CANVAS_2D_STUDIO_PRESET,
  WEBGL_3D_STUDIO_PRESET,
  DRAW_CTX_PROGRAM_STUDIO_PRESET,
  PROCEDURAL_3D_ASSEMBLY_PRESET,
  HYBRID_2D_3D_CAD_HUD_PRESET,
  RICH_DOC_EDITOR_PRESET,
  RICH_DOC_NODE_GRAPH_PRESET,
  RICH_DOC_SUBPROGRAMS_PRESET,
  CONTRACT_REPORT_BUILDER_PRESET,
  AUDIO_DSP_STUDIO_PRESET,
  VIDEO_FRAME_DSP_STUDIO_PRESET,
  OFFICE_RIBBON_WORD_PRESET,
  OFFICE_RIBBON_SPREADSHEET_PRESET,
  ENTERPRISE_REPORTING_STUDIO_PRESET,
  PROVABLE_FORMS_WIZARD_PRESET,
  OFFICE_SUITE_PUBLISHER_PRESET,
  PHYSICS_ENGINE_STUDIO_PRESET,
  ATOMIC_PRIMITIVES_SHOWCASE_PRESET,
  CUSTOM_RELATIONAL_DB_STUDIO_PRESET,
  CUSTOM_DOCUMENT_NOSQL_STUDIO_PRESET,
  ATOMIC_BLOCK_FACTORY_STUDIO_PRESET,
  DCS_PROCESS_PLANT_STUDIO_PRESET,
  SCADA_POWER_WATER_TELEMETRY_PRESET,
  SHADER_WEBGPU_UI_PIPELINE_STUDIO_PRESET,
  SHADER_COMPUTE_PHYSICS_LAB_PRESET,
  MATRIX_ENGINE_GPU_STUDIO_PRESET,
  DYNSYS_FLIGHT_CONTROL_STUDIO_PRESET,
  VECTOR_DESIGN_SAAS_STUDIO_PRESET,
  DESIGN_COMPONENT_KIT_STUDIO_PRESET,
  OS_HARDWARE_MOBILE_STUDIO_PRESET,
  FRAMEWORK_UX_STUDIO_PRESET
];

export function clonePreset(key: PresetKey): PresetDefinition {
  return cloneGraph(PRESETS[key]);
}
