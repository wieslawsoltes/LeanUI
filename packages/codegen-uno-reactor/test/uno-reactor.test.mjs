import assert from 'node:assert/strict';
import test from 'node:test';
import { PRESET_LIST, clonePreset, createDefaultSolution } from '@leanui/core';
import {
  generateUnoMvvmXamlBundle,
  generateUnoMvvmXamlProject,
  generateUnoMvvmXamlProjectZip,
  generateUnoMvvmXamlSolutionProject,
  generateUnoReactorCs,
  generateUnoReactorProject,
  generateUnoReactorProjectZip,
  generateUnoReactorSolutionProject,
  unoReactorCodegenPlugin
} from '../dist/index.js';

test('@leanui/codegen-uno-reactor emits Uno Platform 7 Reactor C#, .NET 10 projects & PKZIP archives', () => {
  for (const preset of PRESET_LIST) {
    const cs = generateUnoReactorCs(preset);
    assert.ok(cs.includes('using Microsoft.UI.Reactor;'));
    assert.ok(cs.includes('using LeanUI.Runtime;'));
    assert.ok(cs.includes(': Component'));
  }

  const ide = clonePreset('workspace_ide');
  const files = generateUnoReactorProject(ide);
  assert.ok(files['global.json'].includes('"Uno.Sdk": "7.0.22"'));
  assert.ok(files['WorkspaceIDE/WorkspaceIDE.csproj'].includes('<UnoFeatures>Reactor</UnoFeatures>'));

  const slnFiles = generateUnoReactorSolutionProject(createDefaultSolution());
  assert.ok(Object.keys(slnFiles).some((k) => k.endsWith('AppShellComponent.cs')));

  const zip = generateUnoReactorProjectZip(ide);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  assert.equal(unoReactorCodegenPlugin.id, 'uno_reactor');
});

test('@leanui/codegen-uno-reactor emits Uno Platform 7 MVVM + Views + XAML across all presets, projects & ZIPs', () => {
  for (const preset of PRESET_LIST) {
    const bundle = generateUnoMvvmXamlBundle(preset);
    assert.ok(bundle.viewXaml.includes('<Page'));
    assert.ok(bundle.viewXaml.includes('{x:Bind ViewModel.ProofStatusText, Mode=OneWay}'));
    assert.ok(bundle.viewModelCs.includes('using CommunityToolkit.Mvvm.ComponentModel;'));
    assert.ok(bundle.viewModelCs.includes(': ObservableObject'));
    assert.ok(bundle.viewModelCs.includes('public IRelayCommand ResetCommand'));
    assert.ok(bundle.viewCodeBehindCs.includes('InitializeComponent();'));
  }

  const ide = clonePreset('workspace_ide');
  const mvvmFiles = generateUnoMvvmXamlProject(ide);
  assert.ok(mvvmFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('<UnoFeatures>Mvvm;Toolkit;ThemeService</UnoFeatures>'));
  assert.ok(mvvmFiles['WorkspaceIDE/WorkspaceIDE.csproj'].includes('CommunityToolkit.Mvvm'));
  assert.ok(mvvmFiles['WorkspaceIDE/App.xaml'].includes('<Application'));
  assert.ok(mvvmFiles['WorkspaceIDE/ViewModels/WorkspaceIDEViewModel.cs'].includes('WorkspaceIDEViewModel'));
  assert.ok(mvvmFiles['WorkspaceIDE/Views/WorkspaceIDEPage.xaml'].includes('x:Class="WorkspaceIDEApp.Views.WorkspaceIDEPage"'));
  assert.ok(mvvmFiles['WorkspaceIDE/Views/WorkspaceIDEPage.xaml.cs'].includes('DataContext = ViewModel;'));
  assert.ok(mvvmFiles['WorkspaceIDE.Tests/WorkspaceIDEMvvmTests.cs'].includes('AllInvariantsHold'));

  // Mode delegation via unified entry points & plugin
  const delegatedFiles = generateUnoReactorProject(ide, { mode: 'mvvm_xaml' });
  assert.ok('WorkspaceIDE/Views/WorkspaceIDEPage.xaml' in delegatedFiles);
  assert.equal(unoReactorCodegenPlugin.getFileName(ide, { mode: 'mvvm_xaml', artifact: 'xaml' }), 'WorkspaceIDEPage.xaml');
  assert.equal(unoReactorCodegenPlugin.getFileName(ide, { mode: 'mvvm_xaml', artifact: 'viewmodel' }), 'WorkspaceIDEViewModel.cs');

  const slnMvvm = generateUnoMvvmXamlSolutionProject(createDefaultSolution());
  assert.ok(Object.keys(slnMvvm).some((k) => k.endsWith('Views/ShellPage.xaml')));
  assert.ok(Object.keys(slnMvvm).some((k) => k.endsWith('ViewModels/ShellViewModel.cs')));

  const zip = generateUnoMvvmXamlProjectZip(ide);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
});
