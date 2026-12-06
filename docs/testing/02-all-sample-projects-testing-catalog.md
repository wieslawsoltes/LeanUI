# All 98 Sample Project Testing & Lean 4 Proof Examples

Every single sample project in LeanUI — **all 57 Verified Presets** AND **all 41 Multi-Module Solution Templates** — ships with a complete, executable Testing & Formal Proof Example covering:
- **Unit & Headless UI Scenarios** (`unit`, `headless_ui`)
- **Visual Raster + UI Tree + Logic Tree Regression Baselines** (`visual_diff`)
- **Universal Generic E2E Scenarios** (`e2e` — compilable to Appium 2, Selenium WebDriver 4, Playwright, Cypress, WebdriverIO, Puppeteer, TestCafe & Nightwatch)
- **Property-Based Invariant Fuzzing** (`property_fuzz`)
- **Machine-Checked Lean 4 Formal Proof Obligations** (`init_satisfies_invariants`, `step_preserves_invariants`, `trace_preserves_invariants`, `guard_prevents_invalid_transition`)

## How to Run Any Sample Testing Example

- **In LeanUI Studio**: Open **🧪 Automated Testing Studio** → click the **`📚 Sample Examples (94)`** tab → filter by keyword/driver → click **`▶ Run & Prove`** or **`📥 Load Suite`**.
- **In CLI / Unified Terminal**:
```bash
leanui test samples --filter appium
leanui test sample e2e_ecommerce_checkout_testing
leanui test sample appium_mobile_banking_testing
leanui test sample lean_proof_driven_testing_lab
```

---

## 1. Flagship Testing, Universal E2E & Lean 4 Proof Samples (5 Dedicated Samples)

| Preset Key | Title | Primary Focus | Recommended E2E Drivers |
|---|---|---|---|
| `e2e_ecommerce_checkout_testing` | **E2E E-Commerce Checkout Testing** | Stock conservation, cart cap (`<= 10`), wallet safety + 120-run fuzzer | Selenium 4, Playwright, Cypress, Appium 2 |
| `e2e_auth_rbac_security_testing` | **E2E Auth, MFA & RBAC Security Testing** | Brute-force lockout (`!isLocked || !isAuthenticated`) & MFA admin guard | Selenium 4, Playwright, Cypress, WebdriverIO |
| `appium_mobile_banking_testing` | **Appium 2 Mobile Banking E2E Testing** | Conservation of funds (`checking + savings == 1500`) & daily transfer limit | Appium 2 (iOS XCUITest / Android UiAutomator2), WDIO |
| `visual_diff_design_system_testing` | **Visual Diff & WCAG Design System Testing** | WCAG contrast (`>= 4`), font scale bounds, Desktop + Mobile pixel/tree diff | Playwright, Puppeteer, Cypress, Selenium 4 |
| `lean_proof_driven_testing_lab` | **Lean 4 Proof-Driven Testing & Fuzz Lab** | Pressure interlock (`<= maxSafeBar`), SCRAM valve proof + 250-run shrinker | All 8 Universal E2E Drivers + Lean 4 Kernel |

---

## 2. All 57 Verified Preset Testing Examples

| # | Preset Key | Sample Title | Domain | Scenarios | Lean 4 Proofs | Recommended Drivers | CLI Command |
|---|---|---|---|---|---|---|---|
| 1 | `counter` | **Bounded Counter** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample counter` |
| 2 | `cart` | **Cart Calculator** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample cart` |
| 3 | `form` | **Validated Form** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample form` |
| 4 | `tasks` | **Task Manager (List & Predicates)** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample tasks` |
| 5 | `inventory` | **Inventory Table & Sub-Program** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample inventory` |
| 6 | `design_system` | **Verified Design Portal (Styles, i18n & Proofs)** | Graphics, Shaders, CAD & Visual Design | 7 | 5/11 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample design_system` |
| 7 | `hacker_news` | **Hacker News Reader (Live Firebase API)** | Core Interactive Applications & UI | 7 | 9/9 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample hacker_news` |
| 8 | `access_crm` | **MS Access Relational Orders DB (FK + Join Query)** | Data, Databases & Clean Architecture | 7 | 10/10 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample access_crm` |
| 9 | `firebase_board` | **Firebase Realtime Board & Local File CSV/JSON** | Data, Databases & Clean Architecture | 7 | 10/10 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample firebase_board` |
| 10 | `lean_workbench` | **Lean 4 Proof & App Workbench** | Core Interactive Applications & UI | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample lean_workbench` |
| 11 | `templated_kit` | **Templated Controls & Resources Kit** | Core Interactive Applications & UI | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample templated_kit` |
| 12 | `verified_templates` | **Verified Control Templates (Proofs + Multi-Root)** | Core Interactive Applications & UI | 7 | 5/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample verified_templates` |
| 13 | `custom_logic` | **Custom Logic, Rules & FSM Engine** | Core Interactive Applications & UI | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample custom_logic` |
| 14 | `workspace_ide` | **Docking IDE & Tabbed Workbench** | Core Interactive Applications & UI | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample workspace_ide` |
| 15 | `nav_dashboard` | **Navigation Rail & Tabbed Analytics Portal** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample nav_dashboard` |
| 16 | `di_simple` | **DI & Mocking Quickstart (Simple)** | Data, Databases & Clean Architecture | 7 | 11/11 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample di_simple` |
| 17 | `clean_arch_orm` | **Clean Architecture: Domain, ORM, DI/IoC & Mocks** | Data, Databases & Clean Architecture | 7 | 10/10 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample clean_arch_orm` |
| 18 | `di_node_graph_studio` | **Visual Node-Graph DI/IoC, Service Methods & Sub-Programs** | Data, Databases & Clean Architecture | 7 | 10/10 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample di_node_graph_studio` |
| 19 | `di_modular_subprograms` | **Reusable Multi-Module DI Sub-Programs & Mock Composition** | Data, Databases & Clean Architecture | 7 | 10/10 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample di_modular_subprograms` |
| 20 | `canvas_2d_studio` | **2D Canvas, Shapes & DrawingContext Studio** | Graphics, Shaders, CAD & Visual Design | 7 | 12/12 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample canvas_2d_studio` |
| 21 | `webgl_3d_studio` | **3D WebGL Model & Scene Renderer Studio** | Graphics, Shaders, CAD & Visual Design | 7 | 12/12 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample webgl_3d_studio` |
| 22 | `draw_ctx_program_studio` | **2D DrawingContext Node Program & Sub-Programs Studio** | Core Interactive Applications & UI | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample draw_ctx_program_studio` |
| 23 | `procedural_3d_assembly` | **3D Scene Graph, Procedural Sub-Programs & Materials Studio** | Graphics, Shaders, CAD & Visual Design | 7 | 12/12 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample procedural_3d_assembly` |
| 24 | `hybrid_2d_3d_cad_hud` | **Hybrid 2D Node-Graph HUD + 3D WebGL CAD Assembly** | Graphics, Shaders, CAD & Visual Design | 7 | 11/11 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample hybrid_2d_3d_cad_hud` |
| 25 | `rich_doc_editor` | **Rich Text Document Studio & WYSIWYG Editor** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample rich_doc_editor` |
| 26 | `rich_doc_node_graph` | **Visual Node-Graph Rich Text Primitives (Inlines, Lists, Rows & Theme)** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample rich_doc_node_graph` |
| 27 | `rich_doc_subprograms` | **Reusable Rich Text Sub-Programs & Conditional Fragments** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample rich_doc_subprograms` |
| 28 | `contract_report_builder` | **Dynamic Proposal & Invoice Document Builder** | Office Suites, Rich Documents & Verified Forms | 7 | 11/11 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample contract_report_builder` |
| 29 | `audio_dsp_studio` | **Audio Editor & Multi-Stage Low-Level DSP Studio** | Core Interactive Applications & UI | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample audio_dsp_studio` |
| 30 | `video_frame_dsp_studio` | **Frame-by-Frame Video Editor & Pixel/Kernel DSP Studio** | Core Interactive Applications & UI | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample video_frame_dsp_studio` |
| 31 | `office_ribbon_word` | **Office Word Ribbon & ViewModel Document Suite** | Office Suites, Rich Documents & Verified Forms | 7 | 17/17 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample office_ribbon_word` |
| 32 | `office_ribbon_spreadsheet` | **Office Excel Ribbon & Formula Analytics** | Office Suites, Rich Documents & Verified Forms | 7 | 12/12 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample office_ribbon_spreadsheet` |
| 33 | `enterprise_reporting_studio` | **Data-Driven Banded Reporting Studio (PDF, Word, Excel & Charts)** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample enterprise_reporting_studio` |
| 34 | `provable_forms_wizard` | **Provable Multi-Step Forms & Sub-Forms Builder (PDF/Word Export)** | Office Suites, Rich Documents & Verified Forms | 7 | 10/10 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample provable_forms_wizard` |
| 35 | `office_suite_publisher` | **Full Office Suite Publisher (Word .docx, Excel .xlsx, PowerPoint .pptx & PDF)** | Office Suites, Rich Documents & Verified Forms | 7 | 9/9 proved | `playwright`, `selenium`, `testcafe`, `cypress` | `leanui test sample office_suite_publisher` |
| 36 | `physics_engine_studio` | **Atomic Math & 2D Physics Engine Studio (Verlet + Forces + Lean 4)** | Industrial Control, Physics & Numerical Systems | 7 | 10/10 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample physics_engine_studio` |
| 37 | `atomic_primitives_showcase` | **Bottom-Up Atomic Primitives Lab (3D Mesh, Shader, Osc, Cell & Rule)** | Core Interactive Applications & UI | 7 | 9/9 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample atomic_primitives_showcase` |
| 38 | `custom_relational_db_studio` | **Visual Relational Database & Custom SQL Schema Studio (Virtual / Local / Init)** | Data, Databases & Clean Architecture | 6 | 8/8 proved | `selenium`, `playwright`, `cypress`, `nightwatch` | `leanui test sample custom_relational_db_studio` |
| 39 | `custom_document_nosql_studio` | **Visual Document / NoSQL Database Studio (MongoDB · Firestore · DynamoDB · Local)** | Core Interactive Applications & UI | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample custom_document_nosql_studio` |
| 40 | `atomic_block_factory_studio` | **⚛ Universal Atomic Block Factory & Copy-on-Write Clone Studio** | Core Interactive Applications & UI | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample atomic_block_factory_studio` |
| 41 | `dcs_process_plant_studio` | **🏭 Industrial DCS / SCADA Control Room (Open/Closed Loops, 4 Mimics, Historian)** | Industrial Control, Physics & Numerical Systems | 6 | 8/8 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample dcs_process_plant_studio` |
| 42 | `scada_power_water_telemetry` | **📈 SCADA Water & Substation Telemetry (Trends, Historian & Open/Closed Loops)** | Industrial Control, Physics & Numerical Systems | 6 | 8/8 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample scada_power_water_telemetry` |
| 43 | `shader_webgpu_ui_pipeline_studio` | **🎨 WebGPU Shader & UI Pipeline Studio (Vertex + Pixel + Math + 6 Targets)** | Graphics, Shaders, CAD & Visual Design | 7 | 10/10 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample shader_webgpu_ui_pipeline_studio` |
| 44 | `shader_compute_physics_lab` | **⚡ WebGPU Compute Shader & Physics GPGPU Lab (@compute + Verlet + WebGL2)** | Industrial Control, Physics & Numerical Systems | 6 | 8/8 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample shader_compute_physics_lab` |
| 45 | `matrix_engine_gpu_studio` | **🧮 Matrix Engine & WebGPU Linear Algebra / FFT DSP Studio** | Industrial Control, Physics & Numerical Systems | 7 | 10/10 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample matrix_engine_gpu_studio` |
| 46 | `dynsys_flight_control_studio` | **📐 Dynamic Systems Closed-Loop Control, ODE45 Solver & WebGPU Batch Sweep Studio** | Industrial Control, Physics & Numerical Systems | 7 | 10/10 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample dynsys_flight_control_studio` |
| 47 | `vector_design_saas_studio` | **🎨 Vector Design Studio · SaaS Product & Figma Export** | Graphics, Shaders, CAD & Visual Design | 7 | 9/9 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample vector_design_saas_studio` |
| 48 | `design_component_kit_studio` | **🧩 Atomic Design System Kit · Variables, Variants & Figma Plugin** | Graphics, Shaders, CAD & Visual Design | 7 | 9/9 proved | `playwright`, `puppeteer`, `cypress`, `selenium` | `leanui test sample design_component_kit_studio` |
| 49 | `os_hardware_mobile_studio` | **📱 OS Integration, Hardware, Mobile & Multi-Touch Studio** | Mobile & Hardware E2E | 7 | 9/9 proved | `appium`, `webdriverio`, `playwright`, `selenium` | `leanui test sample os_hardware_mobile_studio` |
| 50 | `framework_ux_studio` | **Cross-Framework UX Studio (Motion, Router, A11y/i18n/RTL, VirtualList & Overlays)** | Core Interactive Applications & UI | 7 | 9/9 proved | `playwright`, `selenium`, `cypress`, `webdriverio` | `leanui test sample framework_ux_studio` |
| 51 | `e2e_ecommerce_checkout_testing` | **E2E E-Commerce Checkout Testing** | Automated Testing, E2E & Formal Proofs | 7 | 13/13 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample e2e_ecommerce_checkout_testing` |
| 52 | `e2e_auth_rbac_security_testing` | **E2E Auth, MFA & RBAC Security Testing** | Automated Testing, E2E & Formal Proofs | 7 | 13/13 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample e2e_auth_rbac_security_testing` |
| 53 | `appium_mobile_banking_testing` | **Appium 2 Mobile Banking E2E Testing** | Mobile & Hardware E2E | 7 | 12/12 proved | `appium`, `webdriverio`, `playwright`, `selenium` | `leanui test sample appium_mobile_banking_testing` |
| 54 | `visual_diff_design_system_testing` | **Visual Diff & WCAG Design System Testing** | Automated Testing, E2E & Formal Proofs | 7 | 13/13 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample visual_diff_design_system_testing` |
| 55 | `lean_proof_driven_testing_lab` | **Lean 4 Proof-Driven Testing & Fuzz Lab** | Automated Testing, E2E & Formal Proofs | 7 | 13/13 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample lean_proof_driven_testing_lab` |
| 56 | `llvm_ir_compiler_workbench` | **Raw LLVM IR SSA & Pass Workbench** | Systems, Compilers & Raw LLVM IR | 7 | 13/13 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample llvm_ir_compiler_workbench` |
| 57 | `llvm_ir_wasm_native_kernel` | **LLVM IR Multi-Arch Native & WASM32 Kernel** | Systems, Compilers & Raw LLVM IR | 7 | 13/13 proved | `playwright`, `selenium`, `puppeteer`, `webdriverio` | `leanui test sample llvm_ir_wasm_native_kernel` |

---

## 3. All 41 Multi-Module Solution Template Testing Examples

| # | Template ID | Solution Name | Category | Scenarios | Lean 4 Proofs | Recommended Drivers | CLI Command |
|---|---|---|---|---|---|---|---|
| 1 | `blank_empty` | **Blank Solution** | Solution · Starter | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample blank_empty` |
| 2 | `blank` | **Starter Verified Solution** | Solution · Starter | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample blank` |
| 3 | `mvvm_app` | **MVVM Multi-Layer Application** | Solution · Architecture | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample mvvm_app` |
| 4 | `design_system` | **Verified Design System & Templates** | Solution · Design System | 7 | 5/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample design_system` |
| 5 | `lean_proof_lab` | **Lean 4 Formal Verification Lab** | Solution · Formal Proofs | 7 | 12/12 proved | `playwright`, `selenium`, `webdriverio` | `leanui test sample lean_proof_lab` |
| 6 | `data_workbench` | **Data-Driven App Suite** | Solution · Data & Cloud | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample data_workbench` |
| 7 | `enterprise_connected_app` | **Connected Multi-View SaaS Showcase (18 Views & VMs)** | Solution · Architecture | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_connected_app` |
| 8 | `enterprise_suite` | **LeanUI Enterprise Suite (Full Showcase)** | Solution · Showcase | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_suite` |
| 9 | `hyper_scale_10k` | **Hyper-Scale Enterprise Cloud (10,000 Views/VMs)** | Solution · Hyper-Scale | 7 | 49/49 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample hyper_scale_10k` |
| 10 | `scratchpad_showcase` | **Scratchpad Multi-View & Test-Data Lab** | Solution · Scratchpad | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample scratchpad_showcase` |
| 11 | `di_starter` | **DI, IoC & Mocking Starter (Simple)** | Solution · Architecture | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample di_starter` |
| 12 | `enterprise_di_orm` | **Full Clean Architecture: DI, IoC, Domain, ORM & Mocking** | Solution · Showcase | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_di_orm` |
| 13 | `graphics_2d_3d_starter` | **2D Canvas & 3D WebGL Graphics Starter** | Solution · Starter | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample graphics_2d_3d_starter` |
| 14 | `graphics_cad_suite` | **Full 2D/3D CAD & Visual Studio Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample graphics_cad_suite` |
| 15 | `rich_doc_starter` | **Rich Text Document & WYSIWYG Publishing Starter** | Solution · Starter | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample rich_doc_starter` |
| 16 | `enterprise_doc_publishing_suite` | **Enterprise Document Publishing & Report Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_doc_publishing_suite` |
| 17 | `media_av_starter` | **Audio & Video Frame-by-Frame DSP Starter** | Solution · Starter | 7 | 12/12 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample media_av_starter` |
| 18 | `broadcast_media_dsp_suite` | **Full Broadcast A/V Mastering & Frame DSP Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample broadcast_media_dsp_suite` |
| 19 | `office_ribbon_starter` | **Office Ribbon Starter (Word + Excel)** | Solution · Starter | 7 | 17/17 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample office_ribbon_starter` |
| 20 | `enterprise_office_ribbon_suite` | **Enterprise Office 365 Ribbon & Document Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_office_ribbon_suite` |
| 21 | `reporting_forms_starter` | **Reporting & Provable Forms Starter** | Solution · Starter | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample reporting_forms_starter` |
| 22 | `enterprise_office_reporting_suite` | **Enterprise Reporting, Forms & Office OpenXML Suite** | Solution · Showcase | 7 | 11/11 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_office_reporting_suite` |
| 23 | `physics_and_atomic_studio` | **Atomic Math, 2D Physics Engine & Primitives Showcase** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample physics_and_atomic_studio` |
| 24 | `custom_db_starter` | **Custom Data Sources & Visual Schema Starter (SQL + NoSQL)** | Solution · Data & Cloud | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample custom_db_starter` |
| 25 | `polyglot_data_platform_suite` | **Polyglot Data Platform (Relational SQL + NoSQL + Reports + Forms)** | Solution · Showcase | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample polyglot_data_platform_suite` |
| 26 | `universal_atomic_factory_suite` | **Universal Atomic Block Factory & CoW Cloning Suite** | Solution · Architecture | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample universal_atomic_factory_suite` |
| 27 | `dcs_scada_plant_starter` | **Industrial DCS / SCADA Plant Starter** | Solution · Architecture | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample dcs_scada_plant_starter` |
| 28 | `enterprise_dcs_scada_platform` | **Enterprise DCS / SCADA + Reporting & Data Platform** | Solution · Showcase | 6 | 8/8 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample enterprise_dcs_scada_platform` |
| 29 | `webgpu_shader_ui_starter` | **WebGPU Shader & UI Pipeline Studio Starter** | Solution · Starter | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample webgpu_shader_ui_starter` |
| 30 | `gpu_physics_and_3d_engine_suite` | **Full GPU Compute, Physics Engine & 3D Graphics Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample gpu_physics_and_3d_engine_suite` |
| 31 | `matrix_dynsys_engineering_suite` | **Matrix Engine + Dynamic Systems Model-Based Design Suite** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample matrix_dynsys_engineering_suite` |
| 32 | `matrix_gpu_dsp_and_control_lab` | **Hardware-Accelerated WebGPU Matrix Engine, Dynamic Systems & Physics Lab** | Solution · Showcase | 7 | 10/10 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample matrix_gpu_dsp_and_control_lab` |
| 33 | `vector_design_product_studio` | **Vector Design System & Figma-Ready Product Studio** | Solution · Design System | 7 | 9/9 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample vector_design_product_studio` |
| 34 | `verified_design_to_code_suite` | **End-to-End Verified Vector Design → ControlTemplates & React/Uno/Rust Suite** | Solution · Design System | 7 | 9/9 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample verified_design_to_code_suite` |
| 35 | `universal_e2e_ecommerce_testing_suite` | **Universal E2E E-Commerce Checkout Testing Suite (Selenium · Playwright · Cypress · Lean 4)** | Solution · Testing & E2E | 7 | 13/13 proved | `playwright`, `selenium`, `appium`, `cypress` | `leanui test sample universal_e2e_ecommerce_testing_suite` |
| 36 | `universal_e2e_auth_rbac_security_suite` | **Auth, MFA & RBAC Security E2E + Lean 4 Lockout Proof Suite** | Solution · Testing & E2E | 7 | 13/13 proved | `playwright`, `selenium`, `appium`, `cypress` | `leanui test sample universal_e2e_auth_rbac_security_suite` |
| 37 | `appium_mobile_banking_e2e_suite` | **Appium 2 Mobile Banking E2E & Conservation-of-Funds Proof Suite** | Solution · Testing & E2E | 7 | 12/12 proved | `playwright`, `selenium`, `appium`, `cypress` | `leanui test sample appium_mobile_banking_e2e_suite` |
| 38 | `visual_diff_design_system_qa_suite` | **Visual Raster Diff, UI/Logic Tree Diff & WCAG Design System QA Suite** | Solution · Testing & E2E | 7 | 13/13 proved | `playwright`, `selenium`, `appium`, `cypress` | `leanui test sample visual_diff_design_system_qa_suite` |
| 39 | `lean_proof_driven_testing_workbench_suite` | **Lean 4 Proof-Driven Testing, Property Fuzzing & Universal E2E Workbench** | Solution · Testing & E2E | 7 | 13/13 proved | `playwright`, `selenium`, `appium`, `cypress` | `leanui test sample lean_proof_driven_testing_workbench_suite` |
| 40 | `llvm_ir_compiler_pipeline_suite` | **Raw LLVM IR SSA, Optimization Pass Pipeline & Formal Proof Suite** | Solution · Formal Proofs | 7 | 13/13 proved | `playwright`, `selenium`, `webdriverio` | `leanui test sample llvm_ir_compiler_pipeline_suite` |
| 41 | `llvm_ir_embedded_wasm_kernel_suite` | **LLVM IR Zero-Alloc Native (x86_64/ARM64/RISC-V) & WASM32 Kernel Suite** | Solution · Architecture | 7 | 13/13 proved | `playwright`, `selenium`, `cypress`, `appium` | `leanui test sample llvm_ir_embedded_wasm_kernel_suite` |

---

## Related Guides
- [Universal Generic E2E Testing (8 Drivers from 1 Node Graph)](./01-universal-e2e-one-graph-all-drivers.md)
- [Appium 2 E2E Guide](./e2e-appium.md) · [Selenium 4 Guide](./e2e-selenium.md) · [Browser Runners Guide](./e2e-browser-runners.md)
- [6-Part Series: Lean 4 Formal Proofs in Automated Testing & E2E](../testing-proofs/01-why-formal-proofs-plus-e2e-testing.md)
