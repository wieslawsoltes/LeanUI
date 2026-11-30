import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 CodeGen targets emit Domain Models, ORM/SQL DDL, Contracts, Services, IoC Containers & Mocks', () => {
  const graph = clonePreset('clean_arch_orm');

  // 1. Lean 4
  const lean = generateLeanSpec(graph, { importLeanUI: false });
  assert.match(lean, /structure Order where/);
  assert.match(lean, /def OrdersTable_ddl : String/);
  assert.match(lean, /structure IPaymentGatewayContract where/);
  assert.match(lean, /theorem EnterpriseContainer_di_verified/);

  // 2. React / TypeScript
  const tsx = generateReactTsx(graph);
  assert.match(tsx, /export interface Order \{/);
  assert.match(tsx, /export class OrdersTableRepository/);
  assert.match(tsx, /export interface IPaymentGateway/);
  assert.match(tsx, /export class EnterpriseContainer/);
  assert.match(tsx, /export function createEnterpriseContainer/);

  // 3. Standalone HTML / JS
  const html = generateStandaloneHtml(graph);
  assert.match(html, /const LEANUI_DI =/);
  assert.match(html, /diContainer/);
  assert.match(html, /CREATE TABLE IF NOT EXISTS public\.orders/);

  // 4. Uno Platform / C# (.NET EF Core & IServiceCollection)
  const cs = generateUnoReactorCs(graph);
  assert.match(cs, /public sealed record Order\(/);
  assert.match(cs, /public sealed class OrdersTableConfiguration/);
  assert.match(cs, /public interface IPaymentGateway/);
  assert.match(cs, /public sealed class MockPaymentGateway/);
  assert.match(cs, /LeanUiDependencyInjectionExtensions/);

  // 5. FerroUI / Rust (Traits, Structs, SQL DDL & ServiceContainer)
  const rs = generateFerroUIRs(graph);
  assert.match(rs, /pub struct Order \{/);
  assert.match(rs, /pub const ORDERS_TABLE_DDL: &str/);
  assert.match(rs, /pub trait IPaymentGateway: Send \+ Sync/);
  assert.match(rs, /pub struct MockPaymentGateway \{ pub calls: std::sync::atomic::AtomicUsize \}/);
  assert.match(rs, /pub struct ServiceContainer/);
});

test('All 5 CodeGen targets + SVG diagrams emit effective atomic DI/Domain nodes & reusable di_module sub-programs', () => {
  // 1. di_node_graph_studio (atomic domain_field, db_column, service_method, mock_stub, di_binding & AuditDiModule)
  const studio = clonePreset('di_node_graph_studio');
  const leanStudio = generateLeanSpec(studio, { importLeanUI: false });
  assert.match(leanStudio, /structure Invoice where/);
  assert.match(leanStudio, /amountCents : Nat/);
  assert.match(leanStudio, /def InvoicesTable_ddl : String/);
  assert.match(leanStudio, /structure IPricingServiceContract where/);
  assert.match(leanStudio, /structure IAuditLoggerContract where/);
  assert.match(leanStudio, /theorem AppDiContainer_di_verified/);

  const tsxStudio = generateReactTsx(studio);
  assert.match(tsxStudio, /export interface Invoice \{/);
  assert.match(tsxStudio, /export class PricingService/);
  assert.match(tsxStudio, /export class ConsoleAuditLogger/);
  assert.match(tsxStudio, /export class AppDiContainer/);

  const htmlStudio = generateStandaloneHtml(studio);
  assert.match(htmlStudio, /CREATE TABLE IF NOT EXISTS public\.invoices/);
  assert.match(htmlStudio, /AuditDiModule/);

  const csStudio = generateUnoReactorCs(studio);
  assert.match(csStudio, /public sealed record Invoice\(/);
  assert.match(csStudio, /public interface IPricingService/);
  assert.match(csStudio, /public sealed class MockPricingService/);

  const rsStudio = generateFerroUIRs(studio);
  assert.match(rsStudio, /pub struct Invoice \{/);
  assert.match(rsStudio, /pub trait IPricingService: Send \+ Sync/);
  assert.match(rsStudio, /pub trait IAuditLogger: Send \+ Sync/);

  const svgStudio = renderDiagramSvg(studio);
  assert.match(svgStudio.svg, /Field|Column|Method|DI Mod/);

  // 2. di_modular_subprograms (AuthDiModule + BillingDiModule + generic AnalyticsSubProgram -> RootCompositionContainer)
  const modGraph = clonePreset('di_modular_subprograms');
  const leanMod = generateLeanSpec(modGraph, { importLeanUI: false });
  assert.match(leanMod, /structure UserAccount where/);
  assert.match(leanMod, /structure Subscription where/);
  assert.match(leanMod, /structure IAuthServiceContract where/);
  assert.match(leanMod, /structure IBillingServiceContract where/);
  assert.match(leanMod, /structure IAnalyticsSinkContract where/);
  assert.match(leanMod, /theorem RootCompositionContainer_di_verified/);

  const tsxMod = generateReactTsx(modGraph);
  assert.match(tsxMod, /export class JwtAuthService/);
  assert.match(tsxMod, /export class StripeBillingService/);
  assert.match(tsxMod, /export class TelemetryAnalyticsSink/);
  assert.match(tsxMod, /export class RootCompositionContainer/);
});
