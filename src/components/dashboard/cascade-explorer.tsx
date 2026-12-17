"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileWarning,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type {
  CascadeGroupMode,
  CascadeProjectGroup,
  DashboardView,
  InvestmentPriority,
  InvestmentStatus,
  PortfolioKind,
  PortfolioProject,
} from "@/types/investment";
import {
  PRIORITY_META,
  STATUS_ORDER,
} from "@/lib/investments/analytics";
import {
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
  MONTHS_ORDER,
  normalizeAreaLabel,
} from "@/lib/formatters";
import { parseCurrencyCell } from "@/lib/investments/csv-parser";
import type { NewProjectPrefill } from "@/components/dashboard/new-project-modal";
import { cn } from "@/lib/utils";

interface CascadeExplorerProps {
  groups: CascadeProjectGroup<PortfolioProject>[];
  groupMode: CascadeGroupMode;
  onChangeGroupMode: (mode: CascadeGroupMode) => void;
  presentationMode: boolean;
  canEdit: boolean;
  activeView?: DashboardView;
  existingFactories?: string[];
  existingAreas?: string[];
  existingCategories?: string[];
  excludedCount: number;
  onRestoreAllExcluded: () => void;
  onUpdateProject: (updated: PortfolioProject) => void;
  onDeleteProject: (project: PortfolioProject) => void;
  onOpenNewProject: (prefill?: NewProjectPrefill) => void;
}

const STATUS_BADGE_STYLES: Record<InvestmentStatus, string> = {
  "Concluído": "bg-emerald-600/15 text-emerald-950 border-emerald-500/50",
  "Em andamento": "bg-violet-500/15 text-violet-950 border-violet-400/50",
  Aprovado: "bg-teal-500/15 text-teal-900 border-teal-400/50",
  "Para aprovação": "bg-blue-600/12 text-blue-950 border-blue-500/35",
  "Em cotação": "bg-amber-500/15 text-amber-950 border-amber-400/50",
  "Em estudo": "bg-slate-200/80 text-slate-800 border-slate-300",
};

const PORTFOLIO_BADGES: Record<
  PortfolioKind,
  { label: string; title: string; className: string }
> = {
  investment: {
    label: "Proposto",
    title: "Item do card Valor Proposto de Investimento",
    className: "bg-blue-600/12 text-blue-950 border-blue-500/35",
  },
  budgeted: {
    label: "Contratado",
    title: "Item do card Valor Contratado",
    className: "bg-amber-500/15 text-amber-950 border-amber-400/50",
  },
};

function NumericMoneyInput({
  label,
  value,
  onCommit,
  placeholder = "0",
}: {
  label: string;
  value: number | null;
  onCommit: (next: number | null) => void;
  placeholder?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayValue = focused
    ? draft
    : value !== null && value !== undefined
      ? value.toLocaleString("pt-BR")
      : "";

  return (
    <label className="block">
      <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
        {label}
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={displayValue}
        placeholder={placeholder}
        onFocus={() => {
          setFocused(true);
          setDraft(value !== null && value !== undefined ? String(value) : "");
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          setFocused(false);
          const trimmed = draft.trim();
          if (!trimmed) {
            onCommit(null);
            return;
          }
          const parsed = parseCurrencyCell(trimmed);
          if (parsed !== null && parsed >= 0) {
            onCommit(parsed);
          }
        }}
        className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] tabular-nums min-h-[40px]"
      />
    </label>
  );
}

export function CascadeExplorer({
  groups,
  groupMode,
  onChangeGroupMode,
  presentationMode,
  canEdit,
  activeView = "investment",
  existingFactories = [],
  existingAreas = [],
  existingCategories = [],
  excludedCount,
  onRestoreAllExcluded,
  onUpdateProject,
  onDeleteProject,
  onOpenNewProject,
}: CascadeExplorerProps) {
  const effectiveReadOnly = presentationMode || !canEdit;
  // No Card 3 os itens das duas carteiras aparecem juntos: novos projetos são criados nos Cards 1 e 2
  const isCombinedView = activeView === "combined";
  const canCreate = !effectiveReadOnly && !isCombinedView;
  const itemNoun =
    activeView === "budgeted" ? "Projeto Contratado" : "Investimento";
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [expandedSubgroups, setExpandedSubgroups] = useState<Set<string>>(
    new Set()
  );
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set()
  );
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const toggleSet = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    const gIds = new Set(groups.map((g) => g.id));
    const sIds = new Set(groups.flatMap((g) => g.subgroups.map((s) => s.id)));
    setExpandedGroups(gIds);
    setExpandedSubgroups(sIds);
  };

  const collapseAll = () => {
    setExpandedGroups(new Set());
    setExpandedSubgroups(new Set());
    setExpandedProjects(new Set());
  };

  const totalFiltered = groups.reduce((acc, g) => acc + g.estimatedTotal, 0);

  return (
    <section
      aria-label="Consolidação em Cascata dos Projetos"
      className="glass-panel p-4 sm:p-6 space-y-4"
    >
      {/* Barra Superior da Cascata */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200/75">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#07163E] via-[#0F2B7B] to-[#1D4ED8] flex items-center justify-center text-white shadow-[0_10px_22px_-6px_rgba(7,22,62,0.45)] ring-2 ring-white/80 shrink-0">
            <Layers className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <h2 className="font-heading font-extrabold text-base sm:text-lg text-[#081940]">
              Exploração em Cascata
            </h2>
            <p className="text-xs text-[#4B5D82] font-semibold">
              Inicia recolhido para visão limpa. Clique no grupo para abrir subgrupos, projetos e detalhes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Modo de Agrupamento */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Agrupamento da cascata"
          >
            <button
              type="button"
              onClick={() => {
                onChangeGroupMode("priority_factory");
                collapseAll();
              }}
              className={cn(
                "glossy-pill px-3 py-1.5 text-xs min-h-[38px]",
                groupMode === "priority_factory"
                  ? "glossy-pill-navy"
                  : "glossy-pill-white"
              )}
            >
              Prioridade → Fábrica
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeGroupMode("factory_area");
                collapseAll();
              }}
              className={cn(
                "glossy-pill px-3 py-1.5 text-xs min-h-[38px]",
                groupMode === "factory_area"
                  ? "glossy-pill-navy"
                  : "glossy-pill-white"
              )}
            >
              Fábrica → Área
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeGroupMode("category_factory");
                collapseAll();
              }}
              className={cn(
                "glossy-pill px-3 py-1.5 text-xs min-h-[38px]",
                groupMode === "category_factory"
                  ? "glossy-pill-navy"
                  : "glossy-pill-white"
              )}
            >
              Categoria → Fábrica
            </button>
          </div>

          <button
            type="button"
            onClick={expandAll}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs gap-1 min-h-[38px]"
            title="Expandir grupos e subgrupos"
          >
            <ChevronsUpDown className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Expandir</span>
          </button>

          <button
            type="button"
            onClick={collapseAll}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs gap-1 min-h-[38px]"
            title="Recolher toda a cascata"
          >
            <ChevronsDownUp className="w-3.5 h-3.5 text-[#4B5D82]" />
            <span>Recolher</span>
          </button>

          {excludedCount > 0 && canEdit && (
            <button
              type="button"
              onClick={onRestoreAllExcluded}
              className="glossy-pill glossy-pill-red px-3 py-1.5 text-xs gap-1 min-h-[38px]"
              title="Reativar todos os itens marcados fora dos totais"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reativar ({excludedCount})</span>
            </button>
          )}

          {canCreate && (
            <button
              type="button"
              onClick={() => onOpenNewProject()}
              className="glossy-pill glossy-pill-blue px-3.5 py-1.5 text-xs gap-1.5 min-h-[38px]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo {itemNoun}</span>
            </button>
          )}
        </div>
      </div>

      {/* Lista de Grupos Nível 1 */}
      {groups.length === 0 ? (
        <div className="glass-cell rounded-2xl p-8 text-center space-y-2">
          <p className="font-heading font-bold text-sm text-[#081940]">
            Nenhum projeto corresponde aos filtros selecionados.
          </p>
          <p className="text-xs font-semibold text-[#4B5D82]">
            Ajuste as prioridades ou limpe os filtros acima para visualizar os investimentos.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => {
            const isGroupOpen = expandedGroups.has(group.id);
            const prioNum =
              groupMode === "priority_factory"
                ? (Number(group.key.replace("P", "")) as InvestmentPriority)
                : null;
            const prioBarColor = prioNum
              ? PRIORITY_META[prioNum].barColor
              : "#2563EB";

            return (
              <div
                key={group.id}
                className="rounded-2xl border border-white/85 bg-white/55 backdrop-blur-md shadow-sm overflow-hidden transition-all"
              >
                {/* Cabeçalho Nível 1 */}
                <button
                  type="button"
                  onClick={() => toggleSet(setExpandedGroups, group.id)}
                  aria-expanded={isGroupOpen}
                  className={cn(
                    "w-full text-left p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors cursor-pointer",
                    isGroupOpen
                      ? "bg-gradient-to-r from-[#07163E] via-[#0F2B7B] to-[#1E40AF] text-white"
                      : "hover:bg-white/75 text-[#081940]"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                        isGroupOpen
                          ? "bg-white/15 text-white"
                          : "bg-slate-200/75 text-[#081940]"
                      )}
                    >
                      {isGroupOpen ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: prioBarColor }}
                        />
                        <span className="font-heading font-extrabold text-sm sm:text-base truncate">
                          {group.label}
                        </span>
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums",
                            isGroupOpen
                              ? "bg-white/15 text-cyan-100"
                              : "bg-blue-600/10 text-[#1D4ED8]"
                          )}
                        >
                          {group.count} projetos • {group.subgroups.length} subgrupos
                        </span>
                      </div>

                      {/* Resumo de status */}
                      <div
                        className={cn(
                          "mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold",
                          isGroupOpen ? "text-blue-100" : "text-[#4B5D82]"
                        )}
                      >
                        {group.statusBreakdown.concluido > 0 && (
                          <span>Concluído: {group.statusBreakdown.concluido}</span>
                        )}
                        {group.statusBreakdown.emAndamento > 0 && (
                          <span>
                            Em andamento: {group.statusBreakdown.emAndamento}
                          </span>
                        )}
                        {group.statusBreakdown.aprovado > 0 && (
                          <span>Aprovado: {group.statusBreakdown.aprovado}</span>
                        )}
                        {group.statusBreakdown.paraAprovacao > 0 && (
                          <span>
                            Para aprovação: {group.statusBreakdown.paraAprovacao}
                          </span>
                        )}
                        {group.statusBreakdown.emCotacao > 0 && (
                          <span>Em cotação: {group.statusBreakdown.emCotacao}</span>
                        )}
                        {group.statusBreakdown.emEstudo > 0 && (
                          <span>Em estudo: {group.statusBreakdown.emEstudo}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Valores Consolidados Nível 1 */}
                  <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pl-11 md:pl-0">
                    {group.approvedTotal > 0 && (
                      <div className="text-right">
                        <span
                          className={cn(
                            "block text-[10px] uppercase tracking-wider font-bold",
                            isGroupOpen ? "text-teal-200" : "text-teal-800"
                          )}
                        >
                          Aprovado
                        </span>
                        <span className="font-heading font-extrabold text-sm tabular-nums">
                          {formatCurrency(group.approvedTotal)}
                        </span>
                      </div>
                    )}

                    <div className="text-right">
                      <span
                        className={cn(
                          "block text-[10px] uppercase tracking-wider font-bold",
                          isGroupOpen ? "text-blue-200" : "text-[#4B5D82]"
                        )}
                      >
                        Estimado ({formatPercent(group.estimatedTotal, totalFiltered)})
                      </span>
                      <span className="font-heading font-extrabold text-base sm:text-lg tabular-nums">
                        {formatCurrency(group.estimatedTotal)}
                      </span>
                    </div>
                  </div>
                </button>

                {/* Subgrupos Nível 2 */}
                {isGroupOpen && (
                  <div className="p-3 sm:p-4 space-y-2.5 bg-slate-50/60">
                    {group.subgroups.map((sub) => {
                      const isSubOpen = expandedSubgroups.has(sub.id);

                      return (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-slate-200/85 bg-white/85 overflow-hidden shadow-2xs"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSet(setExpandedSubgroups, sub.id)}
                            aria-expanded={isSubOpen}
                            className="w-full text-left px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-blue-50/50 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isSubOpen ? (
                                <ChevronDown className="w-4 h-4 text-[#2563EB] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-[#4B5D82] shrink-0" />
                              )}
                              <span className="font-heading font-extrabold text-sm text-[#081940] truncate">
                                {sub.label}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-[#4B5D82] tabular-nums shrink-0">
                                {sub.count} {sub.count === 1 ? "item" : "itens"}
                              </span>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 pl-6 sm:pl-0">
                              <div className="hidden sm:block w-24 h-2 rounded-full bg-slate-200 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#00A8E8]"
                                  style={{
                                    width: `${Math.max(sub.sharePct, 4)}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs font-bold text-[#4B5D82] tabular-nums">
                                {formatPercent(sub.estimatedTotal, group.estimatedTotal)}
                              </span>
                              <span className="font-heading font-extrabold text-sm text-[#081940] tabular-nums">
                                {formatCurrency(sub.estimatedTotal)}
                              </span>
                            </div>
                          </button>

                          {/* Lista de Projetos Nível 3 */}
                          {isSubOpen && (
                            <div className="border-t border-slate-200/75 divide-y divide-slate-200/60">
                              {sub.projects.map((proj) => {
                                // O mesmo código pode existir nas duas carteiras
                                const projKey = `${proj.portfolio}:${proj.id}`;
                                const portfolioBadge =
                                  PORTFOLIO_BADGES[proj.portfolio];
                                const isProjOpen = expandedProjects.has(projKey);
                                const isExcluded = Boolean(proj.excludedFromTotals);
                                const prioMeta = PRIORITY_META[proj.priority];
                                const hasNotes = Boolean(proj.notes);
                                const missingValue = proj.estimatedValue === 0;

                                return (
                                  <div
                                    key={projKey}
                                    className={cn(
                                      "transition-colors",
                                      isExcluded
                                        ? "bg-rose-50/90 border-l-4 border-l-rose-500"
                                        : "bg-white/75"
                                    )}
                                  >
                                    {/* Linha Resumida Nível 3 com Checkbox de Exclusão */}
                                    <div
                                      className={cn(
                                        "flex items-stretch transition-colors",
                                        isExcluded
                                          ? "hover:bg-rose-100/75"
                                          : "hover:bg-sky-50/60"
                                      )}
                                    >
                                      <label
                                        className={cn(
                                          "flex items-center justify-center pl-3.5 pr-1.5 py-2.5 shrink-0",
                                          canEdit ? "cursor-pointer" : "opacity-60 cursor-not-allowed"
                                        )}
                                        title={
                                          !canEdit
                                            ? "Perfil somente leitura"
                                            : isExcluded
                                              ? "Desmarcar para contabilizar novamente nos totais"
                                              : "Marcar para mudar a cor da linha e não contabilizar nos totais"
                                        }
                                      >
                                        <input
                                          type="checkbox"
                                          disabled={!canEdit}
                                          checked={isExcluded}
                                          onChange={(e) =>
                                            onUpdateProject({
                                              ...proj,
                                              excludedFromTotals:
                                                e.target.checked,
                                            })
                                          }
                                          aria-label={`Desconsiderar ${proj.id} dos totais`}
                                          className="w-4 h-4 rounded accent-rose-600 cursor-pointer disabled:cursor-not-allowed"
                                        />
                                      </label>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleSet(setExpandedProjects, projKey)
                                        }
                                        aria-expanded={isProjOpen}
                                        className="flex-1 text-left pr-3.5 pl-1.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 cursor-pointer min-w-0"
                                      >
                                        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                                          {isProjOpen ? (
                                            <ChevronDown className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0" />
                                          ) : (
                                            <ChevronRight className="w-4 h-4 text-[#4B5D82] shrink-0 mt-0.5 sm:mt-0" />
                                          )}

                                          <span
                                            className={cn(
                                              "font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0",
                                              isExcluded
                                                ? "bg-rose-100 text-rose-900 border-rose-300"
                                                : "bg-slate-100 text-[#081940] border-slate-200"
                                            )}
                                          >
                                            {proj.id}
                                          </span>

                                          {isCombinedView && (
                                            <span
                                              className={cn(
                                                "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0",
                                                portfolioBadge.className
                                              )}
                                              title={portfolioBadge.title}
                                            >
                                              {portfolioBadge.label}
                                            </span>
                                          )}

                                          <span
                                            className={cn(
                                              "font-semibold text-xs sm:text-sm line-clamp-2 sm:line-clamp-1",
                                              isExcluded
                                                ? "line-through text-rose-900/70"
                                                : "text-[#081940]"
                                            )}
                                          >
                                            {proj.title}
                                          </span>

                                          {proj.isPe && (
                                            <span
                                              className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-600/15 text-indigo-900 border border-indigo-400/50 shrink-0"
                                              title="Projeto de Investimento PE: o valor não entra nos totais"
                                            >
                                              PE • não soma
                                            </span>
                                          )}

                                          {isExcluded && (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-600/15 text-rose-900 border border-rose-400/50 shrink-0">
                                              Fora dos totais
                                            </span>
                                          )}

                                          {hasNotes && (
                                            <span
                                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-900 border border-amber-400/50 shrink-0"
                                              title={proj.notes}
                                            >
                                              <FileWarning className="w-3 h-3" />
                                              Obs.
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 pl-6 lg:pl-0 shrink-0">
                                          <span
                                            className={cn(
                                              "px-2 py-0.5 rounded-full text-[11px] font-bold border",
                                              prioMeta.badgeBg,
                                              prioMeta.badgeText,
                                              prioMeta.badgeBorder
                                            )}
                                          >
                                            P{proj.priority}
                                          </span>

                                          <span
                                            className={cn(
                                              "px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                                              STATUS_BADGE_STYLES[proj.status]
                                            )}
                                          >
                                            {proj.status}
                                          </span>

                                          <span className="text-[11px] font-semibold text-[#4B5D82] min-w-[66px] text-right">
                                            {proj.forecastMonth
                                              ? proj.forecastMonth.slice(0, 3)
                                              : "A definir"}
                                          </span>

                                          <span
                                            className={cn(
                                              "font-heading font-extrabold text-xs sm:text-sm tabular-nums min-w-[110px] text-right",
                                              isExcluded
                                                ? "line-through text-rose-700/75"
                                                : missingValue
                                                  ? "text-amber-700"
                                                  : "text-[#081940]"
                                            )}
                                          >
                                            {missingValue
                                              ? "Sem valor"
                                              : formatCurrency(proj.estimatedValue)}
                                          </span>

                                          {proj.approvedValue !== null && (
                                            <span
                                              className={cn(
                                                "px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums",
                                                isExcluded
                                                  ? "line-through bg-rose-100 text-rose-800"
                                                  : "bg-teal-500/15 text-teal-900"
                                              )}
                                            >
                                              Aprov.:{" "}
                                              {formatCompactCurrency(
                                                proj.approvedValue
                                              )}
                                            </span>
                                          )}
                                        </div>
                                      </button>
                                    </div>

                                    {/* Detalhes & Edição Inline Nível 4 */}
                                    {isProjOpen && (
                                      <div className="px-4 py-4 bg-gradient-to-b from-slate-50/90 to-blue-50/40 border-t border-slate-200/70 space-y-4">
                                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                          <div className="lg:col-span-2 space-y-2.5">
                                            <div>
                                              <span className="text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82]">
                                                Justificativa e Benefício Esperado
                                              </span>
                                              <p className="mt-1 text-xs sm:text-sm font-medium text-[#081940] leading-relaxed bg-white/85 rounded-xl p-3 border border-slate-200/80">
                                                {proj.justification ||
                                                  "Sem justificativa registrada."}
                                              </p>
                                            </div>

                                            <div className="flex flex-wrap gap-2 text-xs">
                                              <span className="glass-cell px-2.5 py-1 rounded-lg font-semibold text-[#081940]">
                                                Fábrica: <strong>{proj.factory}</strong>
                                              </span>
                                              <span className="glass-cell px-2.5 py-1 rounded-lg font-semibold text-[#081940]">
                                                Área:{" "}
                                                <strong>{proj.areaNormalized}</strong>
                                              </span>
                                              <span className="glass-cell px-2.5 py-1 rounded-lg font-semibold text-[#081940]">
                                                Categoria:{" "}
                                                <strong>{proj.category}</strong>
                                              </span>
                                              {proj.updatedByName && (
                                                <span className="glass-cell px-2.5 py-1 rounded-lg font-semibold text-[#4B5D82]">
                                                  Última edição:{" "}
                                                  <strong className="text-[#081940]">
                                                    {proj.updatedByName}
                                                  </strong>
                                                  {proj.updatedAt
                                                    ? ` • ${new Date(proj.updatedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
                                                    : ""}
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          {/* Alerta ou Resumo Financeiro */}
                                          <div className="space-y-2">
                                            {proj.notes && (
                                              <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950 font-semibold flex items-start gap-2">
                                                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                                                <div>
                                                  <span className="block text-[10px] uppercase font-extrabold tracking-wider text-amber-800">
                                                    Observação / Decisão
                                                  </span>
                                                  {proj.notes}
                                                </div>
                                              </div>
                                            )}

                                            {effectiveReadOnly && (
                                              <div className="glass-cell rounded-xl p-3 space-y-1.5 text-xs">
                                                <div className="flex justify-between">
                                                  <span className="text-[#4B5D82] font-semibold">
                                                    Responsável:
                                                  </span>
                                                  <strong className="text-[#081940]">
                                                    {proj.owner || "Não informado"}
                                                  </strong>
                                                </div>
                                                <div className="flex justify-between">
                                                  <span className="text-[#4B5D82] font-semibold">
                                                    Projeto PE:
                                                  </span>
                                                  <strong className="text-[#081940]">
                                                    {proj.isPe ? "Sim" : "Não"}
                                                  </strong>
                                                </div>
                                                <div className="flex justify-between">
                                                  <span className="text-[#4B5D82] font-semibold">
                                                    Projeto Lançado:
                                                  </span>
                                                  <strong className="text-[#081940]">
                                                    {proj.launched ? "Sim" : "Não"}
                                                  </strong>
                                                </div>
                                                <div className="flex justify-between">
                                                  <span className="text-[#4B5D82] font-semibold">
                                                    Valor Estimado:
                                                  </span>
                                                  <strong className="text-[#081940] tabular-nums">
                                                    {formatCurrency(
                                                      proj.estimatedValue
                                                    )}
                                                  </strong>
                                                </div>
                                                <div className="flex justify-between">
                                                  <span className="text-[#4B5D82] font-semibold">
                                                    Valor Aprovado:
                                                  </span>
                                                  <strong className="text-teal-800 tabular-nums">
                                                    {proj.approvedValue !== null
                                                      ? formatCurrency(
                                                          proj.approvedValue
                                                        )
                                                      : "Pendente"}
                                                  </strong>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        </div>

                                        {/* Painel de Edição Online (aberto por padrão no Modo Edição) */}
                                        {!effectiveReadOnly && (
                                          <div className="rounded-2xl border border-blue-200/80 bg-white/90 p-3.5 sm:p-4 space-y-3">
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-extrabold text-[#1D4ED8]">
                                                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                                                Edição Direta (salvamento automático no Supabase)
                                              </span>

                                              {confirmDeleteKey === projKey ? (
                                                <div className="flex items-center gap-1.5">
                                                  <span className="text-[11px] font-bold text-rose-800">
                                                    Confirmar exclusão?
                                                  </span>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      onDeleteProject(proj);
                                                      setConfirmDeleteKey(null);
                                                    }}
                                                    className="glossy-pill glossy-pill-red px-2.5 py-1 text-[11px] min-h-[32px]"
                                                  >
                                                    Excluir
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setConfirmDeleteKey(null)
                                                    }
                                                    className="glossy-pill glossy-pill-white px-2.5 py-1 text-[11px] min-h-[32px]"
                                                  >
                                                    Cancelar
                                                  </button>
                                                </div>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setConfirmDeleteKey(projKey)
                                                  }
                                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 px-2 py-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                  Remover
                                                </button>
                                              )}
                                            </div>

                                            {/* Título e Classificação (editáveis inline) */}
                                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                                              <label className="block lg:col-span-6">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Título do Projeto ({proj.id})
                                                </span>
                                                <input
                                                  key={`${proj.id}-title-${proj.title}`}
                                                  type="text"
                                                  defaultValue={proj.title}
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                      e.currentTarget.blur();
                                                    }
                                                  }}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim();
                                                    if (
                                                      val &&
                                                      val !== proj.title
                                                    ) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        title: val,
                                                      });
                                                    } else if (!val) {
                                                      e.target.value =
                                                        proj.title;
                                                    }
                                                  }}
                                                  placeholder="Nome / título do investimento"
                                                  className="glass-input w-full px-3 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                />
                                              </label>

                                              <label className="block lg:col-span-2">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Fábrica
                                                </span>
                                                <input
                                                  key={`${proj.id}-factory-${proj.factory}`}
                                                  type="text"
                                                  list="cascade-factories-list"
                                                  defaultValue={proj.factory}
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                      e.currentTarget.blur();
                                                    }
                                                  }}
                                                  onBlur={(e) => {
                                                    const val = e.target.value
                                                      .trim()
                                                      .toUpperCase();
                                                    if (
                                                      val &&
                                                      val !== proj.factory
                                                    ) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        factory: val,
                                                      });
                                                    } else if (!val) {
                                                      e.target.value =
                                                        proj.factory;
                                                    }
                                                  }}
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                />
                                              </label>

                                              <label className="block lg:col-span-2">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Unidade / Área
                                                </span>
                                                <input
                                                  key={`${proj.id}-area-${proj.areaNormalized}`}
                                                  type="text"
                                                  list="cascade-areas-list"
                                                  defaultValue={
                                                    proj.areaOriginal ||
                                                    proj.areaNormalized
                                                  }
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                      e.currentTarget.blur();
                                                    }
                                                  }}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim();
                                                    const nextNorm =
                                                      normalizeAreaLabel(val);
                                                    if (
                                                      val !==
                                                        proj.areaOriginal ||
                                                      nextNorm !==
                                                        proj.areaNormalized
                                                    ) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        areaOriginal: val,
                                                        areaNormalized: nextNorm,
                                                      });
                                                    }
                                                  }}
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                />
                                              </label>

                                              <label className="block lg:col-span-2">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Categoria
                                                </span>
                                                <input
                                                  key={`${proj.id}-cat-${proj.category}`}
                                                  type="text"
                                                  list="cascade-categories-list"
                                                  defaultValue={proj.category}
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                      e.currentTarget.blur();
                                                    }
                                                  }}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim() ||
                                                      "Outros";
                                                    if (val !== proj.category) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        category: val,
                                                      });
                                                    }
                                                  }}
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                />
                                              </label>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Prioridade (1–3)
                                                </span>
                                                <select
                                                  value={proj.priority}
                                                  onChange={(e) =>
                                                    onUpdateProject({
                                                      ...proj,
                                                      priority: Number(
                                                        e.target.value
                                                      ) as InvestmentPriority,
                                                    })
                                                  }
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                >
                                                  {[1, 2, 3].map((p) => (
                                                    <option key={p} value={p}>
                                                      {
                                                        PRIORITY_META[
                                                          p as InvestmentPriority
                                                        ].label
                                                      }
                                                    </option>
                                                  ))}
                                                </select>
                                              </label>

                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Status
                                                </span>
                                                <select
                                                  value={proj.status}
                                                  onChange={(e) =>
                                                    onUpdateProject({
                                                      ...proj,
                                                      status: e.target
                                                        .value as InvestmentStatus,
                                                    })
                                                  }
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                >
                                                  {STATUS_ORDER.map((s) => (
                                                    <option key={s} value={s}>
                                                      {s}
                                                    </option>
                                                  ))}
                                                </select>
                                              </label>

                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Previsão (Mês)
                                                </span>
                                                <select
                                                  value={proj.forecastMonth}
                                                  onChange={(e) =>
                                                    onUpdateProject({
                                                      ...proj,
                                                      forecastMonth:
                                                        e.target.value,
                                                    })
                                                  }
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                >
                                                  <option value="">
                                                    A definir
                                                  </option>
                                                  {MONTHS_ORDER.map((m) => (
                                                    <option key={m} value={m}>
                                                      {m}
                                                    </option>
                                                  ))}
                                                </select>
                                              </label>

                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Projeto Lançado
                                                </span>
                                                <select
                                                  value={
                                                    proj.launched ? "Sim" : "Não"
                                                  }
                                                  onChange={(e) =>
                                                    onUpdateProject({
                                                      ...proj,
                                                      launched:
                                                        e.target.value === "Sim",
                                                    })
                                                  }
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                >
                                                  <option value="Não">Não</option>
                                                  <option value="Sim">Sim</option>
                                                </select>
                                              </label>

                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Responsável
                                                </span>
                                                <input
                                                  type="text"
                                                  defaultValue={proj.owner}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim();
                                                    if (val !== proj.owner) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        owner: val,
                                                      });
                                                    }
                                                  }}
                                                  placeholder="Nome do responsável"
                                                  className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[40px]"
                                                />
                                              </label>
                                            </div>

                                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                                              <NumericMoneyInput
                                                label="Estimado (R$)"
                                                value={proj.estimatedValue}
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    estimatedValue: v ?? 0,
                                                    hasMissingEstimate:
                                                      v === null || v === 0,
                                                  })
                                                }
                                              />
                                              <NumericMoneyInput
                                                label="Aprovado (R$)"
                                                value={proj.approvedValue}
                                                placeholder="Pendente"
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    approvedValue: v,
                                                  })
                                                }
                                              />
                                              <NumericMoneyInput
                                                label="Jan–Mar (R$)"
                                                value={proj.q1Value}
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    q1Value: v,
                                                  })
                                                }
                                              />
                                              <NumericMoneyInput
                                                label="Abr–Jun (R$)"
                                                value={proj.q2Value}
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    q2Value: v,
                                                  })
                                                }
                                              />
                                              <NumericMoneyInput
                                                label="Jul–Set (R$)"
                                                value={proj.q3Value}
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    q3Value: v,
                                                  })
                                                }
                                              />
                                              <NumericMoneyInput
                                                label="Out–Dez (R$)"
                                                value={proj.q4Value}
                                                onCommit={(v) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    q4Value: v,
                                                  })
                                                }
                                              />
                                            </div>

                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Justificativa e Benefício Esperado
                                                </span>
                                                <input
                                                  key={`${proj.id}-just-${proj.justification}`}
                                                  type="text"
                                                  defaultValue={proj.justification}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim();
                                                    if (
                                                      val !== proj.justification
                                                    ) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        justification: val,
                                                      });
                                                    }
                                                  }}
                                                  placeholder="Motivo do investimento e ganho esperado..."
                                                  className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[40px]"
                                                />
                                              </label>

                                              <label className="block">
                                                <span className="block text-[10px] uppercase tracking-wider font-extrabold text-[#4B5D82] mb-1">
                                                  Observações / Decisão Necessária
                                                </span>
                                                <input
                                                  key={`${proj.id}-notes-${proj.notes}`}
                                                  type="text"
                                                  defaultValue={proj.notes}
                                                  onBlur={(e) => {
                                                    const val =
                                                      e.target.value.trim();
                                                    if (val !== proj.notes) {
                                                      onUpdateProject({
                                                        ...proj,
                                                        notes: val,
                                                      });
                                                    }
                                                  }}
                                                  placeholder="Registre decisões da diretoria, parcelas para 2028, condicionantes..."
                                                  className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[40px]"
                                                />
                                              </label>
                                            </div>

                                            <label className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/55 hover:bg-indigo-50 transition-colors cursor-pointer select-none">
                                              <input
                                                type="checkbox"
                                                checked={Boolean(proj.isPe)}
                                                onChange={(e) =>
                                                  onUpdateProject({
                                                    ...proj,
                                                    isPe: e.target.checked,
                                                  })
                                                }
                                                className="w-4 h-4 rounded accent-[#2563EB] cursor-pointer"
                                              />
                                              <span className="text-xs font-extrabold text-[#081940]">
                                                PE — Projeto de Investimento PE
                                              </span>
                                              <span className="text-[11px] font-semibold text-[#4B5D82]">
                                                (quando marcado, o projeto continua na lista, mas o valor não entra nos totais)
                                              </span>
                                            </label>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}

                              {canCreate && (
                                <div className="px-3.5 py-2.5 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold text-[#4B5D82]">
                                    Adicionar novo lançamento diretamente neste grupo
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const prefill: NewProjectPrefill =
                                        groupMode === "priority_factory"
                                          ? {
                                              priority: prioNum ?? 1,
                                              factory: sub.key,
                                              contextLabel: `${sub.label} • P${prioNum ?? 1}`,
                                            }
                                          : groupMode === "factory_area"
                                            ? {
                                                factory: group.key,
                                                area: sub.key,
                                                contextLabel: `${group.label} • ${sub.label}`,
                                              }
                                            : {
                                                category: group.key,
                                                factory: sub.key,
                                                contextLabel: `${sub.label} • ${group.label}`,
                                              };
                                      onOpenNewProject(prefill);
                                    }}
                                    className="glossy-pill glossy-pill-blue px-3 py-1.5 text-xs gap-1 min-h-[36px]"
                                  >
                                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>
                                      Novo {itemNoun} em {sub.label}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <datalist id="cascade-factories-list">
        {existingFactories.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <datalist id="cascade-areas-list">
        {existingAreas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <datalist id="cascade-categories-list">
        {existingCategories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </section>
  );
}
