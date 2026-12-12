import type { PresetDefinition } from '../types.js';

/**
 * 5 Flagship Automated Testing, Universal E2E (Appium / Selenium / All Browsers)
 * & Lean 4 Formal Proof Verification Sample Projects.
 */

export const E2E_ECOMMERCE_CHECKOUT_TESTING_PRESET: PresetDefinition = {
  key: 'e2e_ecommerce_checkout_testing',
  label: 'E2E E-Commerce Checkout Testing',
  title: 'EcommerceCheckoutTesting',
  nodes: [
    { id: 'st_items', category: 'viewmodel', kind: 'state', name: 'itemCount', leanType: 'Nat', initValue: '1', x: 40, y: 40 },
    { id: 'st_stock', category: 'viewmodel', kind: 'state', name: 'stockRemaining', leanType: 'Nat', initValue: '9', x: 40, y: 170 },
    { id: 'st_price', category: 'viewmodel', kind: 'state', name: 'unitPrice', leanType: 'Nat', initValue: '25', x: 40, y: 300 },
    { id: 'st_wallet', category: 'viewmodel', kind: 'state', name: 'walletBalance', leanType: 'Nat', initValue: '250', x: 40, y: 430 },
    { id: 'st_confirmed', category: 'viewmodel', kind: 'state', name: 'orderConfirmed', leanType: 'Bool', initValue: 'false', x: 40, y: 560 },

    { id: 'cmp_total', category: 'viewmodel', kind: 'computed', name: 'totalCost', leanType: 'Nat', expr: 'itemCount * unitPrice', x: 330, y: 80 },
    { id: 'cmp_can_buy', category: 'viewmodel', kind: 'computed', name: 'canCheckout', leanType: 'Bool', expr: 'itemCount > 0 && itemCount * unitPrice <= walletBalance', x: 330, y: 210 },

    {
      id: 'act_add',
      category: 'viewmodel',
      kind: 'action',
      name: 'AddItem',
      expr: 'itemCount = stockRemaining > 0 && itemCount < 10 ? itemCount + 1 : itemCount; stockRemaining = stockRemaining > 0 && itemCount < 10 ? stockRemaining - 1 : stockRemaining; orderConfirmed = false',
      x: 330,
      y: 350
    },
    {
      id: 'act_remove',
      category: 'viewmodel',
      kind: 'action',
      name: 'RemoveItem',
      expr: 'itemCount = itemCount > 0 ? itemCount - 1 : 0; stockRemaining = itemCount > 0 ? stockRemaining + 1 : stockRemaining; orderConfirmed = false',
      x: 330,
      y: 485
    },
    {
      id: 'act_checkout',
      category: 'viewmodel',
      kind: 'action',
      name: 'ConfirmCheckout',
      expr: 'walletBalance = itemCount > 0 && itemCount * unitPrice <= walletBalance ? walletBalance - itemCount * unitPrice : walletBalance; orderConfirmed = itemCount > 0 && itemCount * unitPrice <= walletBalance ? true : orderConfirmed; itemCount = itemCount > 0 && itemCount * unitPrice <= walletBalance ? 0 : itemCount',
      x: 330,
      y: 620
    },
    {
      id: 'act_reset',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetCart',
      expr: 'itemCount = 1; stockRemaining = 9; walletBalance = 250; orderConfirmed = false',
      x: 330,
      y: 755
    },

    { id: 'inv_cap', category: 'viewmodel', kind: 'invariant', name: 'cartWithinCap', expr: 'itemCount <= 10', x: 640, y: 60 },
    { id: 'inv_stock', category: 'viewmodel', kind: 'invariant', name: 'stockConservation', expr: 'itemCount + stockRemaining <= 10', x: 640, y: 185 },
    { id: 'inv_wallet', category: 'viewmodel', kind: 'invariant', name: 'walletBounded', expr: 'walletBalance <= 250', x: 640, y: 310 },

    {
      id: 'tst_suite',
      category: 'viewmodel',
      kind: 'test_suite',
      name: 'CheckoutTestSuite',
      title: 'E-Commerce Checkout Universal E2E & Proof Suite',
      description: 'Validates cart bounds, stock conservation, wallet deduction, and cross-browser E2E checkout.',
      targetModuleIds: ['EcommerceCheckoutTesting'],
      preferredFrameworks: { web: { unit: 'vitest', e2e: 'playwright' }, selenium: { e2e: 'selenium' } },
      minCoveragePct: 90,
      enableJUnitXml: true,
      enableSarif: true,
      enableHtmlReport: true,
      x: 640,
      y: 445
    },
    {
      id: 'tst_scen_e2e',
      category: 'viewmodel',
      kind: 'test_scenario',
      name: 'CheckoutHappyPathE2E',
      title: 'Add Item & Complete Verified Checkout',
      mode: 'e2e',
      tags: ['e2e', 'selenium', 'playwright', 'cypress', 'checkout'],
      priority: 'critical',
      viewportPreset: 'desktop',
      steps: [
        { id: 's1', kind: 'assert', label: 'Initial invariants hold', assertOp: 'invariantHolds' },
        { id: 's2', kind: 'action', label: 'Click Add Item', actionOp: 'click', selector: 'AddItemBtn', actionName: 'AddItem' },
        { id: 's3', kind: 'assert', label: 'Item count becomes 2', assertOp: 'exprHolds', expr: 'itemCount == 2' },
        { id: 's4', kind: 'action', label: 'Confirm Checkout', actionOp: 'click', selector: 'CheckoutBtn', actionName: 'ConfirmCheckout' },
        { id: 's5', kind: 'assert', label: 'Order confirmed & invariants preserved', assertOp: 'invariantHolds' },
        { id: 's6', kind: 'snapshot', label: 'Visual + UI/Logic Tree Baseline', snapshotKind: 'visual_raster', baselineKey: 'checkout_confirmed', maxPixelDiffPct: 0.5 }
      ],
      x: 640,
      y: 590
    },
    {
      id: 'tst_e2e_flow',
      category: 'viewmodel',
      kind: 'test_e2e_flow',
      name: 'CheckoutCrossBrowserFlow',
      title: 'Selenium / Playwright / Cypress Checkout Flow',
      screenTransitions: [
        { fromModule: 'Catalog', action: 'AddItem', toModule: 'Cart', assertText: 'Items' },
        { fromModule: 'Cart', action: 'ConfirmCheckout', toModule: 'Receipt', assertText: 'Wallet' }
      ],
      viewportMatrix: ['desktop', 'tablet', 'mobile'],
      captureVideoTrace: true,
      x: 640,
      y: 735
    },
    {
      id: 'tst_fuzz',
      category: 'viewmodel',
      kind: 'test_fuzz_explorer',
      name: 'CheckoutInvariantFuzzer',
      title: '120-Run Cart & Wallet Invariant Fuzzer',
      iterations: 120,
      maxStepsPerRun: 12,
      seed: 202601,
      shrinkCounterexample: true,
      checkInvariantsEveryStep: true,
      x: 640,
      y: 880
    },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'CheckoutShell', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 240 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'CheckoutTitle', tag: 'h2', staticText: 'E-Commerce Checkout E2E Sandbox', prefixText: '', suffixText: '', x: 1240, y: 40 },
    { id: 'vw_items', category: 'view', kind: 'text', name: 'ItemsBadge', tag: 'badge', staticText: '1', prefixText: 'Cart Items: ', suffixText: '', x: 1240, y: 155 },
    { id: 'vw_total', category: 'view', kind: 'text', name: 'TotalBadge', tag: 'p', staticText: '25', prefixText: 'Total: $', suffixText: '', x: 1240, y: 270 },
    { id: 'vw_wallet', category: 'view', kind: 'text', name: 'WalletBadge', tag: 'p', staticText: '250', prefixText: 'Wallet: $', suffixText: '', x: 1240, y: 385 },
    { id: 'vw_btn_add', category: 'view', kind: 'button', name: 'AddItemBtn', label: '+ Add Item ($25)', variant: 'primary', x: 1240, y: 500 },
    { id: 'vw_btn_rem', category: 'view', kind: 'button', name: 'RemoveItemBtn', label: '- Remove Item', variant: 'secondary', x: 1240, y: 615 },
    { id: 'vw_btn_buy', category: 'view', kind: 'button', name: 'CheckoutBtn', label: 'Confirm Checkout', variant: 'primary', x: 1240, y: 730 },
    { id: 'vw_btn_rst', category: 'view', kind: 'button', name: 'ResetCartBtn', label: 'Reset Cart', variant: 'secondary', x: 1240, y: 845 },
    {
      id: 'vw_test_wb',
      category: 'view',
      kind: 'test_workbench_view',
      name: 'CheckoutTestWorkbench',
      title: 'Live Checkout Test & Visual Diff Workbench',
      widthPx: 680,
      heightPx: 260,
      showVisualDiff: true,
      showTreeDiff: true,
      showCoverage: true,
      x: 1240,
      y: 960
    }
  ],
  edges: [
    { id: 'ec1', fromNode: 'st_items', fromPort: 'val', toNode: 'cmp_total', toPort: 'in' },
    { id: 'ec2', fromNode: 'st_price', fromPort: 'val', toNode: 'cmp_total', toPort: 'in' },
    { id: 'ec3', fromNode: 'st_items', fromPort: 'val', toNode: 'cmp_can_buy', toPort: 'in' },
    { id: 'ec4', fromNode: 'st_wallet', fromPort: 'val', toNode: 'cmp_can_buy', toPort: 'in' },
    { id: 'ec5', fromNode: 'st_items', fromPort: 'val', toNode: 'inv_cap', toPort: 'check' },
    { id: 'ec6', fromNode: 'st_items', fromPort: 'val', toNode: 'inv_stock', toPort: 'check' },
    { id: 'ec7', fromNode: 'st_stock', fromPort: 'val', toNode: 'inv_stock', toPort: 'check' },
    { id: 'ec8', fromNode: 'st_wallet', fromPort: 'val', toNode: 'inv_wallet', toPort: 'check' },
    { id: 'ec9', fromNode: 'act_add', fromPort: 'effect', toNode: 'st_items', toPort: 'mutate' },
    { id: 'ec10', fromNode: 'act_remove', fromPort: 'effect', toNode: 'st_items', toPort: 'mutate' },
    { id: 'ec11', fromNode: 'act_checkout', fromPort: 'effect', toNode: 'st_wallet', toPort: 'mutate' },
    { id: 'ec12', fromNode: 'act_reset', fromPort: 'effect', toNode: 'st_items', toPort: 'mutate' },
    { id: 'ec13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'ec14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_items', toPort: 'parent' },
    { id: 'ec15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_total', toPort: 'parent' },
    { id: 'ec16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_wallet', toPort: 'parent' },
    { id: 'ec17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_add', toPort: 'parent' },
    { id: 'ec18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rem', toPort: 'parent' },
    { id: 'ec19', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_buy', toPort: 'parent' },
    { id: 'ec20', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rst', toPort: 'parent' },
    { id: 'ec21', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_test_wb', toPort: 'parent' },
    { id: 'ec22', fromNode: 'st_items', fromPort: 'val', toNode: 'vw_items', toPort: 'text' },
    { id: 'ec23', fromNode: 'cmp_total', fromPort: 'out', toNode: 'vw_total', toPort: 'text' },
    { id: 'ec24', fromNode: 'st_wallet', fromPort: 'val', toNode: 'vw_wallet', toPort: 'text' },
    { id: 'ec25', fromNode: 'vw_btn_add', fromPort: 'onClick', toNode: 'act_add', toPort: 'trigger' },
    { id: 'ec26', fromNode: 'vw_btn_rem', fromPort: 'onClick', toNode: 'act_remove', toPort: 'trigger' },
    { id: 'ec27', fromNode: 'vw_btn_buy', fromPort: 'onClick', toNode: 'act_checkout', toPort: 'trigger' },
    { id: 'ec28', fromNode: 'vw_btn_rst', fromPort: 'onClick', toNode: 'act_reset', toPort: 'trigger' }
  ]
};

export const E2E_AUTH_RBAC_SECURITY_TESTING_PRESET: PresetDefinition = {
  key: 'e2e_auth_rbac_security_testing',
  label: 'E2E Auth, MFA & RBAC Security Testing',
  title: 'AuthRbacSecurityTesting',
  nodes: [
    { id: 'st_fail', category: 'viewmodel', kind: 'state', name: 'failedAttempts', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
    { id: 'st_max', category: 'viewmodel', kind: 'state', name: 'maxAttempts', leanType: 'Nat', initValue: '3', x: 40, y: 170 },
    { id: 'st_locked', category: 'viewmodel', kind: 'state', name: 'isLocked', leanType: 'Bool', initValue: 'false', x: 40, y: 300 },
    { id: 'st_auth', category: 'viewmodel', kind: 'state', name: 'isAuthenticated', leanType: 'Bool', initValue: 'false', x: 40, y: 430 },
    { id: 'st_mfa', category: 'viewmodel', kind: 'state', name: 'mfaVerified', leanType: 'Bool', initValue: 'false', x: 40, y: 560 },
    { id: 'st_role', category: 'viewmodel', kind: 'state', name: 'roleLevel', leanType: 'Nat', initValue: '0', x: 40, y: 690 },

    { id: 'cmp_admin', category: 'viewmodel', kind: 'computed', name: 'hasAdminAccess', leanType: 'Bool', expr: 'isAuthenticated && mfaVerified && roleLevel >= 2', x: 330, y: 90 },

    {
      id: 'act_fail',
      category: 'viewmodel',
      kind: 'action',
      name: 'RecordFailedLogin',
      expr: 'failedAttempts = failedAttempts < maxAttempts ? failedAttempts + 1 : maxAttempts; isLocked = failedAttempts + 1 >= maxAttempts ? true : isLocked; isAuthenticated = false; mfaVerified = false; roleLevel = 0',
      x: 330,
      y: 230
    },
    {
      id: 'act_login',
      category: 'viewmodel',
      kind: 'action',
      name: 'VerifyPasswordAndMfa',
      expr: 'isAuthenticated = !isLocked ? true : false; mfaVerified = !isLocked ? true : false; failedAttempts = !isLocked ? 0 : failedAttempts; roleLevel = !isLocked ? 1 : 0',
      x: 330,
      y: 375
    },
    {
      id: 'act_elevate',
      category: 'viewmodel',
      kind: 'action',
      name: 'ElevateToAdmin',
      expr: 'roleLevel = isAuthenticated && mfaVerified && !isLocked ? 2 : roleLevel',
      x: 330,
      y: 520
    },
    {
      id: 'act_logout',
      category: 'viewmodel',
      kind: 'action',
      name: 'LogoutAndUnlock',
      expr: 'failedAttempts = 0; isLocked = false; isAuthenticated = false; mfaVerified = false; roleLevel = 0',
      x: 330,
      y: 665
    },

    { id: 'inv_attempts', category: 'viewmodel', kind: 'invariant', name: 'attemptsWithinLimit', expr: 'failedAttempts <= maxAttempts', x: 640, y: 60 },
    { id: 'inv_lockout', category: 'viewmodel', kind: 'invariant', name: 'lockedCannotAuth', expr: '!isLocked || !isAuthenticated', x: 640, y: 190 },
    { id: 'inv_rbac', category: 'viewmodel', kind: 'invariant', name: 'adminRequiresMfa', expr: 'roleLevel < 2 || (isAuthenticated && mfaVerified)', x: 640, y: 320 },

    {
      id: 'tst_loc_login',
      category: 'viewmodel',
      kind: 'test_locator_atom',
      name: 'VerifyMfaLocator',
      strategy: 'testId',
      selector: 'VerifyMfaBtn',
      role: 'button',
      x: 640,
      y: 450
    },
    {
      id: 'tst_assert_lock',
      category: 'viewmodel',
      kind: 'test_assert_atom',
      name: 'AssertSecurityInvariants',
      assertOp: 'invariantHolds',
      message: 'Lockout & RBAC MFA invariants must hold after every step',
      x: 640,
      y: 580
    },
    {
      id: 'tst_scen_sec',
      category: 'viewmodel',
      kind: 'test_scenario',
      name: 'LockoutAndMfaSecurityE2E',
      title: 'Brute-Force Lockout + MFA Admin Elevation E2E',
      mode: 'e2e',
      tags: ['security', 'auth', 'rbac', 'selenium', 'playwright'],
      priority: 'critical',
      viewportPreset: 'desktop',
      steps: [
        { id: 'a1', kind: 'action', label: 'Attempt 1 fails', actionOp: 'click', selector: 'FailLoginBtn', actionName: 'RecordFailedLogin' },
        { id: 'a2', kind: 'action', label: 'Attempt 2 fails', actionOp: 'click', selector: 'FailLoginBtn', actionName: 'RecordFailedLogin' },
        { id: 'a3', kind: 'action', label: 'Attempt 3 locks account', actionOp: 'click', selector: 'FailLoginBtn', actionName: 'RecordFailedLogin' },
        { id: 'a4', kind: 'assert', label: 'Locked account cannot authenticate', assertOp: 'invariantHolds' },
        { id: 'a5', kind: 'action', label: 'Reset & unlock', actionOp: 'click', selector: 'LogoutBtn', actionName: 'LogoutAndUnlock' },
        { id: 'a6', kind: 'action', label: 'Verify Password + MFA', actionOp: 'click', selector: 'VerifyMfaBtn', actionName: 'VerifyPasswordAndMfa' },
        { id: 'a7', kind: 'action', label: 'Elevate to Admin', actionOp: 'click', selector: 'ElevateBtn', actionName: 'ElevateToAdmin' },
        { id: 'a8', kind: 'assert', label: 'Admin RBAC invariant proved', assertOp: 'invariantHolds' }
      ],
      x: 640,
      y: 710
    },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'AuthSecurityCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 240 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'AuthTitle', tag: 'h2', staticText: 'Auth, MFA & RBAC Security Gate', prefixText: '', suffixText: '', x: 1240, y: 40 },
    { id: 'vw_fail_txt', category: 'view', kind: 'text', name: 'FailedAttemptsText', tag: 'badge', staticText: '0', prefixText: 'Failed Attempts: ', suffixText: ' / 3', x: 1240, y: 155 },
    { id: 'vw_role_txt', category: 'view', kind: 'text', name: 'RoleLevelText', tag: 'p', staticText: '0', prefixText: 'RBAC Role Level: ', suffixText: '', x: 1240, y: 270 },
    { id: 'vw_btn_fail', category: 'view', kind: 'button', name: 'FailLoginBtn', label: 'Simulate Failed Login', variant: 'danger', x: 1240, y: 385 },
    { id: 'vw_btn_login', category: 'view', kind: 'button', name: 'VerifyMfaBtn', label: 'Verify Password + MFA', variant: 'primary', x: 1240, y: 500 },
    { id: 'vw_btn_elev', category: 'view', kind: 'button', name: 'ElevateBtn', label: 'Elevate to Admin', variant: 'secondary', x: 1240, y: 615 },
    { id: 'vw_btn_out', category: 'view', kind: 'button', name: 'LogoutBtn', label: 'Logout & Unlock', variant: 'secondary', x: 1240, y: 730 }
  ],
  edges: [
    { id: 'ea1', fromNode: 'st_auth', fromPort: 'val', toNode: 'cmp_admin', toPort: 'in' },
    { id: 'ea2', fromNode: 'st_mfa', fromPort: 'val', toNode: 'cmp_admin', toPort: 'in' },
    { id: 'ea3', fromNode: 'st_role', fromPort: 'val', toNode: 'cmp_admin', toPort: 'in' },
    { id: 'ea4', fromNode: 'st_fail', fromPort: 'val', toNode: 'inv_attempts', toPort: 'check' },
    { id: 'ea5', fromNode: 'st_max', fromPort: 'val', toNode: 'inv_attempts', toPort: 'check' },
    { id: 'ea6', fromNode: 'st_locked', fromPort: 'val', toNode: 'inv_lockout', toPort: 'check' },
    { id: 'ea7', fromNode: 'st_auth', fromPort: 'val', toNode: 'inv_lockout', toPort: 'check' },
    { id: 'ea8', fromNode: 'st_role', fromPort: 'val', toNode: 'inv_rbac', toPort: 'check' },
    { id: 'ea9', fromNode: 'act_fail', fromPort: 'effect', toNode: 'st_fail', toPort: 'mutate' },
    { id: 'ea10', fromNode: 'act_login', fromPort: 'effect', toNode: 'st_auth', toPort: 'mutate' },
    { id: 'ea11', fromNode: 'act_elevate', fromPort: 'effect', toNode: 'st_role', toPort: 'mutate' },
    { id: 'ea12', fromNode: 'act_logout', fromPort: 'effect', toNode: 'st_fail', toPort: 'mutate' },
    { id: 'ea13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'ea14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_fail_txt', toPort: 'parent' },
    { id: 'ea15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_role_txt', toPort: 'parent' },
    { id: 'ea16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_fail', toPort: 'parent' },
    { id: 'ea17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_login', toPort: 'parent' },
    { id: 'ea18', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_elev', toPort: 'parent' },
    { id: 'ea19', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_out', toPort: 'parent' },
    { id: 'ea20', fromNode: 'st_fail', fromPort: 'val', toNode: 'vw_fail_txt', toPort: 'text' },
    { id: 'ea21', fromNode: 'st_role', fromPort: 'val', toNode: 'vw_role_txt', toPort: 'text' },
    { id: 'ea22', fromNode: 'vw_btn_fail', fromPort: 'onClick', toNode: 'act_fail', toPort: 'trigger' },
    { id: 'ea23', fromNode: 'vw_btn_login', fromPort: 'onClick', toNode: 'act_login', toPort: 'trigger' },
    { id: 'ea24', fromNode: 'vw_btn_elev', fromPort: 'onClick', toNode: 'act_elevate', toPort: 'trigger' },
    { id: 'ea25', fromNode: 'vw_btn_out', fromPort: 'onClick', toNode: 'act_logout', toPort: 'trigger' }
  ]
};

export const APPIUM_MOBILE_BANKING_TESTING_PRESET: PresetDefinition = {
  key: 'appium_mobile_banking_testing',
  label: 'Appium 2 Mobile Banking E2E Testing',
  title: 'MobileBankingAppiumTesting',
  nodes: [
    { id: 'st_chk', category: 'viewmodel', kind: 'state', name: 'checkingBalance', leanType: 'Nat', initValue: '1000', x: 40, y: 40 },
    { id: 'st_sav', category: 'viewmodel', kind: 'state', name: 'savingsBalance', leanType: 'Nat', initValue: '500', x: 40, y: 170 },
    { id: 'st_tot', category: 'viewmodel', kind: 'state', name: 'totalReserve', leanType: 'Nat', initValue: '1500', x: 40, y: 300 },
    { id: 'st_amt', category: 'viewmodel', kind: 'state', name: 'transferAmount', leanType: 'Nat', initValue: '100', x: 40, y: 430 },
    { id: 'st_used', category: 'viewmodel', kind: 'state', name: 'dailyUsed', leanType: 'Nat', initValue: '0', x: 40, y: 560 },
    { id: 'st_lim', category: 'viewmodel', kind: 'state', name: 'dailyLimit', leanType: 'Nat', initValue: '600', x: 40, y: 690 },
    { id: 'st_bio', category: 'viewmodel', kind: 'state', name: 'biometricOk', leanType: 'Bool', initValue: 'true', x: 40, y: 820 },

    { id: 'cmp_sum', category: 'viewmodel', kind: 'computed', name: 'combinedBalance', leanType: 'Nat', expr: 'checkingBalance + savingsBalance', x: 330, y: 80 },

    {
      id: 'act_to_sav',
      category: 'viewmodel',
      kind: 'action',
      name: 'TransferToSavings',
      expr: 'checkingBalance = biometricOk && checkingBalance >= transferAmount && dailyUsed + transferAmount <= dailyLimit ? checkingBalance - transferAmount : checkingBalance; savingsBalance = biometricOk && checkingBalance >= transferAmount && dailyUsed + transferAmount <= dailyLimit ? savingsBalance + transferAmount : savingsBalance; dailyUsed = biometricOk && checkingBalance >= transferAmount && dailyUsed + transferAmount <= dailyLimit ? dailyUsed + transferAmount : dailyUsed',
      x: 330,
      y: 225
    },
    {
      id: 'act_to_chk',
      category: 'viewmodel',
      kind: 'action',
      name: 'TransferToChecking',
      expr: 'savingsBalance = biometricOk && savingsBalance >= transferAmount ? savingsBalance - transferAmount : savingsBalance; checkingBalance = biometricOk && savingsBalance >= transferAmount ? checkingBalance + transferAmount : checkingBalance',
      x: 330,
      y: 375
    },
    {
      id: 'act_reset_bank',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetLedger',
      expr: 'checkingBalance = 1000; savingsBalance = 500; totalReserve = 1500; dailyUsed = 0; biometricOk = true',
      x: 330,
      y: 525
    },

    { id: 'inv_conserve', category: 'viewmodel', kind: 'invariant', name: 'conservationOfFunds', expr: 'checkingBalance + savingsBalance == totalReserve', x: 640, y: 60 },
    { id: 'inv_daily', category: 'viewmodel', kind: 'invariant', name: 'dailyTransferWithinLimit', expr: 'dailyUsed <= dailyLimit', x: 640, y: 190 },

    {
      id: 'tst_drv_appium',
      category: 'viewmodel',
      kind: 'test_driver_atom',
      name: 'Appium2MobileDriver',
      mode: 'e2e',
      timeoutMs: 45000,
      retries: 1,
      captureTrace: true,
      captureVisualFrames: true,
      targetFrameworkHint: 'appium (XCUITest iOS + UiAutomator2 Android)',
      x: 640,
      y: 325
    },
    {
      id: 'tst_scen_mob',
      category: 'viewmodel',
      kind: 'test_scenario',
      name: 'MobileTransferAppiumE2E',
      title: 'Appium 2 iOS/Android Transfer & Conservation Proof',
      mode: 'e2e',
      tags: ['appium', 'ios', 'android', 'mobile', 'conservation'],
      priority: 'critical',
      viewportPreset: 'mobile',
      steps: [
        { id: 'm1', kind: 'assert', label: 'Reserve equals $1500 initially', assertOp: 'invariantHolds' },
        { id: 'm2', kind: 'action', label: 'Tap Transfer $100 -> Savings', actionOp: 'click', selector: 'TransferToSavingsBtn', actionName: 'TransferToSavings' },
        { id: 'm3', kind: 'assert', label: 'Conservation of funds proved', assertOp: 'invariantHolds' },
        { id: 'm4', kind: 'action', label: 'Tap Transfer $100 -> Checking', actionOp: 'click', selector: 'TransferToCheckingBtn', actionName: 'TransferToChecking' },
        { id: 'm5', kind: 'snapshot', label: 'Mobile Visual + Accessibility Tree Baseline', snapshotKind: 'visual_raster', baselineKey: 'mobile_banking_ledger', maxPixelDiffPct: 0.4 }
      ],
      x: 640,
      y: 470
    },
    {
      id: 'tst_oracle_mob',
      category: 'viewmodel',
      kind: 'test_visual_oracle',
      name: 'MobileBankingVisualOracle',
      title: 'iOS / Android Accessibility & Visual Diff Oracle',
      baselineKey: 'mobile_banking_ledger',
      compareVisualRaster: true,
      compareUiTree: true,
      compareLogicTree: true,
      compareTuiGrid: false,
      maxPixelDiffPct: 0.4,
      strictLayoutBounds: true,
      x: 640,
      y: 620
    },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'MobileBankShell', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 240 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'BankTitle', tag: 'h2', staticText: 'Mobile Banking Transfer (Appium 2)', prefixText: '', suffixText: '', x: 1240, y: 40 },
    { id: 'vw_chk', category: 'view', kind: 'text', name: 'CheckingText', tag: 'badge', staticText: '1000', prefixText: 'Checking: $', suffixText: '', x: 1240, y: 155 },
    { id: 'vw_sav', category: 'view', kind: 'text', name: 'SavingsText', tag: 'badge', staticText: '500', prefixText: 'Savings: $', suffixText: '', x: 1240, y: 270 },
    { id: 'vw_sum', category: 'view', kind: 'text', name: 'CombinedText', tag: 'p', staticText: '1500', prefixText: 'Total Reserve: $', suffixText: '', x: 1240, y: 385 },
    { id: 'vw_btn_sav', category: 'view', kind: 'button', name: 'TransferToSavingsBtn', label: 'Transfer $100 -> Savings', variant: 'primary', x: 1240, y: 500 },
    { id: 'vw_btn_chk', category: 'view', kind: 'button', name: 'TransferToCheckingBtn', label: 'Transfer $100 -> Checking', variant: 'secondary', x: 1240, y: 615 },
    { id: 'vw_btn_rst', category: 'view', kind: 'button', name: 'ResetLedgerBtn', label: 'Reset Demo Ledger', variant: 'secondary', x: 1240, y: 730 }
  ],
  edges: [
    { id: 'mb1', fromNode: 'st_chk', fromPort: 'val', toNode: 'cmp_sum', toPort: 'in' },
    { id: 'mb2', fromNode: 'st_sav', fromPort: 'val', toNode: 'cmp_sum', toPort: 'in' },
    { id: 'mb3', fromNode: 'st_chk', fromPort: 'val', toNode: 'inv_conserve', toPort: 'check' },
    { id: 'mb4', fromNode: 'st_sav', fromPort: 'val', toNode: 'inv_conserve', toPort: 'check' },
    { id: 'mb5', fromNode: 'st_tot', fromPort: 'val', toNode: 'inv_conserve', toPort: 'check' },
    { id: 'mb6', fromNode: 'st_used', fromPort: 'val', toNode: 'inv_daily', toPort: 'check' },
    { id: 'mb7', fromNode: 'st_lim', fromPort: 'val', toNode: 'inv_daily', toPort: 'check' },
    { id: 'mb8', fromNode: 'act_to_sav', fromPort: 'effect', toNode: 'st_chk', toPort: 'mutate' },
    { id: 'mb9', fromNode: 'act_to_chk', fromPort: 'effect', toNode: 'st_sav', toPort: 'mutate' },
    { id: 'mb10', fromNode: 'act_reset_bank', fromPort: 'effect', toNode: 'st_chk', toPort: 'mutate' },
    { id: 'mb11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'mb12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_chk', toPort: 'parent' },
    { id: 'mb13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_sav', toPort: 'parent' },
    { id: 'mb14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_sum', toPort: 'parent' },
    { id: 'mb15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_sav', toPort: 'parent' },
    { id: 'mb16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_chk', toPort: 'parent' },
    { id: 'mb17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rst', toPort: 'parent' },
    { id: 'mb18', fromNode: 'st_chk', fromPort: 'val', toNode: 'vw_chk', toPort: 'text' },
    { id: 'mb19', fromNode: 'st_sav', fromPort: 'val', toNode: 'vw_sav', toPort: 'text' },
    { id: 'mb20', fromNode: 'cmp_sum', fromPort: 'out', toNode: 'vw_sum', toPort: 'text' },
    { id: 'mb21', fromNode: 'vw_btn_sav', fromPort: 'onClick', toNode: 'act_to_sav', toPort: 'trigger' },
    { id: 'mb22', fromNode: 'vw_btn_chk', fromPort: 'onClick', toNode: 'act_to_chk', toPort: 'trigger' },
    { id: 'mb23', fromNode: 'vw_btn_rst', fromPort: 'onClick', toNode: 'act_reset_bank', toPort: 'trigger' }
  ]
};

export const VISUAL_DIFF_DESIGN_SYSTEM_TESTING_PRESET: PresetDefinition = {
  key: 'visual_diff_design_system_testing',
  label: 'Visual Diff & WCAG Design System Testing',
  title: 'VisualDiffDesignSystemTesting',
  nodes: [
    { id: 'st_theme', category: 'viewmodel', kind: 'state', name: 'themeIndex', leanType: 'Nat', initValue: '0', x: 40, y: 40 },
    { id: 'st_vw', category: 'viewmodel', kind: 'state', name: 'viewportWidth', leanType: 'Nat', initValue: '1440', x: 40, y: 170 },
    { id: 'st_font', category: 'viewmodel', kind: 'state', name: 'fontScalePct', leanType: 'Nat', initValue: '100', x: 40, y: 300 },
    { id: 'st_contrast', category: 'viewmodel', kind: 'state', name: 'contrastRatio', leanType: 'Nat', initValue: '7', x: 40, y: 430 },
    { id: 'st_badges', category: 'viewmodel', kind: 'state', name: 'badgeCount', leanType: 'Nat', initValue: '3', x: 40, y: 560 },

    { id: 'cmp_mobile', category: 'viewmodel', kind: 'computed', name: 'isCompactLayout', leanType: 'Bool', expr: 'viewportWidth < 768', x: 330, y: 80 },

    {
      id: 'act_theme',
      category: 'viewmodel',
      kind: 'action',
      name: 'CycleTheme',
      expr: 'themeIndex = themeIndex >= 2 ? 0 : themeIndex + 1; contrastRatio = themeIndex == 1 ? 12 : 7',
      x: 330,
      y: 220
    },
    {
      id: 'act_mobile',
      category: 'viewmodel',
      kind: 'action',
      name: 'SwitchMobileViewport',
      expr: 'viewportWidth = 390',
      x: 330,
      y: 360
    },
    {
      id: 'act_desktop',
      category: 'viewmodel',
      kind: 'action',
      name: 'SwitchDesktopViewport',
      expr: 'viewportWidth = 1440',
      x: 330,
      y: 500
    },
    {
      id: 'act_font',
      category: 'viewmodel',
      kind: 'action',
      name: 'BumpFontScale',
      expr: 'fontScalePct = fontScalePct <= 175 ? fontScalePct + 25 : 100',
      x: 330,
      y: 640
    },

    { id: 'inv_wcag', category: 'viewmodel', kind: 'invariant', name: 'wcagContrastSafe', expr: 'contrastRatio >= 4', x: 640, y: 60 },
    { id: 'inv_font', category: 'viewmodel', kind: 'invariant', name: 'fontScaleBounded', expr: 'fontScalePct >= 100 && fontScalePct <= 200', x: 640, y: 190 },
    { id: 'inv_vp', category: 'viewmodel', kind: 'invariant', name: 'viewportWithinRange', expr: 'viewportWidth >= 320 && viewportWidth <= 3840', x: 640, y: 320 },

    {
      id: 'tst_snap_atom',
      category: 'viewmodel',
      kind: 'test_snapshot_atom',
      name: 'DesignSystemSnapshot',
      snapshotKind: 'visual_raster',
      baselineKey: 'ds_matrix_baseline',
      maxPixelDiffPct: 0.25,
      viewportWidth: 1440,
      viewportHeight: 900,
      theme: 'dark',
      x: 640,
      y: 455
    },
    {
      id: 'tst_oracle_ds',
      category: 'viewmodel',
      kind: 'test_visual_oracle',
      name: 'DesignSystemVisualOracle',
      title: 'Raster + UI Tree + Logic Tree + TUI Grid Oracle',
      baselineKey: 'ds_matrix_baseline',
      compareVisualRaster: true,
      compareUiTree: true,
      compareLogicTree: true,
      compareTuiGrid: true,
      maxPixelDiffPct: 0.25,
      strictLayoutBounds: true,
      x: 640,
      y: 605
    },
    {
      id: 'tst_scen_vis',
      category: 'viewmodel',
      kind: 'test_scenario',
      name: 'ResponsiveVisualRegression',
      title: 'Desktop + Mobile Visual Diff & WCAG Contrast Proof',
      mode: 'visual_diff',
      tags: ['visual-diff', 'wcag', 'tree-diff', 'responsive'],
      priority: 'high',
      viewportPreset: 'desktop',
      steps: [
        { id: 'v1', kind: 'snapshot', label: 'Capture Desktop Baseline', snapshotKind: 'visual_raster', baselineKey: 'ds_desktop', maxPixelDiffPct: 0.25 },
        { id: 'v2', kind: 'action', label: 'Cycle High-Contrast Theme', actionOp: 'click', selector: 'CycleThemeBtn', actionName: 'CycleTheme' },
        { id: 'v3', kind: 'action', label: 'Switch to Mobile 390px', actionOp: 'click', selector: 'MobileVpBtn', actionName: 'SwitchMobileViewport' },
        { id: 'v4', kind: 'assert', label: 'WCAG & Viewport invariants hold', assertOp: 'invariantHolds' },
        { id: 'v5', kind: 'snapshot', label: 'Capture Mobile Tree & Pixel Diff', snapshotKind: 'ui_tree', baselineKey: 'ds_mobile', maxPixelDiffPct: 0.25 }
      ],
      x: 640,
      y: 760
    },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'DesignSystemStage', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 240 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'DsTitle', tag: 'h2', staticText: 'Visual & Tree Diff Design System Matrix', prefixText: '', suffixText: '', x: 1240, y: 40 },
    { id: 'vw_vp', category: 'view', kind: 'text', name: 'ViewportText', tag: 'badge', staticText: '1440', prefixText: 'Viewport: ', suffixText: 'px', x: 1240, y: 155 },
    { id: 'vw_font', category: 'view', kind: 'text', name: 'FontScaleText', tag: 'badge', staticText: '100', prefixText: 'Font Scale: ', suffixText: '%', x: 1240, y: 270 },
    { id: 'vw_btn_theme', category: 'view', kind: 'button', name: 'CycleThemeBtn', label: 'Cycle Theme / High-Contrast', variant: 'primary', x: 1240, y: 385 },
    { id: 'vw_btn_mob', category: 'view', kind: 'button', name: 'MobileVpBtn', label: 'Mobile 390px', variant: 'secondary', x: 1240, y: 500 },
    { id: 'vw_btn_desk', category: 'view', kind: 'button', name: 'DesktopVpBtn', label: 'Desktop 1440px', variant: 'secondary', x: 1240, y: 615 },
    { id: 'vw_btn_font', category: 'view', kind: 'button', name: 'FontScaleBtn', label: '+25% Font Scale', variant: 'secondary', x: 1240, y: 730 },
    {
      id: 'vw_wb_ds',
      category: 'view',
      kind: 'test_workbench_view',
      name: 'DesignSystemDiffWorkbench',
      title: 'Live Raster & Tree Diff Inspector',
      widthPx: 680,
      heightPx: 240,
      showVisualDiff: true,
      showTreeDiff: true,
      showCoverage: true,
      x: 1240,
      y: 850
    }
  ],
  edges: [
    { id: 'vd1', fromNode: 'st_vw', fromPort: 'val', toNode: 'cmp_mobile', toPort: 'in' },
    { id: 'vd2', fromNode: 'st_contrast', fromPort: 'val', toNode: 'inv_wcag', toPort: 'check' },
    { id: 'vd3', fromNode: 'st_font', fromPort: 'val', toNode: 'inv_font', toPort: 'check' },
    { id: 'vd4', fromNode: 'st_vw', fromPort: 'val', toNode: 'inv_vp', toPort: 'check' },
    { id: 'vd5', fromNode: 'act_theme', fromPort: 'effect', toNode: 'st_theme', toPort: 'mutate' },
    { id: 'vd6', fromNode: 'act_mobile', fromPort: 'effect', toNode: 'st_vw', toPort: 'mutate' },
    { id: 'vd7', fromNode: 'act_desktop', fromPort: 'effect', toNode: 'st_vw', toPort: 'mutate' },
    { id: 'vd8', fromNode: 'act_font', fromPort: 'effect', toNode: 'st_font', toPort: 'mutate' },
    { id: 'vd9', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'vd10', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_vp', toPort: 'parent' },
    { id: 'vd11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_font', toPort: 'parent' },
    { id: 'vd12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_theme', toPort: 'parent' },
    { id: 'vd13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_mob', toPort: 'parent' },
    { id: 'vd14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_desk', toPort: 'parent' },
    { id: 'vd15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_font', toPort: 'parent' },
    { id: 'vd16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_wb_ds', toPort: 'parent' },
    { id: 'vd17', fromNode: 'st_vw', fromPort: 'val', toNode: 'vw_vp', toPort: 'text' },
    { id: 'vd18', fromNode: 'st_font', fromPort: 'val', toNode: 'vw_font', toPort: 'text' },
    { id: 'vd19', fromNode: 'vw_btn_theme', fromPort: 'onClick', toNode: 'act_theme', toPort: 'trigger' },
    { id: 'vd20', fromNode: 'vw_btn_mob', fromPort: 'onClick', toNode: 'act_mobile', toPort: 'trigger' },
    { id: 'vd21', fromNode: 'vw_btn_desk', fromPort: 'onClick', toNode: 'act_desktop', toPort: 'trigger' },
    { id: 'vd22', fromNode: 'vw_btn_font', fromPort: 'onClick', toNode: 'act_font', toPort: 'trigger' }
  ]
};

export const LEAN_PROOF_DRIVEN_TESTING_LAB_PRESET: PresetDefinition = {
  key: 'lean_proof_driven_testing_lab',
  label: 'Lean 4 Proof-Driven Testing & Fuzz Lab',
  title: 'LeanProofDrivenTestingLab',
  nodes: [
    { id: 'st_bar', category: 'viewmodel', kind: 'state', name: 'pressureBar', leanType: 'Nat', initValue: '40', x: 40, y: 40 },
    { id: 'st_max_bar', category: 'viewmodel', kind: 'state', name: 'maxSafeBar', leanType: 'Nat', initValue: '100', x: 40, y: 170 },
    { id: 'st_valve', category: 'viewmodel', kind: 'state', name: 'valveOpen', leanType: 'Bool', initValue: 'false', x: 40, y: 300 },
    { id: 'st_alarm', category: 'viewmodel', kind: 'state', name: 'alarmTripped', leanType: 'Bool', initValue: 'false', x: 40, y: 430 },
    { id: 'st_cycles', category: 'viewmodel', kind: 'state', name: 'cycleCount', leanType: 'Nat', initValue: '0', x: 40, y: 560 },

    { id: 'cmp_headroom', category: 'viewmodel', kind: 'computed', name: 'safetyHeadroom', leanType: 'Nat', expr: 'maxSafeBar - pressureBar', x: 330, y: 80 },

    {
      id: 'act_inject',
      category: 'viewmodel',
      kind: 'action',
      name: 'InjectPressure',
      expr: 'pressureBar = pressureBar + 15 <= maxSafeBar ? pressureBar + 15 : maxSafeBar; valveOpen = pressureBar + 15 >= maxSafeBar ? true : valveOpen; alarmTripped = pressureBar + 15 >= maxSafeBar ? true : alarmTripped; cycleCount = cycleCount + 1',
      x: 330,
      y: 225
    },
    {
      id: 'act_relief',
      category: 'viewmodel',
      kind: 'action',
      name: 'OpenReliefValve',
      expr: 'valveOpen = true; pressureBar = pressureBar >= 20 ? pressureBar - 20 : 0; alarmTripped = false',
      x: 330,
      y: 375
    },
    {
      id: 'act_scram',
      category: 'viewmodel',
      kind: 'action',
      name: 'EmergencyScram',
      expr: 'pressureBar = 0; valveOpen = true; alarmTripped = true',
      x: 330,
      y: 525
    },
    {
      id: 'act_reset_lab',
      category: 'viewmodel',
      kind: 'action',
      name: 'ResetSafetyController',
      expr: 'pressureBar = 40; maxSafeBar = 100; valveOpen = false; alarmTripped = false; cycleCount = 0',
      x: 330,
      y: 675
    },

    { id: 'inv_pressure', category: 'viewmodel', kind: 'invariant', name: 'pressureNeverExceedsSafeMax', expr: 'pressureBar <= maxSafeBar', x: 640, y: 60 },
    { id: 'inv_scram', category: 'viewmodel', kind: 'invariant', name: 'alarmRequiresReliefValve', expr: '!alarmTripped || valveOpen', x: 640, y: 190 },

    {
      id: 'tst_fix_lab',
      category: 'viewmodel',
      kind: 'test_fixture_atom',
      name: 'NominalPressureFixture',
      initialStateJson: '{"pressureBar":40,"maxSafeBar":100,"valveOpen":false,"alarmTripped":false}',
      locale: 'en-US',
      viewportPreset: 'desktop',
      deterministicSeed: 4242,
      x: 640,
      y: 325
    },
    {
      id: 'tst_fuzz_lab',
      category: 'viewmodel',
      kind: 'test_fuzz_explorer',
      name: 'SafetyInterlockFuzzer',
      title: '250-Run Interlock Fuzz + Lean 4 Counterexample Shrinker',
      iterations: 250,
      maxStepsPerRun: 16,
      seed: 4242,
      shrinkCounterexample: true,
      checkInvariantsEveryStep: true,
      x: 640,
      y: 470
    },
    {
      id: 'tst_scen_lab',
      category: 'viewmodel',
      kind: 'test_scenario',
      name: 'SafetyInterlockProofTrace',
      title: 'Inductive Pressure Safety & SCRAM Lean 4 Proof Trace',
      mode: 'e2e',
      tags: ['lean4-proof', 'safety', 'fuzzing', 'playwright', 'selenium', 'appium'],
      priority: 'critical',
      viewportPreset: 'desktop',
      steps: [
        { id: 'p1', kind: 'assert', label: 'Initial state satisfies Lean 4 safety invariants', assertOp: 'invariantHolds' },
        { id: 'p2', kind: 'action', label: 'Inject +15 bar pressure', actionOp: 'click', selector: 'InjectBtn', actionName: 'InjectPressure' },
        { id: 'p3', kind: 'action', label: 'Open Relief Valve', actionOp: 'click', selector: 'ReliefBtn', actionName: 'OpenReliefValve' },
        { id: 'p4', kind: 'action', label: 'Trigger Emergency SCRAM', actionOp: 'click', selector: 'ScramBtn', actionName: 'EmergencyScram' },
        { id: 'p5', kind: 'assert', label: 'Trace preserves all Lean 4 theorems', assertOp: 'invariantHolds' }
      ],
      x: 640,
      y: 620
    },

    { id: 'vw_root', category: 'view', kind: 'container', name: 'ProofLabCard', tag: 'section', layout: 'col', styleVariant: 'card', x: 960, y: 240 },
    { id: 'vw_title', category: 'view', kind: 'text', name: 'LabTitle', tag: 'h2', staticText: 'Lean 4 Proof-Driven Testing & Fuzzing Lab', prefixText: '', suffixText: '', x: 1240, y: 40 },
    { id: 'vw_bar', category: 'view', kind: 'text', name: 'PressureText', tag: 'badge', staticText: '40', prefixText: 'Pressure: ', suffixText: ' bar', x: 1240, y: 155 },
    { id: 'vw_head', category: 'view', kind: 'text', name: 'HeadroomText', tag: 'p', staticText: '60', prefixText: 'Safety Headroom: ', suffixText: ' bar', x: 1240, y: 270 },
    { id: 'vw_btn_inj', category: 'view', kind: 'button', name: 'InjectBtn', label: '+15 bar Inject Pressure', variant: 'primary', x: 1240, y: 385 },
    { id: 'vw_btn_rel', category: 'view', kind: 'button', name: 'ReliefBtn', label: 'Open Relief Valve (-20 bar)', variant: 'secondary', x: 1240, y: 500 },
    { id: 'vw_btn_scr', category: 'view', kind: 'button', name: 'ScramBtn', label: 'EMERGENCY SCRAM', variant: 'danger', x: 1240, y: 615 },
    { id: 'vw_btn_rst', category: 'view', kind: 'button', name: 'ResetLabBtn', label: 'Reset Controller', variant: 'secondary', x: 1240, y: 730 }
  ],
  edges: [
    { id: 'lp1', fromNode: 'st_max_bar', fromPort: 'val', toNode: 'cmp_headroom', toPort: 'in' },
    { id: 'lp2', fromNode: 'st_bar', fromPort: 'val', toNode: 'cmp_headroom', toPort: 'in' },
    { id: 'lp3', fromNode: 'st_bar', fromPort: 'val', toNode: 'inv_pressure', toPort: 'check' },
    { id: 'lp4', fromNode: 'st_max_bar', fromPort: 'val', toNode: 'inv_pressure', toPort: 'check' },
    { id: 'lp5', fromNode: 'st_alarm', fromPort: 'val', toNode: 'inv_scram', toPort: 'check' },
    { id: 'lp6', fromNode: 'st_valve', fromPort: 'val', toNode: 'inv_scram', toPort: 'check' },
    { id: 'lp7', fromNode: 'act_inject', fromPort: 'effect', toNode: 'st_bar', toPort: 'mutate' },
    { id: 'lp8', fromNode: 'act_relief', fromPort: 'effect', toNode: 'st_bar', toPort: 'mutate' },
    { id: 'lp9', fromNode: 'act_scram', fromPort: 'effect', toNode: 'st_bar', toPort: 'mutate' },
    { id: 'lp10', fromNode: 'act_reset_lab', fromPort: 'effect', toNode: 'st_bar', toPort: 'mutate' },
    { id: 'lp11', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_title', toPort: 'parent' },
    { id: 'lp12', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_bar', toPort: 'parent' },
    { id: 'lp13', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_head', toPort: 'parent' },
    { id: 'lp14', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_inj', toPort: 'parent' },
    { id: 'lp15', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rel', toPort: 'parent' },
    { id: 'lp16', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_scr', toPort: 'parent' },
    { id: 'lp17', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_btn_rst', toPort: 'parent' },
    { id: 'lp18', fromNode: 'st_bar', fromPort: 'val', toNode: 'vw_bar', toPort: 'text' },
    { id: 'lp19', fromNode: 'cmp_headroom', fromPort: 'out', toNode: 'vw_head', toPort: 'text' },
    { id: 'lp20', fromNode: 'vw_btn_inj', fromPort: 'onClick', toNode: 'act_inject', toPort: 'trigger' },
    { id: 'lp21', fromNode: 'vw_btn_rel', fromPort: 'onClick', toNode: 'act_relief', toPort: 'trigger' },
    { id: 'lp22', fromNode: 'vw_btn_scr', fromPort: 'onClick', toNode: 'act_scram', toPort: 'trigger' },
    { id: 'lp23', fromNode: 'vw_btn_rst', fromPort: 'onClick', toNode: 'act_reset_lab', toPort: 'trigger' }
  ]
};
