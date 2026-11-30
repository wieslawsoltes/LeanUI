import test from 'node:test';
import assert from 'node:assert/strict';
import { clonePreset } from '@leanui/core';
import {
  generateFerroUIRs,
  generateLeanSpec,
  generateReactTsx,
  generateStandaloneHtml,
  generateUnoReactorCs,
  renderDiagramSvg
} from '../dist/index.js';

test('All 5 codegen targets + SVG diagram emit 2D Canvas & DrawingContext artifacts for canvas_2d_studio', () => {
  const g = clonePreset('canvas_2d_studio');

  const lean = generateLeanSpec(g, { importLeanUI: false });
  assert.ok(lean.includes('structure Shape2DSpec'), 'Lean Shape2DSpec');
  assert.ok(lean.includes('structure DrawingContextSpec'), 'Lean DrawingContextSpec');
  assert.ok(lean.includes('structure Canvas2DSpec'), 'Lean Canvas2DSpec');
  assert.ok(lean.includes('_bounds : canvas_'), 'Lean canvas bounds theorem');

  const react = generateReactTsx(g);
  assert.ok(react.includes('LeanCanvas2DView'), 'React LeanCanvas2DView');
  assert.ok(react.includes('GRAPHICS_SHAPES_2D'), 'React shapes registry');
  assert.ok(react.includes('GRAPHICS_DRAWING_CONTEXTS'), 'React DrawingContext registry');

  const html = generateStandaloneHtml(g);
  assert.ok(html.includes('data-lean-canvas2d='), 'HTML canvas2d tag');
  assert.ok(html.includes('__renderAllGraphics'), 'HTML runtime renderer');

  const uno = generateUnoReactorCs(g);
  assert.ok(uno.includes('interface IDrawingContext2D'), 'Uno IDrawingContext2D');
  assert.ok(uno.includes('GraphicsSceneRegistry'), 'Uno GraphicsSceneRegistry');

  const ferro = generateFerroUIRs(g);
  assert.ok(ferro.includes('pub struct DrawingContext'), 'FerroUI DrawingContext');
  assert.ok(ferro.includes('pub enum DrawOp'), 'FerroUI DrawOp');

  const diag = renderDiagramSvg(g, { mode: 'clean' });
  assert.ok(diag.svg.includes('Canvas2D'), 'SVG diagram Canvas2D');
  assert.ok(diag.svg.includes('DrawCtx'), 'SVG diagram DrawCtx');
});

test('All 5 codegen targets + SVG diagram emit WebGL 3D Model & Scene artifacts for webgl_3d_studio', () => {
  const g = clonePreset('webgl_3d_studio');

  const lean = generateLeanSpec(g, { importLeanUI: false });
  assert.ok(lean.includes('structure Model3DSpec'), 'Lean Model3DSpec');
  assert.ok(lean.includes('structure Viewport3DSpec'), 'Lean Viewport3DSpec');
  assert.ok(lean.includes('_fov_safe : viewport3d_'), 'Lean FOV safety theorem');

  const react = generateReactTsx(g);
  assert.ok(react.includes('LeanViewport3DView'), 'React LeanViewport3DView');
  assert.ok(react.includes('GRAPHICS_MODELS_3D'), 'React 3D models registry');
  assert.ok(react.includes('GRAPHICS_LIGHTS_3D'), 'React 3D lights registry');

  const html = generateStandaloneHtml(g);
  assert.ok(html.includes('data-lean-viewport3d='), 'HTML viewport3d tag');
  assert.ok(html.includes('__GFX_MODELS_3D__'), 'HTML 3D models payload');

  const uno = generateUnoReactorCs(g);
  assert.ok(uno.includes('record Model3DAsset'), 'Uno Model3DAsset');
  assert.ok(uno.includes('Viewport3D'), 'Uno Viewport3D');

  const ferro = generateFerroUIRs(g);
  assert.ok(ferro.includes('pub struct Model3D'), 'FerroUI Model3D');
  assert.ok(ferro.includes('graphics_models_3d'), 'FerroUI graphics_models_3d');

  const diag = renderDiagramSvg(g, { mode: 'clean' });
  assert.ok(diag.svg.includes('WebGL3D'), 'SVG diagram WebGL3D');
});
