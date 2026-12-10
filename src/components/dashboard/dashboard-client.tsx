"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Factory,
  FileSpreadsheet,
  FolderCheck,
  Layers,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { SessionUser } from "@/types/auth";
import type {
  CascadeGroupMode,
  InvestmentFilters,
  InvestmentPriority,
  InvestmentProject,
} from "@/types/investment";
import {
  buildCascadeTree,
  DEFAULT_FILTERS,
  extractFilterOptions,
  filterInvestments,
  getEffectiveApprovedValue,
  getEffectiveEstimatedValue,
  summarizeByDimension,
  summarizeByMonth,
  summarizeByPriority,
} from "@/lib/investments/analytics";
import {
  decodeSpreadsheetBuffer,
  parseBackupJson,
  parseInvestmentsCsv,
} from "@/lib/investments/csv-parser";
import {
  clearLocalProjects,
  downloadBackupJson,
  loadLocalProjects,
  LocalStorageMeta,
  saveLocalProjects,
} from "@/lib/investments/storage";
import { formatCompactCurrency, formatCurrency, formatPercent } from "@/lib/formatters";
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

interface DashboardClientProps {
  user: SessionUser;
}

export function DashboardClient({ user }: DashboardClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<InvestmentProject[]>([]);
  const [storageMeta, setStorageMeta] = useState<LocalStorageMeta | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [filters, setFilters] = useState<InvestmentFilters>(DEFAULT_FILTERS);
  const [groupMode, setGroupMode] =
    useState<CascadeGroupMode>("priority_factory");
  // Abre em Modo Edição por padrão (toggle alterna para Modo Apresentação)
  const [presentationMode, setPresentationMode] = useState(false);
  const enteredFullscreenRef = useRef(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newModalPrefill, setNewModalPrefill] =
    useState<NewProjectPrefill | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const emptyUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const local = await loadLocalProjects();
      if (cancelled) return;

      if (local.projects && local.projects.length > 0) {
        setProjects(local.projects);
        setStorageMeta(local.meta);
        setHydrating(false);
        return;
      }

      // Se ainda não há dados no navegador deste PC, tenta carregar seed local (apenas em localhost)
      try {
        const res = await fetch("/api/local-seed", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            available?: boolean;
            projects?: InvestmentProject[];
          };
          if (
            !cancelled &&
            data.available &&
            Array.isArray(data.projects) &&
            data.projects.length > 0
          ) {
            const meta = saveLocalProjects(data.projects, "local-seed");
            setProjects(data.projects);
            setStorageMeta(meta);
          }
        }
      } catch {
        // Em deploy Vercel sem seed local, o usuário carrega via Backup JSON ou CSV
      } finally {
        if (!cancelled) setHydrating(false);
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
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
    }, 5000);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = decodeSpreadsheetBuffer(await file.arrayBuffer());
      let imported: InvestmentProject[];
      if (file.name.toLowerCase().endsWith(".csv")) {
        imported = parseInvestmentsCsv(text);
        if (imported.length === 0) {
          throw new Error("Nenhum projeto válido encontrado no arquivo CSV.");
        }
        const meta = saveLocalProjects(imported, "csv-import");
        setProjects(imported);
        setStorageMeta(meta);
        setFilters(DEFAULT_FILTERS);
        if (text.includes("\uFFFD")) {
          showToast(
            "error",
            `CSV carregado (${imported.length} projetos), porém o arquivo já continha caracteres '' corrompidos. Use o Backup JSON ou exporte novamente do Excel.`
          );
        } else {
          showToast(
            "success",
            `Planilha CSV carregada localmente (${imported.length} projetos).`
          );
        }
      } else {
        imported = parseBackupJson(text);
        const meta = saveLocalProjects(imported, "backup-json");
        setProjects(imported);
        setStorageMeta(meta);
        setFilters(DEFAULT_FILTERS);
        showToast(
          "success",
          `Backup JSON restaurado localmente (${imported.length} projetos).`
        );
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Não foi possível ler o arquivo selecionado."
      );
    }
  };

  const handleUpdateProject = (updated: InvestmentProject) => {
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.id === updated.id
          ? { ...updated, updatedAt: new Date().toISOString() }
          : p
      );
      const meta = saveLocalProjects(next, "manual-edit");
      setStorageMeta(meta);
      return next;
    });
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      const meta = saveLocalProjects(next, "manual-edit");
      setStorageMeta(meta);
      return next;
    });
    showToast("success", `Projeto ${id} removido do armazenamento local.`);
  };

  const handleCreateProject = (project: InvestmentProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      const next = exists
        ? prev.map((p) => (p.id === project.id ? project : p))
        : [project, ...prev];
      const meta = saveLocalProjects(next, "manual-edit");
      setStorageMeta(meta);
      return next;
    });
    showToast("success", `Projeto ${project.id} salvo localmente neste PC.`);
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

  // Resumo geral de prioridades (mantém base ou aplica demais filtros exceto prioridade, para seleção intuitiva)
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

  // Métricas Executivas (desconsidera itens marcados com checkbox fora dos totais)
  const totalAllPortfolio = useMemo(
    () => projects.reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0),
    [projects]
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
        .filter((p) => p.status === "Aprovado")
        .reduce((acc, p) => acc + getEffectiveEstimatedValue(p), 0),
    [filteredProjects]
  );
  const excludedFilteredCount = useMemo(
    () => filteredProjects.filter((p) => p.excludedFromTotals).length,
    [filteredProjects]
  );
  const activeFilteredCount = filteredProjects.length - excludedFilteredCount;
  const missingPriceCount = useMemo(
    () =>
      filteredProjects.filter(
        (p) => !p.excludedFromTotals && p.estimatedValue === 0
      ).length,
    [filteredProjects]
  );
  const topFactory = factorySummaries[0] ?? null;
  const avgTicket =
    activeFilteredCount > 0 ? totalFilteredEstimated / activeFilteredCount : 0;

  const hasCorruptedEncoding = useMemo(
    () =>
      projects.some((p) =>
        `${p.title} ${p.justification} ${p.notes} ${p.areaNormalized} ${p.category} ${p.owner}`.includes(
          "\uFFFD"
        )
      ),
    [projects]
  );

  const handleClearLocalCache = () => {
    clearLocalProjects();
    setProjects([]);
    setStorageMeta(null);
    setFilters(DEFAULT_FILTERS);
    showToast(
      "success",
      "Cache local limpo. Carregue o arquivo investimentos-2027-inicial.json ou seu CSV atualizado."
    );
  };

  const handleRestoreAllExcluded = () => {
    setProjects((prev) => {
      const next = prev.map((p) =>
        p.excludedFromTotals ? { ...p, excludedFromTotals: false } : p
      );
      const meta = saveLocalProjects(next, "manual-edit");
      setStorageMeta(meta);
      return next;
    });
    showToast("success", "Todos os itens voltaram a ser contabilizados nos totais.");
  };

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
    const nums = projects
      .map((p) => {
        const m = p.id.match(/INV-(\d+)/i);
        return m ? Number(m[1]) : 0;
      })
      .filter((n) => Number.isFinite(n));
    const max = nums.length > 0 ? Math.max(...nums) : 108;
    return `INV-${String(max + 1).padStart(3, "0")}`;
  }, [projects]);

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <div>
        <AppHeader
          username={user.username}
          projectCount={projects.length}
          storageMeta={storageMeta}
          presentationMode={presentationMode}
          onTogglePresentationMode={() => {
            void handleTogglePresentationMode();
          }}
          onExportBackup={() => {
            downloadBackupJson(projects);
            showToast("success", "Arquivo Backup JSON gerado e baixado no seu PC.");
          }}
          onImportFile={(file) => void handleImportFile(file)}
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

          {hasCorruptedEncoding && (
            <div
              role="alert"
              className="glass-panel px-4 py-3.5 border-amber-400/75 bg-amber-50/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs font-semibold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Os dados salvos anteriormente no navegador ainda possuem caracteres
                  corrompidos (&#65533;). Clique em <strong>Reimportar Arquivo</strong>{" "}
                  com o arquivo <code>investimentos-2027-inicial.json</code> (ou CSV
                  original do Excel) ou limpe o cache local.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => emptyUploadRef.current?.click()}
                  className="glossy-pill glossy-pill-amber px-3.5 py-2 text-xs gap-1.5 min-h-[38px]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Reimportar Arquivo</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearLocalCache}
                  className="glossy-pill glossy-pill-white px-3.5 py-2 text-xs min-h-[38px]"
                >
                  Limpar Cache Local
                </button>
              </div>
            </div>
          )}

          {hydrating ? (
            <div className="glass-panel p-10 text-center space-y-2">
              <p className="font-heading font-extrabold text-base text-[#081940]">
                Carregando base local de investimentos...
              </p>
              <p className="text-xs font-semibold text-[#4B5D82]">
                Verificando dados salvos no navegador deste computador.
              </p>
            </div>
          ) : projects.length === 0 ? (
            /* Tela inicial quando acessado pela 1ª vez em um PC novo / Vercel sem base carregada */
            <section className="glass-panel p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#0F2B7B] via-[#2563EB] to-[#00D2FF] flex items-center justify-center text-white shadow-lg ring-2 ring-white/80">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[#081940]">
                  Nenhuma base carregada neste computador
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-[#4B5D82] leading-relaxed">
                  Por segurança, esta aplicação não armazena a planilha sigilosa em
                  servidores ou bancos externos. Carregue seu arquivo{" "}
                  <strong className="text-[#081940]">Backup JSON</strong> ou a{" "}
                  <strong className="text-[#081940]">Planilha CSV</strong> para
                  salvar tudo localmente neste navegador.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => emptyUploadRef.current?.click()}
                  className="glossy-pill glossy-pill-blue px-6 py-3 text-sm gap-2 min-h-[48px]"
                >
                  <Upload className="w-4 h-4" />
                  <span>Carregar Backup JSON ou Planilha CSV</span>
                </button>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#52658B]">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                <span>Os dados permanecem exclusivamente neste PC após o carregamento.</span>
              </div>
            </section>
          ) : (
            <>
              {/* 1. Seleção Principal de Prioridade (1 a 5) */}
              <PrioritySelectorBar
                summaries={prioritySummariesForSelector}
                selectedPriorities={filters.priorities}
                onChangePriorities={(next) =>
                  setFilters((prev) => ({ ...prev, priorities: next }))
                }
              />

              {/* 2. KPIs Consolidados */}
              <section
                aria-label="Indicadores Consolidados"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
              >
                <MetricCard
                  title="Valor Estimado (Recorte)"
                  value={formatCurrency(totalFilteredEstimated)}
                  icon={DollarSign}
                  accentColor="cyan"
                  badge={{
                    label: `${formatPercent(totalFilteredEstimated, totalAllPortfolio)} do plano total`,
                    sentiment: "info",
                  }}
                  subtitle={`Plano completo: ${formatCurrency(totalAllPortfolio)}`}
                />

                <MetricCard
                  title="Projetos Selecionados"
                  value={`${activeFilteredCount} projetos`}
                  icon={Layers}
                  accentColor="violet"
                  badge={{
                    label:
                      excludedFilteredCount > 0
                        ? `${excludedFilteredCount} fora dos totais`
                        : missingPriceCount > 0
                          ? `${missingPriceCount} sem valor estimado`
                          : "100% orçados",
                    sentiment:
                      excludedFilteredCount > 0 || missingPriceCount > 0
                        ? "negative"
                        : "positive",
                  }}
                  subtitle={`Ticket médio: ${formatCompactCurrency(avgTicket)} / projeto`}
                />

                <MetricCard
                  title="Decisão & Aprovações"
                  value={
                    totalFilteredApproved > 0
                      ? formatCurrency(totalFilteredApproved)
                      : formatCurrency(approvedStatusSum)
                  }
                  icon={FolderCheck}
                  accentColor="emerald"
                  badge={{
                    label: `Para aprovação: ${formatCompactCurrency(forApprovalSum)}`,
                    sentiment: "neutral",
                  }}
                  subtitle={
                    totalFilteredApproved > 0
                      ? "Soma dos valores aprovados preenchidos"
                      : `Já marcados como Aprovado: ${formatCompactCurrency(approvedStatusSum)}`
                  }
                />

                <MetricCard
                  title="Maior Concentração"
                  value={topFactory ? topFactory.label : "—"}
                  icon={Factory}
                  accentColor="amber"
                  badge={{
                    label: topFactory
                      ? `${topFactory.count} proj. • ${formatPercent(
                          topFactory.estimatedTotal,
                          totalFilteredEstimated
                        )}`
                      : "Sem dados",
                    sentiment: "neutral",
                  }}
                  subtitle={
                    topFactory
                      ? `${formatCurrency(topFactory.estimatedTotal)} no recorte`
                      : undefined
                  }
                />
              </section>

              {/* 3. Visualização Progressiva em Cascata (logo após os quadros de KPI) */}
              <CascadeExplorer
                groups={cascadeGroups}
                groupMode={groupMode}
                onChangeGroupMode={setGroupMode}
                presentationMode={presentationMode}
                excludedCount={excludedFilteredCount}
                onRestoreAllExcluded={handleRestoreAllExcluded}
                onUpdateProject={handleUpdateProject}
                onDeleteProject={handleDeleteProject}
                onOpenNewProject={(prefill) => {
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

      {newModalOpen && (
        <NewProjectModal
          existingFactories={filterOptions.factories}
          existingAreas={filterOptions.areas}
          existingCategories={filterOptions.categories}
          nextSuggestedId={nextSuggestedId}
          prefill={newModalPrefill}
          onClose={() => {
            setNewModalOpen(false);
            setNewModalPrefill(null);
          }}
          onCreate={handleCreateProject}
        />
      )}
    </div>
  );
}
