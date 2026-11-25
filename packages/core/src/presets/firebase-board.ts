import type { PresetDefinition } from '../types.js';

export const FIREBASE_BOARD_PRESET: PresetDefinition = {
  key: 'firebase_board',
  label: 'Firebase Realtime Board & Local File CSV/JSON',
  title: 'FirebaseLiveWorkspace',
  nodes: [
    {
      id: 'grp_fb_data',
      category: 'organization',
      kind: 'group',
      name: 'Firebase Firestore Sync & Local CSV File',
      x: 16,
      y: 12,
      width: 570,
      height: 780,
      color: '#f59e0b'
    },
    {
      id: 'grp_fb_ui',
      category: 'organization',
      kind: 'group',
      name: 'Realtime Board & File Importer UI',
      x: 614,
      y: 12,
      width: 600,
      height: 780,
      color: '#06b6d4'
    },
    {
      id: 'ds_tickets',
      category: 'data',
      kind: 'datasource',
      name: 'liveTickets',
      provider: 'firestore',
      itemName: 'TicketDoc',
      endpoint: 'local://firestore/live_tickets',
      firebaseProjectId: 'leanui-cloud-demo',
      firebaseCollection: 'live_tickets',
      realtimeSync: true,
      securityRule: 'allow read, write: if request.auth != null',
      primaryKeyField: 'id',
      autoLoad: true,
      persistLocally: true,
      schema: [
        { name: 'id', type: 'Nat', primaryKey: true, autoIncrement: true, required: true },
        { name: 'title', type: 'String', required: true },
        { name: 'priority', type: 'String', defaultValue: 'High' },
        { name: 'votes', type: 'Nat', defaultValue: '1' },
        { name: 'resolved', type: 'Bool', defaultValue: 'false' }
      ],
      seedRows: [
        { id: 1, title: 'Enable multi-tab Firestore onSnapshot sync', priority: 'High', votes: 24, resolved: false },
        { id: 2, title: 'Add CSV & JSON local file drag-drop import', priority: 'High', votes: 19, resolved: false },
        { id: 3, title: 'Verify REST & GraphQL connector schemas in Lean 4', priority: 'Medium', votes: 15, resolved: true },
        { id: 4, title: 'Support Hacker News live feed filtering', priority: 'High', votes: 31, resolved: false }
      ],
      x: 40,
      y: 55
    },
    {
      id: 'ds_local_csv',
      category: 'data',
      kind: 'datasource',
      name: 'localImportFile',
      provider: 'local_file',
      itemName: 'ImportedRow',
      endpoint: 'datasets/team_metrics.csv',
      fileFormat: 'csv',
      primaryKeyField: 'id',
      autoLoad: true,
      persistLocally: true,
      schema: [
        { name: 'id', type: 'Nat', primaryKey: true, autoIncrement: true },
        { name: 'team', type: 'String', required: true },
        { name: 'region', type: 'String', defaultValue: 'EU' },
        { name: 'deployments', type: 'Nat', defaultValue: '0' }
      ],
      seedRows: [
        { id: 1, team: 'Core Verification', region: 'EU', deployments: 42 },
        { id: 2, team: 'Cloud Sync', region: 'US', deployments: 31 },
        { id: 3, team: 'Studio UX', region: 'APAC', deployments: 28 }
      ],
      x: 40,
      y: 235
    },
    {
      id: 'st_draft_ticket',
      category: 'viewmodel',
      kind: 'state',
      name: 'draftTitle',
      leanType: 'String',
      initValue: '',
      x: 40,
      y: 420
    },
    {
      id: 'st_ticket_search',
      category: 'viewmodel',
      kind: 'state',
      name: 'ticketQuery',
      leanType: 'String',
      initValue: '',
      x: 40,
      y: 545
    },
    {
      id: 'act_publish',
      category: 'viewmodel',
      kind: 'action',
      name: 'PublishTicket',
      expr: 'liveTickets = push(liveTickets, 99, draftTitle, "High", 1, false); draftTitle = ""',
      x: 40,
      y: 665
    },
    {
      id: 'dq_open',
      category: 'data',
      kind: 'data_query',
      name: 'openTicketsQuery',
      itemName: 'TicketDoc',
      whereExpr: '!resolved',
      searchField: 'title',
      joinType: 'none',
      sortBy: 'votes',
      sortDir: 'desc',
      limit: 25,
      aggregateField: 'votes',
      x: 330,
      y: 55
    },
    {
      id: 'cmp_votes',
      category: 'viewmodel',
      kind: 'computed',
      name: 'totalVotes',
      leanType: 'Nat',
      expr: 'liveTickets.sum(votes)',
      x: 330,
      y: 235
    },
    {
      id: 'cmp_resolved',
      category: 'viewmodel',
      kind: 'computed',
      name: 'resolvedCount',
      leanType: 'Nat',
      expr: 'liveTickets.count(resolved)',
      x: 330,
      y: 375
    },
    {
      id: 'pred_can_post',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'canPublish',
      expr: 'draftTitle.length >= 3',
      x: 330,
      y: 505
    },
    {
      id: 'pred_cannot_post',
      category: 'viewmodel',
      kind: 'predicate',
      name: 'cannotPublish',
      expr: '!(draftTitle.length >= 3)',
      x: 330,
      y: 610
    },
    {
      id: 'inv_resolved_le',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'resolvedLeTotal',
      expr: 'resolvedCount <= liveTickets.length',
      x: 330,
      y: 705
    },
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'FirebaseAppRoot',
      tag: 'main',
      layout: 'col',
      styleVariant: 'card',
      x: 640,
      y: 220
    },
    {
      id: 'vw_title',
      category: 'view',
      kind: 'text',
      name: 'BoardHeading',
      tag: 'h2',
      staticText: 'Firebase Live Sync & Local CSV Workspace',
      prefixText: '',
      suffixText: '',
      x: 930,
      y: 45
    },
    {
      id: 'vw_kpis',
      category: 'view',
      kind: 'container',
      name: 'SyncKpiRow',
      tag: 'section',
      layout: 'row',
      styleVariant: 'plain',
      x: 640,
      y: 55
    },
    {
      id: 'vw_votes_stat',
      category: 'view',
      kind: 'stat',
      name: 'VotesStat',
      label: 'Total Upvotes',
      unit: '',
      trend: 'up',
      staticValue: '0',
      x: 930,
      y: 160
    },
    {
      id: 'vw_res_stat',
      category: 'view',
      kind: 'stat',
      name: 'ResolvedStat',
      label: 'Resolved Docs',
      unit: '',
      trend: 'up',
      staticValue: '0',
      x: 930,
      y: 270
    },
    {
      id: 'vw_draft_in',
      category: 'view',
      kind: 'input',
      name: 'NewTicketInput',
      inputType: 'text',
      label: 'New Firestore Ticket',
      placeholder: 'Describe issue (min 3 chars)...',
      x: 930,
      y: 380
    },
    {
      id: 'vw_post_btn',
      category: 'view',
      kind: 'button',
      name: 'PublishBtn',
      label: '+ Publish to Firestore',
      variant: 'primary',
      x: 640,
      y: 400
    },
    {
      id: 'vw_search_in',
      category: 'view',
      kind: 'input',
      name: 'SearchTicketsInput',
      inputType: 'text',
      label: 'Filter Open Tickets',
      placeholder: 'Filter by title...',
      x: 640,
      y: 530
    },
    {
      id: 'vw_open_tbl',
      category: 'view',
      kind: 'table',
      name: 'OpenTicketsTable',
      columns: [
        { key: 'id', header: 'Doc ID', align: 'right' },
        { key: 'title', header: 'Open Ticket (Realtime)', align: 'left' },
        { key: 'priority', header: 'Priority', align: 'center' },
        { key: 'votes', header: 'Votes', align: 'right' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'No open tickets found.',
      showRemoveButton: false,
      x: 930,
      y: 510
    },
    {
      id: 'vw_csv_tbl',
      category: 'view',
      kind: 'table',
      name: 'LocalCsvTable',
      columns: [
        { key: 'id', header: 'ID', align: 'right' },
        { key: 'team', header: 'Team (Local CSV)', align: 'left' },
        { key: 'region', header: 'Region', align: 'center' },
        { key: 'deployments', header: 'Deploys', align: 'right' }
      ],
      striped: true,
      sortable: true,
      emptyText: 'Import a local CSV/JSON file above.',
      showRemoveButton: true,
      x: 930,
      y: 650
    }
  ],
  edges: [
    { id: 'e1', fromNode: 'ds_tickets', fromPort: 'rows', toNode: 'dq_open', toPort: 'source' },
    { id: 'e2', fromNode: 'st_ticket_search', fromPort: 'val', toNode: 'dq_open', toPort: 'filter' },
    { id: 'e3', fromNode: 'ds_tickets', fromPort: 'rows', toNode: 'cmp_votes', toPort: 'in' },
    { id: 'e4', fromNode: 'ds_tickets', fromPort: 'rows', toNode: 'cmp_resolved', toPort: 'in' },
    { id: 'e5', fromNode: 'st_draft_ticket', fromPort: 'val', toNode: 'pred_can_post', toPort: 'in' },
    { id: 'e6', fromNode: 'st_draft_ticket', fromPort: 'val', toNode: 'pred_cannot_post', toPort: 'in' },
    { id: 'e7', fromNode: 'pred_can_post', fromPort: 'out', toNode: 'act_publish', toPort: 'guard' },
    { id: 'e8', fromNode: 'act_publish', fromPort: 'effect', toNode: 'ds_tickets', toPort: 'mutate' },
    { id: 'e9', fromNode: 'cmp_resolved', fromPort: 'out', toNode: 'inv_resolved_le', toPort: 'check' },
    { id: 'e10', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'e11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_kpis', toPort: 'parent' },
    { id: 'e12', fromNode: 'vw_kpis', fromPort: 'children', toNode: 'vw_votes_stat', toPort: 'parent' },
    { id: 'e13', fromNode: 'vw_kpis', fromPort: 'children', toNode: 'vw_res_stat', toPort: 'parent' },
    { id: 'e14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_draft_in', toPort: 'parent' },
    { id: 'e15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_post_btn', toPort: 'parent' },
    { id: 'e16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_search_in', toPort: 'parent' },
    { id: 'e17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_open_tbl', toPort: 'parent' },
    { id: 'e18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_csv_tbl', toPort: 'parent' },
    { id: 'e19', fromNode: 'cmp_votes', fromPort: 'out', toNode: 'vw_votes_stat', toPort: 'value' },
    { id: 'e20', fromNode: 'cmp_resolved', fromPort: 'out', toNode: 'vw_res_stat', toPort: 'value' },
    { id: 'e21', fromNode: 'st_draft_ticket', fromPort: 'val', toNode: 'vw_draft_in', toPort: 'value' },
    { id: 'e22', fromNode: 'st_ticket_search', fromPort: 'val', toNode: 'vw_search_in', toPort: 'value' },
    { id: 'e23', fromNode: 'pred_cannot_post', fromPort: 'out', toNode: 'vw_post_btn', toPort: 'disabled' },
    { id: 'e24', fromNode: 'vw_post_btn', fromPort: 'onClick', toNode: 'act_publish', toPort: 'trigger' },
    { id: 'e25', fromNode: 'dq_open', fromPort: 'rows', toNode: 'vw_open_tbl', toPort: 'rows' },
    { id: 'e26', fromNode: 'ds_local_csv', fromPort: 'rows', toNode: 'vw_csv_tbl', toPort: 'rows' }
  ]
};
