import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clonePreset,
  createDefaultNode,
  createSolutionFromTemplate,
  getNodePorts,
  isPortCompatible,
  parseRibbonConfig,
  resolveRibbonModel,
  searchRibbonCommands,
  serializeRibbonConfig
} from '../dist/index.js';

test('Office Ribbon node factories & typed ports (RibbonTab, RibbonGroup, RibbonItem) work cleanly', () => {
  const rib = createDefaultNode('ribbon', 1, 0, 0);
  const tab = createDefaultNode('ribbon_tab', 1, 100, 0);
  const grp = createDefaultNode('ribbon_group', 1, 200, 0);
  const btn = createDefaultNode('ribbon_button', 1, 300, 0);
  const gal = createDefaultNode('ribbon_gallery', 1, 400, 0);

  assert.equal(getNodePorts(tab).outputs[0].portType, 'RibbonTab');
  assert.equal(getNodePorts(grp).outputs[0].portType, 'RibbonGroup');
  assert.equal(getNodePorts(btn).outputs[0].portType, 'RibbonItem');
  assert.equal(getNodePorts(gal).outputs[0].portType, 'RibbonItem');

  const ribTabsIn = getNodePorts(rib).inputs.find((p) => p.id === 'tabs');
  const ribQatIn = getNodePorts(rib).inputs.find((p) => p.id === 'qat');
  const ribTplIn = getNodePorts(rib).inputs.find((p) => p.id === 'template');
  assert.ok(ribTabsIn && ribQatIn && ribTplIn);

  assert.equal(isPortCompatible(getNodePorts(tab).outputs[0], ribTabsIn), true);
  assert.equal(isPortCompatible(getNodePorts(btn).outputs[0], ribQatIn), true);
  assert.equal(isPortCompatible(getNodePorts(grp).outputs[0], ribTabsIn), false);
});

test('resolveRibbonModel binds ViewModel states, Contextual Tabs, ControlTemplate, QAT & Tell Me search', () => {
  const g = clonePreset('office_ribbon_word');
  const rib = g.nodes.find((n) => n.kind === 'ribbon');
  assert.ok(rib);

  // When hasImageSelected = false, Picture Format contextual tab is hidden (3 visible tabs)
  const m1 = resolveRibbonModel(rib, g, {
    activeTab: 'home',
    isBold: true,
    isItalic: false,
    isUnderline: false,
    textAlign: 'center',
    fontFamily: 'Georgia',
    textColor: '#047857',
    selectedStyle: 'Title',
    hasImageSelected: false,
    zoomPct: 125,
    saveCount: 3
  });
  assert.equal(m1.tabs.length, 4);
  assert.equal(m1.visibleTabs.length, 3);
  assert.equal(m1.templateNode?.templateName, 'OfficeRibbonChrome');
  assert.ok(m1.qatCommands.length >= 2);

  // Check VM reactive states on Font group commands & Styles gallery
  const homeTab = m1.visibleTabs.find((t) => t.tabId === 'home');
  assert.ok(homeTab);
  const fontGrp = homeTab.groups.find((gr) => gr.groupId === 'font');
  assert.ok(fontGrp);
  const boldEntry = fontGrp.entries.find((e) => e.entryKind === 'button' && e.command.commandId === 'bold');
  assert.ok(boldEntry && boldEntry.entryKind === 'button' && boldEntry.command.checked === true);

  const stylesGrp = homeTab.groups.find((gr) => gr.groupId === 'styles');
  const galEntry = stylesGrp?.entries.find((e) => e.entryKind === 'gallery');
  assert.ok(galEntry && galEntry.entryKind === 'gallery' && galEntry.gallery.selectedValue === 'Title');

  // When hasImageSelected = true, Picture Format contextual tab becomes visible (4 visible tabs)
  const m2 = resolveRibbonModel(rib, g, { activeTab: 'home', hasImageSelected: true });
  assert.equal(m2.visibleTabs.length, 4);
  assert.ok(m2.visibleTabs.some((t) => t.tabId === 'picture_format' && t.contextualGroup === 'Picture Tools'));

  // Tell Me search finds commands, split menu items, gallery styles & Backstage items
  const zoomHits = searchRibbonCommands(m2, 'zoom');
  assert.ok(zoomHits.some((h) => h.commandId === 'zoom_in'));
  const styleHits = searchRibbonCommands(m2, 'intense');
  assert.ok(styleHits.some((h) => h.kind === 'gallery_item'));
  const fileHits = searchRibbonCommands(m2, 'print');
  assert.ok(fileHits.some((h) => h.kind === 'backstage'));

  // Customization config serialization round-trip
  const json = serializeRibbonConfig(m2);
  const parsed = parseRibbonConfig(json);
  assert.ok(parsed);
  assert.equal(parsed.ribbonName, 'WordOfficeRibbon');
  assert.equal(parsed.layoutMode, 'classic');
});

test('Excel Ribbon preset & Ribbon solution templates instantiate cleanly', () => {
  const xl = clonePreset('office_ribbon_spreadsheet');
  const rib = xl.nodes.find((n) => n.kind === 'ribbon');
  assert.ok(rib);
  const m = resolveRibbonModel(rib, xl, { activeTab: 'home', chartSelected: true, showGridlines: true });
  assert.equal(m.accentHex, '#107c41');
  assert.equal(m.visibleTabs.length, 3);
  assert.ok(m.visibleTabs.some((t) => t.contextualGroup === 'Chart Tools'));

  const starter = createSolutionFromTemplate('office_ribbon_starter', 'RibbonStarter');
  assert.equal(starter.projects.length, 2);
  const suite = createSolutionFromTemplate('enterprise_office_ribbon_suite', 'EnterpriseOffice');
  assert.equal(suite.projects.length, 3);
  assert.ok(suite.scratchpads && suite.scratchpads.length >= 2);
});
