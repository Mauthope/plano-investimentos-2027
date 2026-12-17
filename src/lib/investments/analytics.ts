import {
  BucketSummary,
  CascadeGroupMode,
  CascadeProjectGroup,
  InvestmentFilters,
  InvestmentPriority,
  InvestmentProject,
  InvestmentStatus,
  PortfolioKind,
  PortfolioProject,
  PriorityMeta,
  PrioritySummary,
} from "@/types/investment";
import { MONTHS_ORDER } from "@/lib/formatters";

export const PRIORITY_META: Record<InvestmentPriority, PriorityMeta> = {
  1: {
    priority: 1,
    label: "Prioridade 1 — Importante e urgente",
    shortLabel: "P1 • Importante e urgente",
    description: "Segurança, NR-12, continuidade imediata e retorno urgente",
    gradient: "linear-gradient(135deg, #9F1239 0%, #E11D48 55%, #FB7185 100%)",
    pillClass: "glossy-pill-red",
    badgeBg: "bg-rose-500/12",
    badgeText: "text-rose-900",
    badgeBorder: "border-rose-400/45",
    barColor: "#E11D48",
  },
  2: {
    priority: 2,
    label: "Prioridade 2 — Importante mas não urgente",
    shortLabel: "P2 • Importante mas não urgente",
    description: "Ganhos relevantes de eficiência, qualidade e ergonomia",
    gradient: "linear-gradient(135deg, #B45309 0%, #D97706 55%, #F59E0B 100%)",
    pillClass: "glossy-pill-amber",
    badgeBg: "bg-amber-500/12",
    badgeText: "text-amber-900",
    badgeBorder: "border-amber-400/45",
    barColor: "#D97706",
  },
  3: {
    priority: 3,
    label: "Prioridade 3 — Necessário mas pode esperar",
    shortLabel: "P3 • Necessário mas pode esperar",
    description: "Expansão, melhorias planejadas e iniciativas que podem aguardar",
    gradient: "linear-gradient(135deg, #0F2B7B 0%, #2563EB 58%, #00A8E8 100%)",
    pillClass: "glossy-pill-blue",
    badgeBg: "bg-blue-600/12",
    badgeText: "text-blue-950",
    badgeBorder: "border-blue-500/35",
    barColor: "#2563EB",
  },
};

const FACTORY_PALETTE = ["#0F2B7B", "#2563EB", "#0D9488", "#7C3AED", "#D97706"];

export function getFactoryColor(index: number): string {
  return FACTORY_PALETTE[index % FACTORY_PALETTE.length];
}

export const STATUS_ORDER = [
  "Concluído",
  "Em andamento",
  "Aprovado",
  "Para aprovação",
  "Em cotação",
  "Em estudo",
] as const satisfies readonly InvestmentStatus[];

/** Status que já passaram pela aprovação: contam como aprovados no card Decisão & Aprovações. */
export const APPROVED_STATUSES: readonly InvestmentStatus[] = [
  "Aprovado",
  "Em andamento",
  "Concluído",
];

export function isApprovedStatus(status: InvestmentStatus): boolean {
  return APPROVED_STATUSES.includes(status);
}

export const DEFAULT_FILTERS: InvestmentFilters = {
  priorities: [],
  factory: "",
  area: "",
  category: "",
  status: "",
  launched: "all",
  peFilter: "all",
  owner: "",
  month: "",
  search: "",
};

/** Identifica em cada projeto a carteira (Proposto ou Contratado) a que ele pertence. */
export function tagPortfolio(
  projects: InvestmentProject[],
  portfolio: PortfolioKind
): PortfolioProject[] {
  return projects.map((p) => ({ ...p, portfolio }));
}

export function filterInvestments<T extends InvestmentProject>(
  projects: T[],
  filters: InvestmentFilters
): T[] {
  const searchLower = filters.search.trim().toLowerCase();

  return projects.filter((p) => {
    if (
      filters.priorities.length > 0 &&
      !filters.priorities.includes(p.priority)
    ) {
      return false;
    }
    if (filters.factory && p.factory !== filters.factory) return false;
    if (filters.area && p.areaNormalized !== filters.area) return false;
    if (filters.category && p.category !== filters.category) return false;
    if (filters.status && p.status !== filters.status) return false;
    if (filters.launched === "sim" && !p.launched) return false;
    if (filters.launched === "nao" && p.launched) return false;
    if (filters.peFilter === "pe" && !p.isPe) return false;
    if (filters.peFilter === "non_pe" && p.isPe) return false;
    if (filters.owner) {
      if (filters.owner === "__SEM_RESP__") {
        if (p.owner) return false;
      } else if (p.owner !== filters.owner) {
        return false;
      }
    }
    if (filters.month) {
      if (filters.month === "__SEM_MES__") {
        if (p.forecastMonth) return false;
      } else if (p.forecastMonth !== filters.month) {
        return false;
      }
    }
    if (searchLower) {
      const hay = `${p.id} ${p.title} ${p.factory} ${p.areaNormalized} ${p.category} ${p.owner} ${p.justification} ${p.notes}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });
}

/** Itens marcados "fora dos totais" e projetos PE aparecem na lista, mas não somam. */
export function countsInTotals(p: InvestmentProject): boolean {
  return !p.excludedFromTotals && !p.isPe;
}

export function getEffectiveEstimatedValue(p: InvestmentProject): number {
  return countsInTotals(p) ? p.estimatedValue : 0;
}

export function getEffectiveApprovedValue(p: InvestmentProject): number {
  return countsInTotals(p) ? (p.approvedValue ?? 0) : 0;
}

/** Consolida quantidade e valor efetivo dos projetos marcados com checkbox PE. */
export function summarizePeProjects(projects: InvestmentProject[]): {
  count: number;
  total: number;
} {
  let count = 0;
  let total = 0;
  for (const p of projects) {
    if (!p.isPe) continue;
    if (!p.excludedFromTotals) {
      count += 1;
      total += p.estimatedValue;
    }
  }
  return { count, total };
}

export function summarizeByPriority(
  projects: InvestmentProject[]
): PrioritySummary[] {
  const total = projects.reduce(
    (acc, p) => acc + getEffectiveEstimatedValue(p),
    0
  );
  const priorities: InvestmentPriority[] = [1, 2, 3];

  return priorities.map((prio) => {
    const items = projects.filter((p) => p.priority === prio);
    const estimatedTotal = items.reduce(
      (acc, p) => acc + getEffectiveEstimatedValue(p),
      0
    );
    const approvedTotal = items.reduce(
      (acc, p) => acc + getEffectiveApprovedValue(p),
      0
    );
    return {
      priority: prio,
      count: items.length,
      estimatedTotal,
      approvedTotal,
      sharePct: total > 0 ? (estimatedTotal / total) * 100 : 0,
    };
  });
}

function summarizeBucket(
  key: string,
  label: string,
  items: InvestmentProject[],
  grandTotal: number
): BucketSummary {
  const estimatedTotal = items.reduce(
    (acc, p) => acc + getEffectiveEstimatedValue(p),
    0
  );
  const approvedTotal = items.reduce(
    (acc, p) => acc + getEffectiveApprovedValue(p),
    0
  );

  return {
    key,
    label,
    count: items.length,
    estimatedTotal,
    approvedTotal,
    sharePct: grandTotal > 0 ? (estimatedTotal / grandTotal) * 100 : 0,
    approvedCount: items.filter((p) => p.status === "Aprovado").length,
    forApprovalCount: items.filter((p) => p.status === "Para aprovação").length,
    quotingCount: items.filter((p) => p.status === "Em cotação").length,
    studyCount: items.filter((p) => p.status === "Em estudo").length,
  };
}

export function summarizeByDimension(
  projects: InvestmentProject[],
  dimension: "factory" | "category" | "status"
): BucketSummary[] {
  const grandTotal = projects.reduce(
    (acc, p) => acc + getEffectiveEstimatedValue(p),
    0
  );
  const map = new Map<string, InvestmentProject[]>();

  for (const p of projects) {
    const key =
      dimension === "factory"
        ? p.factory
        : dimension === "category"
          ? p.category
          : p.status;
    const list = map.get(key) ?? [];
    list.push(p);
    map.set(key, list);
  }

  const summaries = Array.from(map.entries()).map(([key, items]) =>
    summarizeBucket(key, key, items, grandTotal)
  );

  if (dimension === "status") {
    return summaries.sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.key as (typeof STATUS_ORDER)[number]) -
        STATUS_ORDER.indexOf(b.key as (typeof STATUS_ORDER)[number])
    );
  }

  return summaries.sort((a, b) => b.estimatedTotal - a.estimatedTotal);
}

export function summarizeByMonth(
  projects: InvestmentProject[]
): BucketSummary[] {
  const grandTotal = projects.reduce(
    (acc, p) => acc + getEffectiveEstimatedValue(p),
    0
  );
  const buckets: BucketSummary[] = MONTHS_ORDER.map((m) => {
    const items = projects.filter((p) => p.forecastMonth === m);
    return summarizeBucket(m, m.slice(0, 3), items, grandTotal);
  });

  const noMonthItems = projects.filter((p) => !p.forecastMonth);
  if (noMonthItems.length > 0) {
    buckets.push(
      summarizeBucket("__SEM_MES__", "A definir", noMonthItems, grandTotal)
    );
  }

  return buckets;
}

export function buildCascadeTree<T extends InvestmentProject>(
  projects: T[],
  mode: CascadeGroupMode
): CascadeProjectGroup<T>[] {
  const grandTotal = projects.reduce(
    (acc, p) => acc + getEffectiveEstimatedValue(p),
    0
  );
  const topMap = new Map<string, { label: string; sortOrder: number; items: T[] }>();

  for (const p of projects) {
    let key: string;
    let label: string;
    let sortOrder = 0;

    if (mode === "priority_factory") {
      key = `P${p.priority}`;
      label = PRIORITY_META[p.priority].label;
      sortOrder = p.priority;
    } else if (mode === "factory_area") {
      key = p.factory;
      label = p.factory;
    } else {
      key = p.category;
      label = p.category;
    }

    const existing = topMap.get(key) ?? { label, sortOrder, items: [] };
    existing.items.push(p);
    topMap.set(key, existing);
  }

  const topEntries = Array.from(topMap.entries()).sort((a, b) => {
    if (mode === "priority_factory") {
      return a[1].sortOrder - b[1].sortOrder;
    }
    const sumA = a[1].items.reduce(
      (acc, x) => acc + getEffectiveEstimatedValue(x),
      0
    );
    const sumB = b[1].items.reduce(
      (acc, x) => acc + getEffectiveEstimatedValue(x),
      0
    );
    return sumB - sumA;
  });

  return topEntries.map(([topKey, topGroup]) => {
    const topEstimated = topGroup.items.reduce(
      (acc, p) => acc + getEffectiveEstimatedValue(p),
      0
    );
    const topApproved = topGroup.items.reduce(
      (acc, p) => acc + getEffectiveApprovedValue(p),
      0
    );

    const subMap = new Map<string, T[]>();
    for (const p of topGroup.items) {
      const subKey =
        mode === "factory_area" ? p.areaNormalized : p.factory;
      const list = subMap.get(subKey) ?? [];
      list.push(p);
      subMap.set(subKey, list);
    }

    const subgroups = Array.from(subMap.entries())
      .map(([subKey, subItems]) => {
        const subEstimated = subItems.reduce(
          (acc, p) => acc + getEffectiveEstimatedValue(p),
          0
        );
        const subApproved = subItems.reduce(
          (acc, p) => acc + getEffectiveApprovedValue(p),
          0
        );
        const sortedProjects = [...subItems].sort((a, b) => {
          if (a.priority !== b.priority) return a.priority - b.priority;
          return b.estimatedValue - a.estimatedValue;
        });
        return {
          id: `${topKey}::${subKey}`,
          key: subKey,
          label: subKey,
          count: subItems.length,
          estimatedTotal: subEstimated,
          approvedTotal: subApproved,
          sharePct: topEstimated > 0 ? (subEstimated / topEstimated) * 100 : 0,
          projects: sortedProjects,
        };
      })
      .sort((a, b) => b.estimatedTotal - a.estimatedTotal);

    return {
      id: topKey,
      key: topKey,
      label: topGroup.label,
      count: topGroup.items.length,
      estimatedTotal: topEstimated,
      approvedTotal: topApproved,
      sharePct: grandTotal > 0 ? (topEstimated / grandTotal) * 100 : 0,
      statusBreakdown: {
        concluido: topGroup.items.filter((p) => p.status === "Concluído").length,
        emAndamento: topGroup.items.filter((p) => p.status === "Em andamento").length,
        aprovado: topGroup.items.filter((p) => p.status === "Aprovado").length,
        paraAprovacao: topGroup.items.filter((p) => p.status === "Para aprovação").length,
        emCotacao: topGroup.items.filter((p) => p.status === "Em cotação").length,
        emEstudo: topGroup.items.filter((p) => p.status === "Em estudo").length,
      },
      subgroups,
    };
  });
}

export function extractFilterOptions(projects: InvestmentProject[]) {
  const factories = Array.from(new Set(projects.map((p) => p.factory))).sort();
  const areas = Array.from(
    new Set(projects.map((p) => p.areaNormalized))
  ).sort();
  const categories = Array.from(
    new Set(projects.map((p) => p.category))
  ).sort();
  const owners = Array.from(
    new Set(projects.map((p) => p.owner).filter(Boolean))
  ).sort();
  const hasMissingOwner = projects.some((p) => !p.owner);
  const hasMissingMonth = projects.some((p) => !p.forecastMonth);

  return {
    factories,
    areas,
    categories,
    owners,
    hasMissingOwner,
    hasMissingMonth,
  };
}
