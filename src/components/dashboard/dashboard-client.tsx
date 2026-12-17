"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  FolderCheck,
  Plus,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { SessionUser } from "@/types/auth";
import type {
  CascadeGroupMode,
  DashboardView,
  InvestmentFilters,
  InvestmentPriority,
  InvestmentProject,
  PortfolioKind,
  PortfolioProject,
} from "@/types/investment";
import {
  buildCascadeTree,
  countsInTotals,
  DEFAULT_FILTERS,
  extractFilterOptions,
  filterInvestments,
  getEffectiveApprovedValue,
  getEffectiveEstimatedValue,
  isApprovedStatus,
  summarizeByDimension,
  summarizeByMonth,
  summarizeByPriority,
  tagPortfolio,
} from "@/lib/investments/analytics";
import {
  decodeSpreadsheetBuffer,
  parseBackupJson,
  parseInvestmentsCsv,
} from "@/lib/investments/csv-parser";
import {
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
} from "@/lib/formatters";
import { AppHeader } from "@/components/navigation/app-header";
import { AppFooter } from "@/components/ui/footer";
import { MetricCard } from "@/components/ui/metric-card";
import { PrioritySelectorBar } from "@/components/dashboard/priority-selector-bar";
import { FilterToolbar } from "@/components/dashboard/filter-toolbar";
import { ExecutiveCharts } from "@/components/dashboard/executive-charts";
import { CascadeExplorer } from "@/components/dashboard/cascade-explorer";
import {
  NewProjectModal,
  type NewProjectPrefill,
} from "@/components/dashboard/new-project-modal";
import { PasswordModal } from "@/components/ui/password-modal";
import { UsersModal } from "@/components/admin/users-modal";
import { AuditLogsModal } from "@/components/admin/audit-logs-modal";

interface DashboardClientProps {
  user: SessionUser;
  initialInvestmentProjects: InvestmentProject[];
  initialBudgetedProjects: InvestmentProject[];
}

export function DashboardClient({
  user,
  initialInvestmentProjects,
  initialBudgetedProjects,
}: DashboardClientProps) {
  const router = useRouter();
  const [activeView, setActiveView] = useState<DashboardView>("investment");
  const [investmentProjects, setInvestmentProjects] = useState<
    InvestmentProject[]
  >(initialInvestmentProjects);
  const [budgetedProjects, setBudgetedProjects] = useState<InvestmentProject[]>(
    initialBudgetedProjects
  );

  // Card 1 = Proposto, Card 2 = Contratado, Card 3 = os mesmos itens dos dois cards juntos.
  // Cada item leva a carteira de origem para que a edição seja gravada nela.
  const projects = useMemo<PortfolioProject[]>(() => {
    if (activeView === "investment") {
      return tagPortfolio(investmentProjects, "investment");
    }
    if (activeView === "budgeted") {
      return tagPortfolio(budgetedProjects, "budgeted");
    }
    return [
      ...tagPortfolio(investmentProjects, "investment"),
      ...tagPortfolio(budgetedProjects, "budgeted"),
    ];
  }, [activeView, investmentProjects, budgetedProjects]);

  const setPortfolioProjects = (
    target: PortfolioKind,
    updater:
      | InvestmentProject[]
      | ((prev: InvestmentProject[]) => InvestmentProject[])
  ) => {
    if (target === "budgeted") {
      setBudgetedProjects(updater);
    } else {
      setInvestmentProjects(updater);
    }
  };

  const handleSelectView = (next: DashboardView) => {
    if (next === activeView) return;
    setActiveView(next);
    setFilters(DEFAULT_FILTERS);
  };
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [filters, setFilters] = useState<InvestmentFilters>(DEFAULT_FILTERS);
  const [groupMode, setGroupMode] =
    useState<CascadeGroupMode>("priority_factory");
  const [presentationMode, setPresentationMode] = useState(false);
  const enteredFullscreenRef = useRef(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newModalPrefill, setNewModalPrefill] =
    useState<NewProjectPrefill | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const emptyUploadRef = useRef<HTMLInputElement | null>(null);

  const canEdit = user.role !== "viewer";

  useEffect(() => {
    void Promise.resolve().then(() => {
      setLastSyncedAt(new Date().toISOString());
    });
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        setPresentationMode(false);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const handleTogglePresentationMode = async () => {
    const next = !presentationMode;
    setPresentationMode(next);

    if (next) {
      try {
        if (
          typeof document !== "undefined" &&
          document.documentElement.requestFullscreen &&
          !document.fullscreenElement
        ) {
          await document.documentElement.requestFullscreen();
          enteredFullscreenRef.current = true;
        }
      } catch {
        enteredFullscreenRef.current = false;
      }
    } else {
      enteredFullscreenRef.current = false;
      try {
        if (
          typeof document !== "undefined" &&
          document.fullscreenElement &&
          document.exitFullscreen
        ) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignora caso o navegador já tenha saído da tela cheia
      }
    }
  };

  const showToast = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((curr) => (curr?.text === text ? null : curr));
    }, 5500);
  };

  const handleExportBackup = async () => {
    if (activeView === "combined") {
      showToast(
        "error",
        "Abra o card Valor Proposto ou Valor Contratado para baixar o backup da carteira."
      );
      return;
    }
    const targetPortfolio: PortfolioKind = activeView;
    try {
      const res = await fetch(`/api/backup?portfolio=${targetPortfolio}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        showToast("error", "Não foi possível gerar o Backup JSON.");
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      const prefix =
        targetPortfolio === "budgeted"
          ? "backup-contratados-2027"
          : "backup-proposto-investimentos-2027";
      const fileName =
        match?.[1] || `${prefix}-${new Date().toISOString().slice(0, 10)}.json`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("success", "Backup JSON baixado do banco Supabase.");
    } catch {
      showToast("error", "Falha ao baixar o Backup JSON.");
    }
  };

  const handleImportFile = async (file: File) => {
    if (!canEdit) return;
    if (activeView === "combined") {
      showToast(
        "error",
        "Abra o card Valor Proposto ou Valor Contratado para importar na carteira correta."
      );
      return;
    }
    const targetPortfolio: PortfolioKind = activeView;
    setSyncing(true);
    try {
      const text = decodeSpreadsheetBuffer(await file.arrayBuffer());
      const isCsv = file.name.toLowerCase().endsWith(".csv");
      const imported = isCsv
        ? parseInvestmentsCsv(text)
        : parseBackupJson(text);

      if (imported.length === 0) {
        throw new Error("Nenhum projeto válido encontrado no arquivo.");
      }

      const res = await fetch("/api/investments/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolio: targetPortfolio,
          mode: "replace",
          source: isCsv ? "csv" : "json",
          projects: imported,
        }),
      });
      const json = (await res.json()) as {
        projects?: InvestmentProject[];
        error?: string;
      };
      if (!res.ok || !json.projects) {
        throw new Error(json.error || "Falha ao importar no Supabase.");
      }

      setPortfolioProjects(targetPortfolio, json.projects);
      setLastSyncedAt(new Date().toISOString());
      setFilters(DEFAULT_FILTERS);
      const portfolioLabel =
        targetPortfolio === "budgeted"
          ? "Valor Contratado"
          : "Valor Proposto de Investimento";
      if (isCsv && text.includes("\uFFFD")) {
        showToast(
          "error",
          `CSV enviado em ${portfolioLabel} (${json.projects.length} projetos), porém o arquivo já continha caracteres '' corrompidos.`
        );
      } else {
        showToast(
          "success",
          `${isCsv ? "Planilha CSV" : "Backup JSON"} sincronizado em ${portfolioLabel} (${json.projects.length} projetos).`
        );
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Não foi possível importar o arquivo selecionado."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleUpdateProject = async ({
    portfolio: targetPortfolio,
    ...updated
  }: PortfolioProject) => {
    if (!canEdit) return;
    const snapshot =
      targetPortfolio === "budgeted" ? budgetedProjects : investmentProjects;
    const previousItem = snapshot.find((p) => p.id === updated.id);
    const peChanged = Boolean(previousItem?.isPe) !== Boolean(updated.isPe);

    setPortfolioProjects(targetPortfolio, (prev) =>
      prev.map((p) =>
        p.id === updated.id
          ? {
              ...updated,
              updatedByName: user.displayName,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
    setSyncing(true);

    try {
      const res = await fetch("/api/investments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolio: targetPortfolio,
          project: updated,
          isNew: false,
        }),
      });
      const json = (await res.json()) as {
        project?: InvestmentProject;
        error?: string;
      };
      if (!res.ok || !json.project) {
        throw new Error(json.error || "Erro ao salvar no banco.");
      }
      setPortfolioProjects(targetPortfolio, (prev) =>
        prev.map((p) => (p.id === json.project!.id ? json.project! : p))
      );
      setLastSyncedAt(new Date().toISOString());
      if (peChanged) {
        showToast(
          "success",
          updated.isPe
            ? `Projeto ${updated.id} marcado como PE: o valor não entra nos totais.`
            : `Projeto ${updated.id} desmarcado como PE: o valor volta a somar nos totais.`
        );
      }
    } catch (err) {
      setPortfolioProjects(targetPortfolio, snapshot);
      showToast(
        "error",
        err instanceof Error ? err.message : "Erro ao salvar no Supabase."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteProject = async ({
    id,
    portfolio: targetPortfolio,
  }: PortfolioProject) => {
    if (!canEdit) return;
    const snapshot =
      targetPortfolio === "budgeted" ? budgetedProjects : investmentProjects;
    setPortfolioProjects(targetPortfolio, (prev) =>
      prev.filter((p) => p.id !== id)
    );
    setSyncing(true);

    try {
      const res = await fetch(
        `/api/investments?code=${encodeURIComponent(id)}&portfolio=${targetPortfolio}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Erro ao remover projeto.");
      }
      setLastSyncedAt(new Date().toISOString());
      showToast("success", `Registro ${id} removido do Supabase.`);
    } catch (err) {
      setPortfolioProjects(targetPortfolio, snapshot);
      showToast(
        "error",
        err instanceof Error ? err.message : "Erro ao remover do Supabase."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateProject = async (project: InvestmentProject) => {
    if (!canEdit || activeView === "combined") return;
    const targetPortfolio: PortfolioKind = activeView;
    const snapshot =
      targetPortfolio === "budgeted" ? budgetedProjects : investmentProjects;
    const exists = snapshot.some((p) => p.id === project.id);
    setPortfolioProjects(targetPortfolio, (prev) =>
      exists
        ? prev.map((p) => (p.id === project.id ? project : p))
        : [project, ...prev]
    );
    setSyncing(true);

    try {
      const res = await fetch("/api/investments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolio: targetPortfolio,
          project,
          isNew: !exists,
        }),
      });
      const json = (await res.json()) as {
        project?: InvestmentProject;
        error?: string;
      };
      if (!res.ok || !json.project) {
        throw new Error(json.error || "Erro ao criar projeto.");
      }
      setPortfolioProjects(targetPortfolio, (prev) =>
        prev.map((p) => (p.id === json.project!.id ? json.project! : p))
      );
      setLastSyncedAt(new Date().toISOString());
      showToast("success", `Projeto ${json.project.id} salvo no Supabase.`);
    } catch (err) {
      setPortfolioProjects(targetPortfolio, snapshot);
      showToast(
        "error",
        err instanceof Error ? err.message : "Erro ao criar no Supabase."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleRestoreAllExcluded = async () => {
    if (!canEdit) return;
    const targets: PortfolioKind[] =
      activeView === "combined" ? ["investment", "budgeted"] : [activeView];
    const snapInv = investmentProjects;
    const snapBud = budgetedProjects;

    for (const target of targets) {
      setPortfolioProjects(target, (prev) =>
        prev.map((p) =>
          p.excludedFromTotals ? { ...p, excludedFromTotals: false } : p
        )
      );
    }
    setSyncing(true);

    try {
      for (const target of targets) {
        const res = await fetch("/api/investments/restore-excluded", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ portfolio: target }),
        });
        if (!res.ok) {
          throw new Error("Erro ao reativar itens no Supabase.");
        }
      }
      setLastSyncedAt(new Date().toISOString());
      showToast(
        "success",
        "Todos os itens voltaram a ser contabilizados nos totais."
      );
    } catch (err) {
      setInvestmentProjects(snapInv);
      setBudgetedProjects(snapBud);
      showToast(
        "error",
        err instanceof Error ? err.message : "Erro ao reativar itens."
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const filteredProjects = useMemo(
    () => filterInvestments(projects, filters),
    [projects, filters]
  );

  const priorityBaseProjects = useMemo(
    () => filterInvestments(projects, { ...filters, priorities: [] }),
    [projects, filters]
  );

  const prioritySummariesForSelector = useMemo(
    () => summarizeByPriority(priorityBaseProjects),
    [priorityBaseProjects]
  );

  const prioritySummariesFiltered = useMemo(
    () => summarizeByPriority(filteredProjects),
    [filteredProjects]
  );

  const factorySummaries = useMemo(
    () => summarizeByDimension(filteredProjects, "factory"),
    [filteredProjects]
  );

  const categorySummaries = useMemo(
    () => summarizeByDimension(filteredProjects, "category"),
    [filteredProjects]
  );

  const statusSummaries = useMemo(
    () => summarizeByDimension(filteredProjects, "status"),
    [filteredProjects]
  );

  const monthSummaries = useMemo(
    () => summarizeByMonth(filteredProjects),
    [filteredProjects]
  );

  const cascadeGroups = useMemo(
    () => buildCascadeTree(filteredProjects, groupMode),
    [filteredProjects, groupMode]
  );

  const filterOptions = useMemo(() => {
    const scope = filters.factory
      ? projects.filter((p) => p.factory === filters.factory)
      : projects;
    const baseOpts = extractFilterOptions(projects);
    const areaOpts = extractFilterOptions(scope);
    return { ...baseOpts, areas: areaOpts.areas };
  }, [projects, filters.factory]);

  const totalInvestmentAll = useMemo(
    () =>
      investmentProjects.reduce(
        (acc, p) => acc + getEffectiveEstimatedValue(p),
        0
      ),
    [investmentProjects]
  );
  const investmentActiveCount = useMemo(
    () => investmentProjects.filter(countsInTotals).length,
    [investmentProjects]
  );
  const totalBudgetedAll = useMemo(
    () =>
      budgetedProjects.reduce(
        (acc, p) => acc + getEffectiveEstimatedValue(p),
        0
      ),
    [budgetedProjects]
  );
  const budgetedActiveCount = useMemo(
    () => budgetedProjects.filter(countsInTotals).length,
    [budgetedProjects]
  );
  const totalFilteredEstimated = useMemo(
    () =>
      filteredProjects.reduce(
        (acc, p) => acc + getEffectiveEstimatedValue(p),
        0
      ),
    [filteredProjects]
  );
  const totalFilteredApproved = useMemo(
    () =>
      filteredProjects.reduce(
        (acc, p) => acc + getEffectiveApprovedValue(p),
        0
      ),
    [filteredProjects]
  );
  const forApprovalSum = useMemo(
    () =>
      filteredProjects
        .filter((p) => p.status === "Para aprovação")
        .reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0),
    [filteredProjects]
  );
  const approvedStatusSum = useMemo(
    () =>
      filteredProjects
        .filter((p) => isApprovedStatus(p.status))
        .reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0),
    [filteredProjects]
  );
  const excludedFilteredCount = useMemo(
    () => filteredProjects.filter((p) => p.excludedFromTotals).length,
    [filteredProjects]
  );
  // Card 3: soma dos totais do Card 1 (Proposto) e do Card 2 (Contratado), sem filtros
  const totalProposedPlusContracted = totalInvestmentAll + totalBudgetedAll;
  const proposedPlusContractedCount =
    investmentActiveCount + budgetedActiveCount;

  // Card 4 com o Card 3 selecionado: aprovados do Proposto + aprovados do Contratado,
  // cada carteira pela mesma regra usada quando o card dela está selecionado
  const combinedApproval = useMemo(() => {
    const summarize = (list: InvestmentProject[]) => {
      const filledApproved = list.reduce(
        (acc, p) => acc + getEffectiveApprovedValue(p),
        0
      );
      const statusApproved = list
        .filter((p) => isApprovedStatus(p.status))
        .reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0);
      const forApproval = list
        .filter((p) => p.status === "Para aprovação")
        .reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0);
      return {
        approved: filledApproved > 0 ? filledApproved : statusApproved,
        forApproval,
      };
    };
    const proposed = summarize(investmentProjects);
    const contracted = summarize(budgetedProjects);
    return {
      approved: proposed.approved + contracted.approved,
      forApproval: proposed.forApproval + contracted.forApproval,
    };
  }, [investmentProjects, budgetedProjects]);

  const allKnownOptions = useMemo(() => {
    const merged = [...investmentProjects, ...budgetedProjects];
    return extractFilterOptions(merged);
  }, [investmentProjects, budgetedProjects]);

  const togglePriorityFilter = (prio: InvestmentPriority) => {
    setFilters((prev) => {
      const exists = prev.priorities.includes(prio);
      const nextPrios = exists
        ? prev.priorities.filter((p) => p !== prio)
        : [...prev.priorities, prio].sort((a, b) => a - b);
      return { ...prev, priorities: nextPrios };
    });
  };

  const nextSuggestedId = useMemo(() => {
    const isInvestmentTarget = activeView === "investment";
    const sourceList = isInvestmentTarget
      ? investmentProjects
      : budgetedProjects;
    const prefix = isInvestmentTarget ? "INV" : "ORC";
    const regex = new RegExp(`^${prefix}-(\\d+)$`, "i");
    const nums = sourceList
      .map((p) => {
        const m = p.id.match(regex);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => Number.isFinite(n));
    const fallbackBase = isInvestmentTarget ? 108 : 0;
    const max = nums.length > 0 ? Math.max(...nums) : fallbackBase;
    return `${prefix}-${String(max + 1).padStart(3, "0")}`;
  }, [investmentProjects, budgetedProjects, activeView]);

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div>
        <AppHeader
          user={user}
          projectCount={projects.length}
          syncing={syncing}
          lastSyncedAt={lastSyncedAt}
          presentationMode={presentationMode}
          onTogglePresentationMode={() => {
            void handleTogglePresentationMode();
          }}
          onExportBackup={() => {
            void handleExportBackup();
          }}
          onImportFile={(file) => void handleImportFile(file)}
          onOpenPasswordModal={() => setPasswordModalOpen(true)}
          onOpenUsersModal={
            user.role === "director" ? () => setUsersModalOpen(true) : undefined
          }
          onOpenAuditModal={
            user.role === "director" ? () => setAuditModalOpen(true) : undefined
          }
          onLogout={handleLogout}
        />

        <main
          className={`${
            presentationMode ? "max-w-[1640px]" : "max-w-[1440px]"
          } mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 transition-all`}
        >
          {feedback && (
            <div
              role="status"
              className={`glass-panel px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-bold ${
                feedback.type === "success"
                  ? "border-teal-400/60 bg-teal-50/90 text-teal-950"
                  : "border-rose-400/60 bg-rose-50/90 text-rose-950"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <input
            ref={emptyUploadRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = "";
            }}
          />

          {/* 1. Seleção Principal de Prioridade (1 a 3) */}
          <PrioritySelectorBar
            summaries={prioritySummariesForSelector}
            selectedPriorities={filters.priorities}
            activeView={activeView}
            onChangePriorities={(next) =>
              setFilters((prev) => ({ ...prev, priorities: next }))
            }
          />

          {/* 2. KPIs Consolidados (Card 3 = Card 1 + Card 2; ao selecionar o Card 3, o Card 4 soma os aprovados de ambos) */}
          <section
            aria-label="Indicadores Consolidados"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            <MetricCard
              title="Valor Proposto de Investimento"
              value={formatCurrency(
                activeView === "investment"
                  ? totalFilteredEstimated
                  : totalInvestmentAll
              )}
              icon={DollarSign}
              accentColor="cyan"
              onClick={() => handleSelectView("investment")}
              isActive={activeView === "investment"}
              actionHint={
                activeView === "investment"
                  ? "Em exibição"
                  : "Clique para abrir"
              }
              badge={{
                label:
                  activeView === "investment"
                    ? `${formatPercent(totalFilteredEstimated, totalInvestmentAll)} do plano proposto`
                    : `${investmentActiveCount} projetos ativos`,
                sentiment: "info",
              }}
              subtitle={
                activeView === "investment"
                  ? `Plano proposto: ${formatCurrency(totalInvestmentAll)}`
                  : "Clique para abrir valor proposto"
              }
            />

            <MetricCard
              title="Valor Contratado"
              value={formatCurrency(
                activeView === "budgeted"
                  ? totalFilteredEstimated
                  : totalBudgetedAll
              )}
              icon={Calculator}
              accentColor="amber"
              onClick={() => handleSelectView("budgeted")}
              isActive={activeView === "budgeted"}
              actionHint={
                activeView === "budgeted"
                  ? "Em exibição"
                  : "Clique para abrir"
              }
              badge={{
                label:
                  activeView === "budgeted"
                    ? totalBudgetedAll > 0
                      ? `${formatPercent(totalFilteredEstimated, totalBudgetedAll)} do total contratado`
                      : "Carteira aberta"
                    : budgetedActiveCount > 0
                      ? `${budgetedActiveCount} projetos contratados`
                      : "Aguardando carga",
                sentiment: budgetedActiveCount > 0 ? "positive" : "neutral",
              }}
              subtitle={
                activeView === "budgeted"
                  ? `Total contratado: ${formatCurrency(totalBudgetedAll)}`
                  : "Clique para acessar valor contratado"
              }
            />

            <MetricCard
              title="Total Proposto + Contratado"
              value={formatCurrency(totalProposedPlusContracted)}
              icon={BookmarkCheck}
              accentColor="violet"
              onClick={() => handleSelectView("combined")}
              isActive={activeView === "combined"}
              actionHint={
                activeView === "combined" ? "Em exibição" : "Clique para abrir"
              }
              badge={{
                label: `${proposedPlusContractedCount} projetos`,
                sentiment: proposedPlusContractedCount > 0 ? "info" : "neutral",
              }}
              subtitle={`Proposto: ${formatCompactCurrency(totalInvestmentAll)} • Contratado: ${formatCompactCurrency(totalBudgetedAll)}`}
            />

            <MetricCard
              title="Decisão & Aprovações"
              value={
                activeView === "combined"
                  ? formatCurrency(combinedApproval.approved)
                  : totalFilteredApproved > 0
                    ? formatCurrency(totalFilteredApproved)
                    : formatCurrency(approvedStatusSum)
              }
              icon={FolderCheck}
              accentColor="emerald"
              badge={{
                label: `Para aprovação: ${formatCompactCurrency(
                  activeView === "combined"
                    ? combinedApproval.forApproval
                    : forApprovalSum
                )}`,
                sentiment: "neutral",
              }}
              subtitle={
                activeView === "combined"
                  ? "Aprovados de Proposto + Contratado"
                  : totalFilteredApproved > 0
                    ? "Soma dos valores aprovados preenchidos"
                    : `Aprovados, em andamento ou concluídos: ${formatCompactCurrency(approvedStatusSum)}`
              }
            />
          </section>

          {projects.length === 0 ? (
            <section className="glass-panel p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#B45309] via-[#D97706] to-[#F59E0B] flex items-center justify-center text-white shadow-lg ring-2 ring-white/80">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[#081940]">
                  {activeView === "combined"
                    ? "Nenhum projeto proposto ou contratado ainda"
                    : activeView === "budgeted"
                      ? "Nenhum projeto contratado cadastrado ainda"
                      : "Nenhum investimento cadastrado no banco"}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[#4B5D82] leading-relaxed">
                  {activeView === "combined"
                    ? "Este card reúne os itens de Valor Proposto e Valor Contratado. Abra um dos dois para cadastrar ou importar projetos."
                    : activeView === "budgeted"
                      ? "Esta carteira é independente do Valor Proposto de Investimento. Cadastre projetos manualmente ou importe a planilha CSV / Backup JSON para popular os valores contratados."
                      : "Importe a planilha CSV ou um Backup JSON para popular o banco online do Supabase."}
                </p>
              </div>
              {canEdit && activeView !== "combined" && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setNewModalPrefill(null);
                      setNewModalOpen(true);
                    }}
                    className="glossy-pill glossy-pill-navy px-5 py-3 text-sm gap-2 min-h-[48px]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {activeView === "budgeted"
                        ? "Cadastrar Projeto Contratado"
                        : "Cadastrar Investimento"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => emptyUploadRef.current?.click()}
                    className="glossy-pill glossy-pill-blue px-5 py-3 text-sm gap-2 min-h-[48px]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Importar Planilha CSV ou Backup JSON</span>
                  </button>
                </div>
              )}
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#52658B]">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>Sincronização segura via PostgreSQL (Supabase).</span>
              </div>
            </section>
          ) : (
            <>
              {/* 3. Visualização Progressiva em Cascata */}
              <CascadeExplorer
                groups={cascadeGroups}
                groupMode={groupMode}
                onChangeGroupMode={setGroupMode}
                presentationMode={presentationMode}
                canEdit={canEdit}
                activeView={activeView}
                existingFactories={allKnownOptions.factories}
                existingAreas={allKnownOptions.areas}
                existingCategories={allKnownOptions.categories}
                excludedCount={excludedFilteredCount}
                onRestoreAllExcluded={() => {
                  void handleRestoreAllExcluded();
                }}
                onUpdateProject={(updated) => {
                  void handleUpdateProject(updated);
                }}
                onDeleteProject={(project) => {
                  void handleDeleteProject(project);
                }}
                onOpenNewProject={(prefill) => {
                  if (!canEdit || activeView === "combined") return;
                  if (prefill) {
                    setNewModalPrefill(prefill);
                  } else {
                    setNewModalPrefill({
                      factory: filters.factory || undefined,
                      area: filters.area || undefined,
                      category: filters.category || undefined,
                      priority:
                        filters.priorities.length === 1
                          ? filters.priorities[0]
                          : undefined,
                    });
                  }
                  setNewModalOpen(true);
                }}
              />

              {/* 4. Barra de Filtros Intuitivos */}
              <FilterToolbar
                filters={filters}
                options={filterOptions}
                totalCount={projects.length}
                filteredCount={filteredProjects.length}
                onChange={setFilters}
                onReset={() => setFilters(DEFAULT_FILTERS)}
              />

              {/* 5. Gráficos Executivos Clicáveis */}
              <ExecutiveCharts
                prioritySummaries={prioritySummariesFiltered}
                factorySummaries={factorySummaries}
                categorySummaries={categorySummaries}
                statusSummaries={statusSummaries}
                monthSummaries={monthSummaries}
                activePriorities={filters.priorities}
                activeFactory={filters.factory}
                activeCategory={filters.category}
                activeStatus={filters.status}
                activeMonth={filters.month}
                onTogglePriority={togglePriorityFilter}
                onToggleFactory={(factory) =>
                  setFilters((prev) => ({ ...prev, factory, area: "" }))
                }
                onToggleCategory={(category) =>
                  setFilters((prev) => ({ ...prev, category }))
                }
                onToggleStatus={(status) =>
                  setFilters((prev) => ({ ...prev, status }))
                }
                onToggleMonth={(month) =>
                  setFilters((prev) => ({ ...prev, month }))
                }
              />
            </>
          )}
        </main>
      </div>

      <AppFooter />

      {newModalOpen && canEdit && activeView !== "combined" && (
        <NewProjectModal
          portfolio={activeView}
          existingFactories={allKnownOptions.factories}
          existingAreas={allKnownOptions.areas}
          existingCategories={allKnownOptions.categories}
          nextSuggestedId={nextSuggestedId}
          prefill={newModalPrefill}
          onClose={() => {
            setNewModalOpen(false);
            setNewModalPrefill(null);
          }}
          onCreate={(proj) => {
            void handleCreateProject(proj);
          }}
        />
      )}

      <PasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
      />

      {user.role === "director" && (
        <>
          <UsersModal
            isOpen={usersModalOpen}
            currentUserId={user.userId}
            onClose={() => setUsersModalOpen(false)}
          />
          <AuditLogsModal
            isOpen={auditModalOpen}
            onClose={() => setAuditModalOpen(false)}
          />
        </>
      )}
    </div>
  );
}
