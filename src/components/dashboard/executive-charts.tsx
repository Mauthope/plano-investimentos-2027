"use client";

import React from "react";
import {
  BarChart3,
  CalendarRange,
  Factory,
  FolderKanban,
  PieChart,
} from "lucide-react";
import type {
  BucketSummary,
  InvestmentPriority,
  PrioritySummary,
} from "@/types/investment";
import {
  getFactoryColor,
  PRIORITY_META,
} from "@/lib/investments/analytics";
import {
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface ExecutiveChartsProps {
  prioritySummaries: PrioritySummary[];
  factorySummaries: BucketSummary[];
  categorySummaries: BucketSummary[];
  statusSummaries: BucketSummary[];
  monthSummaries: BucketSummary[];
  activePriorities: InvestmentPriority[];
  activeFactory: string;
  activeCategory: string;
  activeStatus: string;
  activeMonth: string;
  onTogglePriority: (prio: InvestmentPriority) => void;
  onToggleFactory: (factory: string) => void;
  onToggleCategory: (category: string) => void;
  onToggleStatus: (status: string) => void;
  onToggleMonth: (monthKey: string) => void;
}

const STATUS_COLORS: Record<string, string> = {
  "Concluído": "#15803D",
  "Em andamento": "#7C3AED",
  Aprovado: "#0D9488",
  "Para aprovação": "#2563EB",
  "Em cotação": "#D97706",
  "Em estudo": "#64748B",
};

const CATEGORY_COLORS = [
  "#0F2B7B",
  "#2563EB",
  "#0D9488",
  "#7C3AED",
  "#D97706",
];

export function ExecutiveCharts({
  prioritySummaries,
  factorySummaries,
  categorySummaries,
  statusSummaries,
  monthSummaries,
  activePriorities,
  activeFactory,
  activeCategory,
  activeStatus,
  activeMonth,
  onTogglePriority,
  onToggleFactory,
  onToggleCategory,
  onToggleStatus,
  onToggleMonth,
}: ExecutiveChartsProps) {
  const maxPriorityVal = Math.max(
    ...prioritySummaries.map((p) => p.estimatedTotal),
    1
  );
  const maxFactoryVal = Math.max(
    ...factorySummaries.map((f) => f.estimatedTotal),
    1
  );
  const totalFiltered = prioritySummaries.reduce(
    (acc, p) => acc + p.estimatedTotal,
    0
  );
  const maxMonthVal = Math.max(
    ...monthSummaries.map((m) => m.estimatedTotal),
    1
  );

  return (
    <section
      aria-label="Gráficos Executivos"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      {/* Gráfico 1: Prioridade 1 a 3 */}
      <div className="glass-panel p-4 sm:p-5 space-y-3.5 min-w-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#2563EB] shrink-0" />
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#081940]">
              Consolidado por Prioridade (1 a 3)
            </h3>
          </div>
          <span className="text-[11px] font-bold text-[#4B5D82]">
            Clique na barra para filtrar
          </span>
        </div>

        <div className="space-y-2.5">
          {prioritySummaries.map((item) => {
            const meta = PRIORITY_META[item.priority];
            const widthPct = Math.max(
              (item.estimatedTotal / maxPriorityVal) * 100,
              item.estimatedTotal > 0 ? 4 : 0
            );
            const isHighlighted =
              activePriorities.length === 0 ||
              activePriorities.includes(item.priority);

            return (
              <button
                key={item.priority}
                type="button"
                onClick={() => onTogglePriority(item.priority)}
                className={cn(
                  "w-full text-left group rounded-xl p-2 transition-all cursor-pointer",
                  isHighlighted
                    ? "hover:bg-white/60"
                    : "opacity-45 hover:opacity-80"
                )}
                title={`${meta.label}: ${formatCurrency(item.estimatedTotal)} (${item.count} projetos)`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                  <span className="font-extrabold text-[#081940] truncate">
                    {meta.label}
                  </span>
                  <span className="font-bold text-[#4B5D82] tabular-nums shrink-0">
                    {item.count} proj. •{" "}
                    <strong className="text-[#081940]">
                      {formatCompactCurrency(item.estimatedTotal)}
                    </strong>{" "}
                    ({formatPercent(item.estimatedTotal, totalFiltered)})
                  </span>
                </div>
                <div className="h-3 rounded-full bg-slate-200/75 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${widthPct}%`,
                      background: meta.gradient,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gráfico 2: Fábricas */}
      <div className="glass-panel p-4 sm:p-5 space-y-3.5 min-w-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-[#0F2B7B] shrink-0" />
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#081940]">
              Consolidado por Fábrica
            </h3>
          </div>
          <span className="text-[11px] font-bold text-[#4B5D82]">
            {activeFactory ? `Filtro: ${activeFactory}` : "Clique para isolar planta"}
          </span>
        </div>

        <div className="space-y-3">
          {factorySummaries.length === 0 ? (
            <p className="text-xs font-semibold text-[#4B5D82] py-6 text-center">
              Sem projetos para os filtros selecionados.
            </p>
          ) : (
            factorySummaries.map((f, idx) => {
              const widthPct = Math.max(
                (f.estimatedTotal / maxFactoryVal) * 100,
                f.estimatedTotal > 0 ? 5 : 0
              );
              const color = getFactoryColor(idx);
              const isSelected = activeFactory === f.key;

              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => onToggleFactory(isSelected ? "" : f.key)}
                  className={cn(
                    "w-full text-left rounded-xl p-2 transition-all cursor-pointer",
                    isSelected
                      ? "bg-blue-50/85 ring-1 ring-blue-500/40"
                      : "hover:bg-white/60"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-extrabold text-[#081940] flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      {f.label}
                    </span>
                    <span className="font-bold text-[#4B5D82] tabular-nums">
                      {f.count} proj. •{" "}
                      <strong className="text-[#081940]">
                        {formatCompactCurrency(f.estimatedTotal)}
                      </strong>{" "}
                      ({formatPercent(f.estimatedTotal, totalFiltered)})
                    </span>
                  </div>
                  <div className="h-3.5 rounded-full bg-slate-200/75 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${widthPct}%`, backgroundColor: color }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Gráfico 3: Categoria + Status */}
      <div className="glass-panel p-4 sm:p-5 space-y-4 min-w-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-[#0D9488] shrink-0" />
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#081940]">
              Composição por Categoria &amp; Status
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Categorias */}
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.1em] font-extrabold text-[#4B5D82] flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5" />
              Por Categoria
            </p>
            {categorySummaries.map((cat, idx) => {
              const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
              const isSelected = activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => onToggleCategory(isSelected ? "" : cat.key)}
                  className={cn(
                    "w-full text-left glass-cell rounded-xl px-3 py-2 transition-all cursor-pointer",
                    isSelected
                      ? "ring-2 ring-[#2563EB] bg-blue-50/90"
                      : "hover:border-[#2563EB]/45"
                  )}
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-[#081940] truncate">
                      {cat.label}
                    </span>
                    <span className="font-extrabold text-[#081940] tabular-nums shrink-0">
                      {formatCompactCurrency(cat.estimatedTotal)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#4B5D82] font-semibold tabular-nums">
                    <span>{cat.count} projetos</span>
                    <span>{formatPercent(cat.estimatedTotal, totalFiltered)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-200/75 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(cat.sharePct, 3)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Status */}
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.1em] font-extrabold text-[#4B5D82]">
              Funil de Status
            </p>
            {statusSummaries.map((st) => {
              const color = STATUS_COLORS[st.key] ?? "#64748B";
              const isSelected = activeStatus === st.key;
              return (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => onToggleStatus(isSelected ? "" : st.key)}
                  className={cn(
                    "w-full text-left glass-cell rounded-xl px-3 py-2 transition-all cursor-pointer",
                    isSelected
                      ? "ring-2 ring-[#2563EB] bg-blue-50/90"
                      : "hover:border-[#2563EB]/45"
                  )}
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-[#081940] inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      {st.label}
                    </span>
                    <span className="font-extrabold text-[#081940] tabular-nums shrink-0">
                      {formatCompactCurrency(st.estimatedTotal)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#4B5D82] font-semibold tabular-nums">
                    <span>{st.count} projetos</span>
                    <span>{formatPercent(st.estimatedTotal, totalFiltered)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-200/75 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(st.sharePct, 3)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gráfico 4: Previsão Mensal 2027 */}
      <div className="glass-panel p-4 sm:p-5 space-y-3.5 min-w-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-[#7C3AED] shrink-0" />
            <h3 className="font-heading font-extrabold text-sm sm:text-base text-[#081940]">
              Cronograma de Previsão Mensal (2027)
            </h3>
          </div>
          <span className="text-[11px] font-bold text-[#4B5D82]">
            {activeMonth
              ? `Mês: ${activeMonth === "__SEM_MES__" ? "A definir" : activeMonth}`
              : "Clique no mês"}
          </span>
        </div>

        <div className="overflow-x-auto custom-scrollbar pb-1">
          <div className="min-w-[540px] h-52 flex items-end gap-1.5 pt-6 px-1">
            {monthSummaries.map((m) => {
              const heightPct =
                m.estimatedTotal > 0
                  ? Math.max((m.estimatedTotal / maxMonthVal) * 100, 8)
                  : 2;
              const isSelected = activeMonth === m.key;
              const isUndefined = m.key === "__SEM_MES__";

              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onToggleMonth(isSelected ? "" : m.key)}
                  title={`${isUndefined ? "Sem mês definido" : m.key}: ${formatCurrency(m.estimatedTotal)} (${m.count} proj.)`}
                  className={cn(
                    "flex-1 h-full flex flex-col items-center justify-end gap-1 rounded-xl p-1 transition-all cursor-pointer group",
                    isSelected
                      ? "bg-blue-50/90 ring-1 ring-blue-500/50"
                      : "hover:bg-white/60"
                  )}
                >
                  <span className="text-[10px] font-extrabold text-[#081940] tabular-nums leading-none">
                    {m.estimatedTotal > 0
                      ? formatCompactCurrency(m.estimatedTotal).replace("R$ ", "")
                      : "-"}
                  </span>

                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={cn(
                        "w-full max-w-[30px] rounded-t-lg transition-all duration-300",
                        isUndefined
                          ? "bg-gradient-to-t from-amber-600 to-amber-400"
                          : isSelected
                            ? "bg-gradient-to-t from-[#07163E] via-[#2563EB] to-[#00D2FF]"
                            : "bg-gradient-to-t from-[#0F2B7B] to-[#3B82F6] group-hover:brightness-110"
                      )}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>

                  <span className="text-[10px] font-bold text-[#4B5D82] truncate max-w-full">
                    {m.label}
                  </span>
                  <span className="text-[9px] font-bold text-[#52658B] tabular-nums">
                    {m.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
