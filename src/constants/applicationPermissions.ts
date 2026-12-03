export const applicationAccessOptions = [
  { key: 'dashboard', title: 'Nadzorna ploča' },
  { key: 'dms', title: 'DMS' },
  { key: 'finance', title: 'Financije' },
  { key: 'e-invoices', title: 'e-Računi' },
  { key: 'construction-sites', title: 'Gradilišta' },
  { key: 'human-resources', title: 'Kadrovski' },
  { key: 'materials', title: 'Materijali' },
  { key: 'partners', title: 'Partneri' },
  { key: 'workflow', title: 'Workflow' },
  { key: 'reports', title: 'Izvještaji' },
  { key: 'integrations', title: 'Integracije' },
  { key: 'ai-agent', title: 'AI Agent' },
] as const

export type ApplicationAccessKey = typeof applicationAccessOptions[number]['key']
export const allApplicationAccessKeys = applicationAccessOptions.map((option) => option.key)
