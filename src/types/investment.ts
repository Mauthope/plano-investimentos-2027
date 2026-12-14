export type InvestmentPriority = 1 | 2 | 3;

export type PortfolioKind = "investment" | "budgeted";

export type DashboardView = "investment" | "budgeted" | "pe";

export type InvestmentStatus =
  | "Em estudo"
  | "Em cotação"
  | "Para aprovação"
  | "Aprovado";

export type CascadeGroupMode =
  | "priority_factory"
  | "factory_area"
  | "category_factory";

export interface InvestmentProject {
  id: string;
  launched: boolean;
  factory: string;
  areaOriginal: string;
  areaNormalized: string;
  category: string;
  title: string;
  justification: string;
  priority: InvestmentPriority;
  status: InvestmentStatus;
  owner: string;
  forecastMonth: string; // "Janeiro" .. "Dezembro" ou ""
  estimatedValue: number; // R$ inteiro/decimal
  approvedValue: number | null;
  q1Value: number | null; // Jan-Mar
  q2Value: number | null; // Abr-Jun
  q3Value: number | null; // Jul-Set
  q4Value: number | null; // Out-Dez
  notes: string;
  hasMissingEstimate?: boolean;
  excludedFromTotals?: boolean;
  isPe?: boolean;
  updatedByName?: string | null;
  updatedAt?: string;
}

export interface InvestmentFilters {
  priorities: InvestmentPriority[]; // vazio = todas
  factory: string; // "" = todas
  area: string; // "" = todas
  category: string; // "" = todas
  status: string; // "" = todos
  launched: "all" | "sim" | "nao";
  peFilter?: "all" | "pe" | "non_pe";
  owner: string; // "" = todos
  month: string; // "" = todos, "__SEM_MES__" = sem mês
  search: string;
}

export interface PriorityMeta {
  priority: InvestmentPriority;
  label: string;
  shortLabel: string;
  description: string;
  gradient: string;
  pillClass: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  barColor: string;
}

export interface PrioritySummary {
  priority: InvestmentPriority;
  count: number;
  estimatedTotal: number;
  approvedTotal: number;
  sharePct: number;
}

export interface BucketSummary {
  key: string;
  label: string;
  count: number;
  estimatedTotal: number;
  approvedTotal: number;
  sharePct: number;
  approvedCount: number;
  forApprovalCount: number;
  quotingCount: number;
  studyCount: number;
}

export interface CascadeProjectGroup {
  id: string;
  key: string;
  label: string;
  count: number;
  estimatedTotal: number;
  approvedTotal: number;
  sharePct: number;
  statusBreakdown: {
    aprovado: number;
    paraAprovacao: number;
    emCotacao: number;
    emEstudo: number;
  };
  subgroups: Array<{
    id: string;
    key: string;
    label: string;
    count: number;
    estimatedTotal: number;
    approvedTotal: number;
    sharePct: number;
    projects: InvestmentProject[];
  }>;
}

export interface InvestmentBackupPayload {
  schemaVersion: 1;
  app: "plano-investimentos-2027";
  portfolio?: PortfolioKind;
  exportedAt: string;
  projectCount: number;
  totalEstimated: number;
  projects: InvestmentProject[];
}
