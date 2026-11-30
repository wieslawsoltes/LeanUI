import assert from 'node:assert/strict';
import test from 'node:test';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs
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
