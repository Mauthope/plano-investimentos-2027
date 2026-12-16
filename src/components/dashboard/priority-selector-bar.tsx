"use client";

import React from "react";
import { Check, Layers, ShieldAlert } from "lucide-react";
import type {
  DashboardView,
  InvestmentPriority,
  PrioritySummary,
} from "@/types/investment";
import { PRIORITY_META } from "@/lib/investments/analytics";
import { formatCompactCurrency, formatPercent } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface PrioritySelectorBarProps {
  summaries: PrioritySummary[];
  selectedPriorities: InvestmentPriority[];
  activeView?: DashboardView;
  onChangePriorities: (next: InvestmentPriority[]) => void;
}

export function PrioritySelectorBar({
  summaries,
  selectedPriorities,
  activeView = "investment",
  onChangePriorities,
}: PrioritySelectorBarProps) {
  const totalCount = summaries.reduce((acc, s) => acc + s.count, 0);
  const totalEstimated = summaries.reduce((acc, s) => acc + s.estimatedTotal, 0);
  const isAllSelected = selectedPriorities.length === 0;

  const togglePriority = (prio: InvestmentPriority) => {
    if (selectedPriorities.includes(prio)) {
      onChangePriorities(selectedPriorities.filter((p) => p !== prio));
    } else {
      onChangePriorities([...selectedPriorities, prio].sort((a, b) => a - b));
    }
  };

  const applyCumulative = (maxPrio: InvestmentPriority) => {
    const range: InvestmentPriority[] = [];
    for (let p = 1; p <= maxPrio; p++) {
      range.push(p as InvestmentPriority);
    }
    onChangePriorities(range);
  };

  const isExactRange = (maxPrio: number) =>
    selectedPriorities.length === maxPrio &&
    selectedPriorities.every((p, idx) => p === idx + 1);

  return (
    <section
      aria-label="Seleção Principal de Prioridade"
      className="glass-panel p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F2B7B] via-[#2563EB] to-[#00D2FF] flex items-center justify-center text-white shadow-[0_10px_22px_-6px_rgba(15,43,123,0.45)] ring-2 ring-white/80 shrink-0">
            <ShieldAlert className="w-5 h-5 stroke-[2.3]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading font-extrabold text-base sm:text-lg text-[#081940] tracking-tight">
                Seleção por Prioridade (1 a 3)
              </h2>
              <span
                className={cn(
                  "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border",
                  activeView === "budgeted"
                    ? "bg-amber-500/12 text-amber-900 border-amber-400/45"
                    : activeView === "combined"
                      ? "bg-indigo-600/12 text-indigo-950 border-indigo-400/45"
                      : "bg-blue-600/10 text-blue-950 border-blue-400/35"
                )}
              >
                {activeView === "budgeted"
                  ? "Carteira: Valor Contratado"
                  : activeView === "combined"
                    ? "Carteira: Total Proposto + Contratado"
                    : "Carteira: Valor Proposto de Investimento"}
              </span>
            </div>
            <p className="text-xs text-[#4B5D82] font-semibold">
              Selecione uma ou mais prioridades para consolidar valores e explorar os projetos em cascata.
            </p>
          </div>
        </div>

        {/* Atalhos de Corte de Orçamento */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangePriorities([])}
            className={cn(
              "glossy-pill px-3.5 py-2 text-xs gap-1.5 min-h-[44px]",
              isAllSelected ? "glossy-pill-navy" : "glossy-pill-white"
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Todas ({totalCount})</span>
          </button>

          <button
            type="button"
            onClick={() => applyCumulative(1)}
            className={cn(
              "glossy-pill px-3.5 py-2 text-xs gap-1.5 min-h-[44px]",
              isExactRange(1) ? "glossy-pill-red" : "glossy-pill-white"
            )}
          >
            <span>Somente P1</span>
          </button>

          <button
            type="button"
            onClick={() => applyCumulative(2)}
            className={cn(
              "glossy-pill px-3.5 py-2 text-xs gap-1.5 min-h-[44px]",
              isExactRange(2) ? "glossy-pill-amber" : "glossy-pill-white"
            )}
          >
            <span>Corte até P2</span>
          </button>
        </div>
      </div>

      {/* Cards Seletores 1..3 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {summaries.map((item) => {
          const meta = PRIORITY_META[item.priority];
          const active =
            selectedPriorities.length === 0 ||
            selectedPriorities.includes(item.priority);
          const explicitlyPicked = selectedPriorities.includes(item.priority);

          return (
            <button
              key={item.priority}
              type="button"
              onClick={() => togglePriority(item.priority)}
              aria-pressed={explicitlyPicked}
              className={cn(
                "text-left rounded-2xl p-3.5 sm:p-4 border transition-all duration-200 min-h-[92px] flex flex-col justify-between cursor-pointer relative overflow-hidden",
                explicitlyPicked
                  ? "glass-cell-highlight text-white shadow-lg scale-[1.01]"
                  : active
                    ? "glass-cell hover:border-[#2563EB]/50 hover:shadow-md text-[#081940]"
                    : "bg-white/45 border-white/60 text-[#4B5D82] opacity-60 hover:opacity-90"
              )}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider",
                    explicitlyPicked ? "text-cyan-200" : "text-[#4B5D82]"
                  )}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: meta.barColor }}
                  />
                  {meta.shortLabel}
                </span>

                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums",
                    explicitlyPicked
                      ? "bg-white/18 text-white"
                      : "bg-slate-200/75 text-[#081940]"
                  )}
                >
                  {explicitlyPicked && <Check className="w-3 h-3" />}
                  {item.count} proj.
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    "font-heading font-extrabold text-lg sm:text-xl tabular-nums tracking-tight",
                    explicitlyPicked ? "text-white" : "text-[#081940]"
                  )}
                >
                  {formatCompactCurrency(item.estimatedTotal)}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-bold tabular-nums",
                    explicitlyPicked ? "text-sky-200" : "text-[#4B5D82]"
                  )}
                >
                  {formatPercent(item.estimatedTotal, totalEstimated)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
