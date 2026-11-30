import type { PresetDefinition } from '../types.js';

/**
 * Full Microsoft Office Word-compatible Ribbon Control showcase:
 * - File Backstage overlay, Quick Access Toolbar (Save / Bold), Tell Me search, KeyTips (Alt)
 * - 3 Standard Tabs (Home, Insert, View) + Contextual Tab Group ("Picture Tools · Picture Format")
 * - 7 Ribbon Groups with Dialog Box Launchers, Split Paste menu, Font/Color pickers,
 *   Toggle Bold/Italic/Underline/Align, In-Ribbon Styles Gallery, and ControlTemplate chrome
 * - Fully connected to LeanUI ViewModel states, Actions, Live Document Preview & Lean 4 Invariants
 */
export const OFFICE_RIBBON_WORD_PRESET: PresetDefinition = {
  key: 'office_ribbon_word',
  label: 'Office Word Ribbon & ViewModel Document Suite',
  title: 'OfficeWordRibbonStudio',
  nodes: [
    // === ViewModel States ===
    { id: 'st_tab', category: 'viewmodel', kind: 'state', name: 'activeTab', leanType: 'String', initValue: 'home', x: 40, y: 40 },
    { id: 'st_bold', category: 'viewmodel', kind: 'state', name: 'isBold', leanType: 'Bool', initValue: 'false', x: 40, y: 120 },
    { id: 'st_italic', category: 'viewmodel', kind: 'state', name: 'isItalic', leanType: 'Bool', initValue: 'false', x: 40, y: 200 },
    { id: 'st_under', category: 'viewmodel', kind: 'state', name: 'isUnderline', leanType: 'Bool', initValue: 'false', x: 40, y: 280 },
    { id: 'st_align', category: 'viewmodel', kind: 'state', name: 'textAlign', leanType: 'String', initValue: 'left', x: 40, y: 360 },
    { id: 'st_font', category: 'viewmodel', kind: 'state', name: 'fontFamily', leanType: 'String', initValue: 'Segoe UI', x: 40, y: 440 },
    { id: 'st_color', category: 'viewmodel', kind: 'state', name: 'textColor', leanType: 'String', initValue: '#185abd', x: 40, y: 520 },
    { id: 'st_style', category: 'viewmodel', kind: 'state', name: 'selectedStyle', leanType: 'String', initValue: 'Heading 1', x: 40, y: 600 },
    { id: 'st_img', category: 'viewmodel', kind: 'state', name: 'hasImageSelected', leanType: 'Bool', initValue: 'false', x: 40, y: 680 },
    { id: 'st_zoom', category: 'viewmodel', kind: 'state', name: 'zoomPct', leanType: 'Nat', initValue: '100', x: 40, y: 760 },
    { id: 'st_saves', category: 'viewmodel', kind: 'state', name: 'saveCount', leanType: 'Nat', initValue: '1', x: 40, y: 840 },

    // === Formal Lean 4 Invariant ===
    {
      id: 'inv_zoom',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'ZoomBoundsSafe',
      expr: 'zoomPct <= 400',
      x: 280,
      y: 760
    },
    // === Reactive Computed Readouts for Live Document Canvas ===
    {
      id: 'cmp_doc_status',
      category: 'viewmodel',
      kind: 'computed',
      name: 'docStatusSummary',
      leanType: 'String',
      expr: '"Style: " + selectedStyle + " · Font: " + fontFamily + " · Align: " + textAlign + " · Zoom: " + zoomPct + "% · Revisions: " + saveCount',
      x: 1540,
      y: 720
    },
    {
      id: 'cmp_doc_flags',
      category: 'viewmodel',
      kind: 'computed',
      name: 'docFormatFlags',
      leanType: 'String',
      expr: '"Bold=" + isBold + " · Italic=" + isItalic + " · Underline=" + isUnderline + " · Color=" + textColor + " · PictureSelected=" + hasImageSelected',
      x: 1540,
      y: 820
    },

    // === ViewModel Actions ===
    { id: 'act_bold', category: 'viewmodel', kind: 'action', name: 'ToggleBold', expr: 'isBold = !isBold', x: 280, y: 120 },
    { id: 'act_italic', category: 'viewmodel', kind: 'action', name: 'ToggleItalic', expr: 'isItalic = !isItalic', x: 280, y: 200 },
    { id: 'act_under', category: 'viewmodel', kind: 'action', name: 'ToggleUnderline', expr: 'isUnderline = !isUnderline', x: 280, y: 280 },
    { id: 'act_save', category: 'viewmodel', kind: 'action', name: 'SaveDocument', expr: 'saveCount = saveCount + 1', x: 280, y: 840 },
    { id: 'act_pic', category: 'viewmodel', kind: 'action', name: 'TogglePictureSelection', expr: 'hasImageSelected = !hasImageSelected', x: 280, y: 680 },
    { id: 'act_zoom_in', category: 'viewmodel', kind: 'action', name: 'ZoomIn', expr: 'zoomPct = min(zoomPct + 25, 400)', x: 280, y: 600 },
    { id: 'act_zoom_out', category: 'viewmodel', kind: 'action', name: 'ZoomOut', expr: 'zoomPct = max(zoomPct - 25, 50)', x: 280, y: 520 },
    {
      id: 'act_clear',
      category: 'viewmodel',
      kind: 'action',
      name: 'ClearFormatting',
      expr: 'isBold = false; isItalic = false; isUnderline = false; selectedStyle = "Normal"; textAlign = "left"',
      x: 280,
      y: 360
    },

    // === Verified ControlTemplate for Templated Ribbon Chrome ===
    {
      id: 'tpl_ribbon',
      category: 'design',
      kind: 'control_template',
      name: 'OfficeRibbonChrome',
      templateName: 'OfficeRibbonChrome',
      targetKind: 'ribbon',
      rootContainer: 'border',
      props: [
        { name: 'accentHex', propType: 'Color', defaultValue: '#185abd' },
        { name: 'surfaceHex', propType: 'Color', defaultValue: '#f3f6fb' },
        { name: 'radiusPx', propType: 'Nat', defaultValue: '8' }
      ],
      parts: [
        { id: 'p_header', kind: 'border', text: 'RibbonTitleBar', bg: '#185abd', fg: '#ffffff', radius: '6px', padding: '6px', fontSize: '12px' },
        { id: 'p_band', kind: 'content_presenter', text: 'RibbonCommandBand', bg: '#ffffff', fg: '#0f172a', radius: '6px', padding: '8px', fontSize: '12px' }
      ],
      x: 540,
      y: 40
    },

    // === Ribbon Items (Home -> Clipboard) ===
    {
      id: 'rb_save',
      category: 'design',
      kind: 'ribbon_button',
      name: 'QatSaveBtn',
      commandId: 'save',
      label: 'Save',
      icon: '💾',
      buttonKind: 'push',
      size: 'small',
      keyTip: '1',
      shortcut: 'Ctrl+S',
      screenTipTitle: 'Save Document (Ctrl+S)',
      screenTipBody: 'Increments revision counter in the verified ViewModel.',
      pinToQat: true,
      x: 540,
      y: 160
    },
    {
      id: 'rb_paste',
      category: 'design',
      kind: 'ribbon_button',
      name: 'PasteSplitBtn',
      commandId: 'paste',
      label: 'Paste',
      icon: '📋',
      buttonKind: 'split',
      size: 'large',
      keyTip: 'V',
      shortcut: 'Ctrl+V',
      screenTipTitle: 'Paste (Ctrl+V)',
      screenTipBody: 'Paste clipboard content or choose a paste option from the split menu.',
      actionExpr: 'saveCount = saveCount + 1',
      menuItems: [
        { id: 'paste_keep', label: 'Keep Source Formatting', icon: '📄', shortcut: 'K', actionExpr: 'selectedStyle = "Heading 1"' },
        { id: 'paste_merge', label: 'Merge Formatting', icon: '🔀', shortcut: 'M', actionExpr: 'selectedStyle = "Normal"' },
        { id: 'paste_plain', label: 'Keep Text Only', icon: '📝', shortcut: 'T', actionExpr: 'isBold = false; isItalic = false' }
      ],
      x: 540,
      y: 250
    },
    {
      id: 'rb_cut',
      category: 'design',
      kind: 'ribbon_button',
      name: 'CutBtn',
      commandId: 'cut',
      label: 'Cut',
      icon: '✂',
      buttonKind: 'push',
      size: 'medium',
      keyTip: 'X',
      shortcut: 'Ctrl+X',
      screenTipTitle: 'Cut (Ctrl+X)',
      screenTipBody: 'Remove the selection and place it on the clipboard.',
      x: 540,
      y: 340
    },
    {
      id: 'rb_copy',
      category: 'design',
      kind: 'ribbon_button',
      name: 'CopyBtn',
      commandId: 'copy',
      label: 'Copy',
      icon: '📑',
      buttonKind: 'push',
      size: 'medium',
      keyTip: 'C',
      shortcut: 'Ctrl+C',
      screenTipTitle: 'Copy (Ctrl+C)',
      screenTipBody: 'Copy the selection to the clipboard.',
      x: 540,
      y: 430
    },

    // === Ribbon Items (Home -> Font) ===
    {
      id: 'rb_font',
      category: 'design',
      kind: 'ribbon_button',
      name: 'FontFamilyCombo',
      commandId: 'font_family',
      label: 'Font',
      icon: 'Aa',
      buttonKind: 'combobox',
      size: 'medium',
      keyTip: 'FF',
      screenTipTitle: 'Font Family',
      screenTipBody: 'Pick a typeface bound to the document ViewModel.',
      valueExpr: 'fontFamily',
      actionExpr: 'fontFamily = $value',
      options: ['Segoe UI', 'Calibri', 'Georgia', 'Consolas', 'Aptos'],
      x: 540,
      y: 520
    },
    {
      id: 'rb_bold',
      category: 'design',
      kind: 'ribbon_button',
      name: 'BoldToggle',
      commandId: 'bold',
      label: 'Bold',
      icon: 'B',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: '1',
      shortcut: 'Ctrl+B',
      screenTipTitle: 'Bold (Ctrl+B)',
      screenTipBody: 'Make selected text bold.',
      checkedExpr: 'isBold',
      pinToQat: true,
      x: 540,
      y: 610
    },
    {
      id: 'rb_italic',
      category: 'design',
      kind: 'ribbon_button',
      name: 'ItalicToggle',
      commandId: 'italic',
      label: 'Italic',
      icon: 'I',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: '2',
      shortcut: 'Ctrl+I',
      screenTipTitle: 'Italic (Ctrl+I)',
      screenTipBody: 'Italicize selected text.',
      checkedExpr: 'isItalic',
      x: 540,
      y: 700
    },
    {
      id: 'rb_under',
      category: 'design',
      kind: 'ribbon_button',
      name: 'UnderlineToggle',
      commandId: 'underline',
      label: 'Underline',
      icon: 'U',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: '3',
      shortcut: 'Ctrl+U',
      screenTipTitle: 'Underline (Ctrl+U)',
      screenTipBody: 'Underline selected text.',
      checkedExpr: 'isUnderline',
      x: 540,
      y: 790
    },
    {
      id: 'rb_color',
      category: 'design',
      kind: 'ribbon_button',
      name: 'FontColorPicker',
      commandId: 'font_color',
      label: 'Color',
      icon: '🎨',
      buttonKind: 'color_picker',
      size: 'small',
      keyTip: 'FC',
      screenTipTitle: 'Font Color',
      screenTipBody: 'Change the color of your text.',
      valueExpr: 'textColor',
      actionExpr: 'textColor = $value',
      options: ['#185abd', '#0f172a', '#b91c1c', '#047857', '#6d28d9', '#b45309'],
      x: 540,
      y: 880
    },

    // === Ribbon Items (Home -> Paragraph) ===
    {
      id: 'rb_align_l',
      category: 'design',
      kind: 'ribbon_button',
      name: 'AlignLeftBtn',
      commandId: 'align_left',
      label: 'Left',
      icon: '⫷',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: 'AL',
      checkedExpr: 'textAlign == "left"',
      actionExpr: 'textAlign = "left"',
      x: 780,
      y: 160
    },
    {
      id: 'rb_align_c',
      category: 'design',
      kind: 'ribbon_button',
      name: 'AlignCenterBtn',
      commandId: 'align_center',
      label: 'Center',
      icon: '☰',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: 'AC',
      checkedExpr: 'textAlign == "center"',
      actionExpr: 'textAlign = "center"',
      x: 780,
      y: 250
    },
    {
      id: 'rb_align_r',
      category: 'design',
      kind: 'ribbon_button',
      name: 'AlignRightBtn',
      commandId: 'align_right',
      label: 'Right',
      icon: '⫸',
      buttonKind: 'toggle',
      size: 'small',
      keyTip: 'AR',
      checkedExpr: 'textAlign == "right"',
      actionExpr: 'textAlign = "right"',
      x: 780,
      y: 340
    },
    {
      id: 'rb_clear',
      category: 'design',
      kind: 'ribbon_button',
      name: 'ClearFmtBtn',
      commandId: 'clear_fmt',
      label: 'Clear All',
      icon: '🧹',
      buttonKind: 'push',
      size: 'medium',
      keyTip: 'E',
      screenTipTitle: 'Clear All Formatting',
      screenTipBody: 'Reset bold, italic, underline, alignment, and style.',
      x: 780,
      y: 430
    },

    // === Ribbon Items (Home -> Styles Gallery) ===
    {
      id: 'rg_styles',
      category: 'design',
      kind: 'ribbon_gallery',
      name: 'WordStylesGallery',
      galleryId: 'word_styles',
      title: 'Document Styles',
      columns: 4,
      itemWidthPx: 84,
      selectedExpr: 'selectedStyle',
      allowExpandPopover: true,
      items: [
        { id: 'Normal', label: 'Normal', category: 'Body', previewText: 'AaBbCcDd', previewBgHex: '#ffffff', previewFgHex: '#0f172a', previewFontWeight: 'normal', previewFontSizePx: 12, actionExpr: 'selectedStyle = "Normal"' },
        { id: 'Heading 1', label: 'Heading 1', category: 'Headings', previewText: 'AaBbCc', previewBgHex: '#eff6ff', previewFgHex: '#185abd', previewFontWeight: '700', previewFontSizePx: 15, actionExpr: 'selectedStyle = "Heading 1"' },
        { id: 'Heading 2', label: 'Heading 2', category: 'Headings', previewText: 'AaBbCc', previewBgHex: '#f0f9ff', previewFgHex: '#0369a1', previewFontWeight: '600', previewFontSizePx: 13, actionExpr: 'selectedStyle = "Heading 2"' },
        { id: 'Title', label: 'Title', category: 'Headings', previewText: 'AaBb', previewBgHex: '#f8fafc', previewFgHex: '#1e293b', previewFontWeight: '700', previewFontSizePx: 16, actionExpr: 'selectedStyle = "Title"' },
        { id: 'Quote', label: 'Quote', category: 'Editorial', previewText: '“AaBb”', previewBgHex: '#f8fafc', previewFgHex: '#475569', previewFontWeight: 'normal', previewFontSizePx: 12, actionExpr: 'selectedStyle = "Quote"' },
        { id: 'Intense', label: 'Intense', category: 'Emphasis', previewText: 'AaBbCc', previewBgHex: '#eef2ff', previewFgHex: '#4338ca', previewFontWeight: '700', previewFontSizePx: 13, actionExpr: 'selectedStyle = "Intense"' }
      ],
      x: 780,
      y: 540
    },

    // === Ribbon Items (Insert & View & Contextual Picture Format) ===
    {
      id: 'rb_picture',
      category: 'design',
      kind: 'ribbon_button',
      name: 'InsertPictureBtn',
      commandId: 'insert_picture',
      label: 'Pictures',
      icon: '🖼',
      buttonKind: 'toggle',
      size: 'large',
      keyTip: 'P',
      screenTipTitle: 'Insert / Select Picture',
      screenTipBody: 'Toggles Picture Selection to reveal the Contextual Picture Format tab.',
      checkedExpr: 'hasImageSelected',
      x: 780,
      y: 660
    },
    {
      id: 'rb_table',
      category: 'design',
      kind: 'ribbon_button',
      name: 'InsertTableBtn',
      commandId: 'insert_table',
      label: 'Table',
      icon: '⊞',
      buttonKind: 'dropdown',
      size: 'large',
      keyTip: 'T',
      menuItems: [
        { id: 'tbl_3x3', label: 'Insert 3×3 Table', icon: '⊞', actionExpr: 'saveCount = saveCount + 1' },
        { id: 'tbl_5x4', label: 'Insert 5×4 Data Grid', icon: '▦', actionExpr: 'saveCount = saveCount + 1' }
      ],
      x: 780,
      y: 750
    },
    {
      id: 'rb_zoom_in',
      category: 'design',
      kind: 'ribbon_button',
      name: 'ZoomInBtn',
      commandId: 'zoom_in',
      label: 'Zoom In',
      icon: '🔍+',
      buttonKind: 'push',
      size: 'large',
      keyTip: 'ZI',
      x: 780,
      y: 840
    },
    {
      id: 'rb_zoom_out',
      category: 'design',
      kind: 'ribbon_button',
      name: 'ZoomOutBtn',
      commandId: 'zoom_out',
      label: 'Zoom Out',
      icon: '🔍−',
      buttonKind: 'push',
      size: 'large',
      keyTip: 'ZO',
      x: 780,
      y: 930
    },
    {
      id: 'rb_pic_border',
      category: 'design',
      kind: 'ribbon_button',
      name: 'PictureBorderBtn',
      commandId: 'pic_border',
      label: 'Picture Style',
      icon: '✨',
      buttonKind: 'push',
      size: 'large',
      keyTip: 'PS',
      actionExpr: 'selectedStyle = "Intense"',
      x: 780,
      y: 1020
    },

    // === Ribbon Groups ===
    { id: 'grp_clip', category: 'design', kind: 'ribbon_group', name: 'ClipboardGroup', groupId: 'clipboard', label: 'Clipboard', showDialogLauncher: true, collapsePriority: 3, x: 1040, y: 160 },
    { id: 'grp_font', category: 'design', kind: 'ribbon_group', name: 'FontGroup', groupId: 'font', label: 'Font', showDialogLauncher: true, collapsePriority: 1, x: 1040, y: 310 },
    { id: 'grp_para', category: 'design', kind: 'ribbon_group', name: 'ParagraphGroup', groupId: 'paragraph', label: 'Paragraph', showDialogLauncher: true, collapsePriority: 2, x: 1040, y: 460 },
    { id: 'grp_styles', category: 'design', kind: 'ribbon_group', name: 'StylesGroup', groupId: 'styles', label: 'Styles', showDialogLauncher: true, collapsePriority: 4, x: 1040, y: 610 },
    { id: 'grp_illust', category: 'design', kind: 'ribbon_group', name: 'IllustrationsGroup', groupId: 'illustrations', label: 'Tables & Media', showDialogLauncher: false, collapsePriority: 1, x: 1040, y: 740 },
    { id: 'grp_zoom', category: 'design', kind: 'ribbon_group', name: 'ZoomGroup', groupId: 'zoom', label: 'Zoom & View', showDialogLauncher: false, collapsePriority: 1, x: 1040, y: 860 },
    { id: 'grp_pic_adj', category: 'design', kind: 'ribbon_group', name: 'PictureAdjustGroup', groupId: 'pic_adjust', label: 'Picture Styles', showDialogLauncher: true, collapsePriority: 1, x: 1040, y: 980 },

    // === Ribbon Tabs ===
    { id: 'tab_home', category: 'design', kind: 'ribbon_tab', name: 'HomeTab', tabId: 'home', label: 'Home', keyTip: 'H', order: 1, x: 1280, y: 240 },
    { id: 'tab_insert', category: 'design', kind: 'ribbon_tab', name: 'InsertTab', tabId: 'insert', label: 'Insert', keyTip: 'N', order: 2, x: 1280, y: 460 },
    { id: 'tab_view', category: 'design', kind: 'ribbon_tab', name: 'ViewTab', tabId: 'view', label: 'View', keyTip: 'W', order: 3, x: 1280, y: 680 },
    {
      id: 'tab_pic_ctx',
      category: 'design',
      kind: 'ribbon_tab',
      name: 'PictureFormatTab',
      tabId: 'picture_format',
      label: 'Picture Format',
      keyTip: 'JP',
      contextualGroup: 'Picture Tools',
      contextualColorHex: '#0f766e',
      visibleWhenExpr: 'hasImageSelected',
      order: 4,
      x: 1280,
      y: 900
    },

    // === Root View & Office Ribbon + Live Document Surface ===
    { id: 'v_root', category: 'view', kind: 'container', name: 'WordAppRoot', tag: 'section', layout: 'col', styleVariant: 'card', x: 1540, y: 120 },
    {
      id: 'v_ribbon',
      category: 'view',
      kind: 'ribbon',
      name: 'WordOfficeRibbon',
      appTitle: 'LeanUI Word',
      documentTitle: 'Verified_Architecture_Spec.docx',
      accentHex: '#185abd',
      theme: 'office_light',
      layoutMode: 'classic',
      collapsible: true,
      collapsed: false,
      showQat: true,
      qatPosition: 'above',
      showSearch: true,
      searchPlaceholder: 'Tell me what you want to do…',
      showFileBackstage: true,
      fileLabel: 'File',
      backstageItems: [
        { id: 'info', label: 'Info', icon: 'ℹ', description: 'Document properties & Lean 4 verification certificate' },
        { id: 'new', label: 'New', icon: '📄', description: 'Create a new verified document', actionExpr: 'saveCount = 1; selectedStyle = "Normal"' },
        { id: 'save', label: 'Save', icon: '💾', description: 'Persist changes to workspace', actionName: 'SaveDocument' },
        { id: 'export', label: 'Export', icon: '📤', description: 'Export to HTML, React, Uno, FerroUI, or Lean 4' },
        { id: 'print', label: 'Print', icon: '🖨', description: 'Print document with current page setup' }
      ],
      showKeyTips: false,
      activeTabId: 'home',
      templateName: 'OfficeRibbonChrome',
      ariaLabel: 'LeanUI Word Office Ribbon',
      x: 1540,
      y: 340
    },
    { id: 'v_doc_card', category: 'view', kind: 'card', name: 'DocumentCanvasCard', title: 'Live Document Canvas (Bound to Ribbon ViewModel)', subtitle: 'Format commands, styles gallery, and contextual tabs update live', footerText: 'Verified Office Ribbon ↔ ViewModel Sync', elevated: true, x: 1540, y: 580 },
    {
      id: 'v_doc_status',
      category: 'view',
      kind: 'text',
      name: 'DocStatusLine',
      tag: 'p',
      staticText: 'Style: {selectedStyle} · Font: {fontFamily} · Align: {textAlign} · Zoom: {zoomPct}% · Revisions: {saveCount}',
      prefixText: '',
      suffixText: '',
      x: 1780,
      y: 520
    },
    {
      id: 'v_doc_flags',
      category: 'view',
      kind: 'text',
      name: 'DocFormatFlags',
      tag: 'p',
      staticText: 'Bold={isBold} · Italic={isItalic} · Underline={isUnderline} · Color={textColor} · PictureSelected={hasImageSelected}',
      prefixText: '',
      suffixText: '',
      x: 1780,
      y: 620
    },
    {
      id: 'v_pic_btn',
      category: 'view',
      kind: 'button',
      name: 'SelectDocImageBtn',
      label: '🖼 Toggle Picture Selection (Shows Contextual Tab)',
      variant: 'secondary',
      x: 1780,
      y: 720
    }
  ],
  edges: [
    // Wire ViewModel actions to Ribbon commands
    { id: 'e_b_bold', fromNode: 'rb_bold', fromPort: 'onClick', toNode: 'act_bold', toPort: 'trigger' },
    { id: 'e_b_italic', fromNode: 'rb_italic', fromPort: 'onClick', toNode: 'act_italic', toPort: 'trigger' },
    { id: 'e_b_under', fromNode: 'rb_under', fromPort: 'onClick', toNode: 'act_under', toPort: 'trigger' },
    { id: 'e_b_save', fromNode: 'rb_save', fromPort: 'onClick', toNode: 'act_save', toPort: 'trigger' },
    { id: 'e_b_clear', fromNode: 'rb_clear', fromPort: 'onClick', toNode: 'act_clear', toPort: 'trigger' },
    { id: 'e_b_pic', fromNode: 'rb_picture', fromPort: 'onClick', toNode: 'act_pic', toPort: 'trigger' },
    { id: 'e_b_zi', fromNode: 'rb_zoom_in', fromPort: 'onClick', toNode: 'act_zoom_in', toPort: 'trigger' },
    { id: 'e_b_zo', fromNode: 'rb_zoom_out', fromPort: 'onClick', toNode: 'act_zoom_out', toPort: 'trigger' },
    { id: 'e_v_pic', fromNode: 'v_pic_btn', fromPort: 'onClick', toNode: 'act_pic', toPort: 'trigger' },

    // Wire Items -> Groups
    { id: 'e_g_clip1', fromNode: 'rb_paste', fromPort: 'out', toNode: 'grp_clip', toPort: 'items' },
    { id: 'e_g_clip2', fromNode: 'rb_cut', fromPort: 'out', toNode: 'grp_clip', toPort: 'items' },
    { id: 'e_g_clip3', fromNode: 'rb_copy', fromPort: 'out', toNode: 'grp_clip', toPort: 'items' },

    { id: 'e_g_font1', fromNode: 'rb_font', fromPort: 'out', toNode: 'grp_font', toPort: 'items' },
    { id: 'e_g_font2', fromNode: 'rb_bold', fromPort: 'out', toNode: 'grp_font', toPort: 'items' },
    { id: 'e_g_font3', fromNode: 'rb_italic', fromPort: 'out', toNode: 'grp_font', toPort: 'items' },
    { id: 'e_g_font4', fromNode: 'rb_under', fromPort: 'out', toNode: 'grp_font', toPort: 'items' },
    { id: 'e_g_font5', fromNode: 'rb_color', fromPort: 'out', toNode: 'grp_font', toPort: 'items' },

    { id: 'e_g_para1', fromNode: 'rb_align_l', fromPort: 'out', toNode: 'grp_para', toPort: 'items' },
    { id: 'e_g_para2', fromNode: 'rb_align_c', fromPort: 'out', toNode: 'grp_para', toPort: 'items' },
    { id: 'e_g_para3', fromNode: 'rb_align_r', fromPort: 'out', toNode: 'grp_para', toPort: 'items' },
    { id: 'e_g_para4', fromNode: 'rb_clear', fromPort: 'out', toNode: 'grp_para', toPort: 'items' },

    { id: 'e_g_styles1', fromNode: 'rg_styles', fromPort: 'out', toNode: 'grp_styles', toPort: 'items' },

    { id: 'e_g_ins1', fromNode: 'rb_picture', fromPort: 'out', toNode: 'grp_illust', toPort: 'items' },
    { id: 'e_g_ins2', fromNode: 'rb_table', fromPort: 'out', toNode: 'grp_illust', toPort: 'items' },

    { id: 'e_g_zm1', fromNode: 'rb_zoom_in', fromPort: 'out', toNode: 'grp_zoom', toPort: 'items' },
    { id: 'e_g_zm2', fromNode: 'rb_zoom_out', fromPort: 'out', toNode: 'grp_zoom', toPort: 'items' },

    { id: 'e_g_pic1', fromNode: 'rb_pic_border', fromPort: 'out', toNode: 'grp_pic_adj', toPort: 'items' },

    // Wire Groups -> Tabs
    { id: 'e_t_h1', fromNode: 'grp_clip', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t_h2', fromNode: 'grp_font', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t_h3', fromNode: 'grp_para', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t_h4', fromNode: 'grp_styles', fromPort: 'out', toNode: 'tab_home', toPort: 'groups' },
    { id: 'e_t_ins', fromNode: 'grp_illust', fromPort: 'out', toNode: 'tab_insert', toPort: 'groups' },
    { id: 'e_t_view', fromNode: 'grp_zoom', fromPort: 'out', toNode: 'tab_view', toPort: 'groups' },
    { id: 'e_t_pic', fromNode: 'grp_pic_adj', fromPort: 'out', toNode: 'tab_pic_ctx', toPort: 'groups' },

    // Wire Tabs, QAT, ActiveTab & ControlTemplate -> Ribbon
    { id: 'e_r_t1', fromNode: 'tab_home', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r_t2', fromNode: 'tab_insert', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r_t3', fromNode: 'tab_view', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r_t4', fromNode: 'tab_pic_ctx', fromPort: 'out', toNode: 'v_ribbon', toPort: 'tabs' },
    { id: 'e_r_qat', fromNode: 'rb_save', fromPort: 'out', toNode: 'v_ribbon', toPort: 'qat' },
    { id: 'e_r_tab', fromNode: 'st_tab', fromPort: 'val', toNode: 'v_ribbon', toPort: 'activeTab' },
    { id: 'e_r_tpl', fromNode: 'tpl_ribbon', fromPort: 'template', toNode: 'v_ribbon', toPort: 'template' },

    // View hierarchy
    { id: 'e_root_r', fromNode: 'v_root', fromPort: 'children', toNode: 'v_ribbon', toPort: 'parent' },
    { id: 'e_root_c', fromNode: 'v_root', fromPort: 'children', toNode: 'v_doc_card', toPort: 'parent' },
    { id: 'e_card_s', fromNode: 'v_doc_card', fromPort: 'children', toNode: 'v_doc_status', toPort: 'parent' },
    { id: 'e_card_f', fromNode: 'v_doc_card', fromPort: 'children', toNode: 'v_doc_flags', toPort: 'parent' },
    { id: 'e_card_b', fromNode: 'v_doc_card', fromPort: 'children', toNode: 'v_pic_btn', toPort: 'parent' },
    { id: 'e_bind_s', fromNode: 'cmp_doc_status', fromPort: 'out', toNode: 'v_doc_status', toPort: 'text' },
    { id: 'e_bind_f', fromNode: 'cmp_doc_flags', fromPort: 'out', toNode: 'v_doc_flags', toPort: 'text' }
  ]
};
