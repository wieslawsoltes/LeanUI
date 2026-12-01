import type { PresetDefinition } from '../types.js';

/**
 * Provable Data-Driven Multi-Step Forms & Reusable Sub-Forms Builder.
 * Demonstrates atomic `form_field` nodes, conditional visibility (`visibleExpr`),
 * live computed fields (`computedExpr`), formal bounds proved in Lean 4, reusable
 * `subprogram` sub-forms (`form : FormSection`), and 1-click PDF / Word (.docx) export.
 */
export const PROVABLE_FORMS_WIZARD_PRESET: PresetDefinition = {
  key: 'provable_forms_wizard',
  label: 'Provable Multi-Step Forms & Sub-Forms Builder (PDF/Word Export)',
  title: 'ProvableFormsWizard',
  nodes: [
    // ViewModel state tracking form submissions
    {
      id: 'st_submitted',
      category: 'viewmodel',
      kind: 'state',
      name: 'submissionsCount',
      leanType: 'Nat',
      initValue: '0',
      x: 30,
      y: 40
    },
    {
      id: 'act_submit',
      category: 'viewmodel',
      kind: 'action',
      name: 'RecordSubmission',
      expr: 'submissionsCount = submissionsCount + 1',
      x: 30,
      y: 170
    },
    {
      id: 'inv_sub',
      category: 'viewmodel',
      kind: 'invariant',
      name: 'SubmissionsNonNeg',
      expr: 'submissionsCount >= 0',
      x: 30,
      y: 300
    },
    // Step 1 Fields -> OrgProfileSection
    {
      id: 'ff_org',
      category: 'design',
      kind: 'form_field',
      name: 'OrgNameField',
      fieldType: 'text',
      fieldKey: 'orgName',
      label: 'Organization Name',
      placeholder: 'e.g. Acme Aerospace',
      defaultValue: 'Helios Systems',
      required: true,
      minLength: 2,
      maxLength: 80,
      colSpan: 1,
      validationMessage: 'Organization name must be 2–80 characters',
      x: 300,
      y: 20
    },
    {
      id: 'ff_email',
      category: 'design',
      kind: 'form_field',
      name: 'AdminEmailField',
      fieldType: 'email',
      fieldKey: 'adminEmail',
      label: 'Administrator Email',
      placeholder: 'admin@company.com',
      defaultValue: 'ops@helios.dev',
      required: true,
      colSpan: 1,
      validationMessage: 'Enter a valid corporate email address',
      x: 300,
      y: 150
    },
    {
      id: 'ff_tier',
      category: 'design',
      kind: 'form_field',
      name: 'PlanTierField',
      fieldType: 'select',
      fieldKey: 'planTier',
      label: 'Deployment Tier',
      defaultValue: 'Enterprise',
      options: ['Starter', 'Team', 'Enterprise'],
      required: true,
      colSpan: 2,
      x: 300,
      y: 280
    },
    {
      id: 'fs_step1',
      category: 'design',
      kind: 'form_section',
      name: 'OrgProfileSection',
      title: 'Step 1 · Organization Profile',
      subtitle: 'Core account metadata with formal length & email validation',
      stepOrder: 1,
      columns: 2,
      x: 620,
      y: 110
    },
    // Step 2 Fields (with conditional visibleExpr + live computedExpr!)
    {
      id: 'ff_seats',
      category: 'design',
      kind: 'form_field',
      name: 'LicensedSeatsField',
      fieldType: 'number',
      fieldKey: 'seats',
      label: 'Licensed Seats',
      defaultValue: '25',
      required: true,
      min: 1,
      max: 500,
      colSpan: 1,
      validationMessage: 'Seats must be between 1 and 500',
      x: 300,
      y: 420
    },
    {
      id: 'ff_sso',
      category: 'design',
      kind: 'form_field',
      name: 'EnterpriseSsoField',
      fieldType: 'toggle',
      fieldKey: 'enableSso',
      label: 'Enable SAML 2.0 / OIDC Enterprise SSO',
      defaultValue: 'true',
      visibleExpr: 'planTier == "Enterprise"',
      colSpan: 1,
      helpText: 'Conditionally visible only when Deployment Tier is Enterprise',
      x: 300,
      y: 550
    },
    {
      id: 'ff_est',
      category: 'design',
      kind: 'form_field',
      name: 'AnnualEstimateField',
      fieldType: 'computed',
      fieldKey: 'annualTotal',
      label: 'Estimated Annual Commitment ($)',
      computedExpr: 'seats * 49 * 12',
      colSpan: 2,
      helpText: 'Automatically calculated live from seats × $49/mo × 12',
      x: 300,
      y: 680
    },
    {
      id: 'fs_step2',
      category: 'design',
      kind: 'form_section',
      name: 'CapacityPlanSection',
      title: 'Step 2 · Capacity & Conditional Options',
      subtitle: 'Dynamic visibility, live computed pricing & formal numeric bounds',
      stepOrder: 2,
      columns: 2,
      x: 620,
      y: 470
    },
    // Step 3 Reusable Sub-Form packaged inside a generic SubProgram exporting `form : FormSection`!
    {
      id: 'sub_compliance',
      category: 'viewmodel',
      kind: 'subprogram',
      name: 'ComplianceSignoffSubForm',
      description: 'Reusable Compliance Sub-Form exporting Step 3 via form : FormSection',
      subGraph: {
        title: 'ComplianceSignoffSubForm',
        nodes: [
          {
            id: 'cf_sec',
            category: 'design',
            kind: 'form_section',
            name: 'ComplianceStepSection',
            title: 'Step 3 · Security & Signature',
            subtitle: 'Reusable SOC 2 / DPA sign-off sub-form',
            stepOrder: 3,
            columns: 1,
            x: 380,
            y: 80
          },
          {
            id: 'cf_dpa',
            category: 'design',
            kind: 'form_field',
            name: 'AcceptDpaField',
            fieldType: 'checkbox',
            fieldKey: 'acceptDpa',
            label: 'I accept the SOC 2 Type II & GDPR Data Processing Addendum',
            defaultValue: 'true',
            required: true,
            validationMessage: 'Compliance acceptance is required to submit',
            colSpan: 1,
            x: 60,
            y: 40
          },
          {
            id: 'cf_sig',
            category: 'design',
            kind: 'form_field',
            name: 'AuthorizedSignerField',
            fieldType: 'signature',
            fieldKey: 'authorizedSigner',
            label: 'Authorized Electronic Signature',
            defaultValue: 'Ada Lovelace, CTO',
            required: true,
            minLength: 3,
            colSpan: 1,
            x: 60,
            y: 190
          }
        ],
        edges: [
          { id: 'ce_1', fromNode: 'cf_dpa', fromPort: 'field', toNode: 'cf_sec', toPort: 'fields' },
          { id: 'ce_2', fromNode: 'cf_sig', fromPort: 'field', toNode: 'cf_sec', toPort: 'fields' }
        ]
      },
      x: 620,
      y: 720
    },
    // View Tree & Interactive FormBuilder Control
    {
      id: 'vw_root',
      category: 'view',
      kind: 'container',
      name: 'FormStudioRoot',
      tag: 'section',
      layout: 'col',
      styleVariant: 'card',
      x: 960,
      y: 60
    },
    {
      id: 'vw_stat',
      category: 'view',
      kind: 'stat',
      name: 'SubmissionsStat',
      label: 'Verified Submissions',
      unit: 'forms',
      trend: 'up',
      staticValue: '0',
      x: 1280,
      y: 60
    },
    {
      id: 'vw_form',
      category: 'view',
      kind: 'form_builder',
      name: 'EnterpriseOnboardingForm',
      title: 'Enterprise Onboarding & Provisioning Form',
      subtitle: 'Provable Multi-Step Wizard · Conditional Fields · Reusable Compliance Sub-Form · PDF & Word Export',
      layoutMode: 'wizard_steps',
      submitLabel: 'Submit Verified Onboarding',
      resetLabel: 'Reset Form',
      showProgressBar: true,
      showValidationSummary: true,
      allowPdfExport: true,
      allowDocxExport: true,
      ariaLabel: 'Enterprise Onboarding Form',
      x: 1280,
      y: 230
    }
  ],
  edges: [
    { id: 'e_act_st', fromNode: 'act_submit', fromPort: 'effect', toNode: 'st_submitted', toPort: 'mutate' },
    { id: 'e_st_inv', fromNode: 'st_submitted', fromPort: 'val', toNode: 'inv_sub', toPort: 'check' },
    { id: 'e_st_vw', fromNode: 'st_submitted', fromPort: 'val', toNode: 'vw_stat', toPort: 'value' },
    // Step 1 fields -> OrgProfileSection
    { id: 'e_f1', fromNode: 'ff_org', fromPort: 'field', toNode: 'fs_step1', toPort: 'fields' },
    { id: 'e_f2', fromNode: 'ff_email', fromPort: 'field', toNode: 'fs_step1', toPort: 'fields' },
    { id: 'e_f3', fromNode: 'ff_tier', fromPort: 'field', toNode: 'fs_step1', toPort: 'fields' },
    // Step 2 fields -> CapacityPlanSection
    { id: 'e_f4', fromNode: 'ff_seats', fromPort: 'field', toNode: 'fs_step2', toPort: 'fields' },
    { id: 'e_f5', fromNode: 'ff_sso', fromPort: 'field', toNode: 'fs_step2', toPort: 'fields' },
    { id: 'e_f6', fromNode: 'ff_est', fromPort: 'field', toNode: 'fs_step2', toPort: 'fields' },
    // Wire Steps 1, 2 & Reusable Sub-Form Step 3 into FormBuilder
    { id: 'e_s1', fromNode: 'fs_step1', fromPort: 'section', toNode: 'vw_form', toPort: 'sections' },
    { id: 'e_s2', fromNode: 'fs_step2', fromPort: 'section', toNode: 'vw_form', toPort: 'sections' },
    { id: 'e_s3', fromNode: 'sub_compliance', fromPort: 'form', toNode: 'vw_form', toPort: 'sections' },
    // Form submit -> RecordSubmission action
    { id: 'e_sub_act', fromNode: 'vw_form', fromPort: 'onSubmit', toNode: 'act_submit', toPort: 'trigger' },
    { id: 'e_r_st', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_stat', toPort: 'parent' },
    { id: 'e_r_fm', fromNode: 'vw_root', fromPort: 'children', toNode: 'vw_form', toPort: 'parent' }
  ]
};
