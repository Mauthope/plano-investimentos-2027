"use client";

import React from "react";
import { Filter, RotateCcw, Search } from "lucide-react";
import type { InvestmentFilters } from "@/types/investment";
import { MONTHS_ORDER } from "@/lib/formatters";
import { STATUS_ORDER } from "@/lib/investments/analytics";

interface FilterToolbarProps {
  filters: InvestmentFilters;
  options: {
    factories: string[];
    areas: string[];
    categories: string[];
    owners: string[];
    hasMissingOwner: boolean;
    hasMissingMonth: boolean;
  };
  totalCount: number;
  filteredCount: number;
  onChange: (next: InvestmentFilters) => void;
  onReset: () => void;
}

export function FilterToolbar({
  filters,
  options,
  totalCount,
  filteredCount,
  onChange,
  onReset,
}: FilterToolbarProps) {
  const hasActiveFilters =
    filters.priorities.length > 0 ||
    Boolean(filters.factory) ||
    Boolean(filters.area) ||
    Boolean(filters.category) ||
    Boolean(filters.status) ||
    filters.launched !== "all" ||
    (filters.peFilter ?? "all") !== "all" ||
    Boolean(filters.owner) ||
    Boolean(filters.month) ||
    Boolean(filters.search.trim());

  return (
    <section
      aria-label="Filtros Avançados"
      className="glass-panel p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#2563EB] shrink-0" />
          <h3 className="font-heading font-extrabold text-sm text-[#081940]">
            Filtros de Refinamento
          </h3>
          <span className="text-xs font-bold text-[#4B5D82] tabular-nums">
            ({filteredCount} de {totalCount} projetos exibidos)
          </span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="glossy-pill glossy-pill-white px-3.5 py-1.5 text-xs gap-1.5 min-h-[38px] self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Limpar Filtros</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
        {/* Busca */}
        <div className="relative sm:col-span-2 xl:col-span-2">
          <Search className="w-4 h-4 text-[#4B5D82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Buscar ID, projeto, justificativa..."
            aria-label="Buscar projetos"
            className="glass-input w-full pl-9 pr-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
          />
        </div>

        {/* Fábrica */}
        <select
          value={filters.factory}
          onChange={(e) =>
            onChange({ ...filters, factory: e.target.value, area: "" })
          }
          aria-label="Filtrar por fábrica"
          className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="">Fábrica: Todas</option>
          {options.factories.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        {/* Área */}
        <select
          value={filters.area}
          onChange={(e) => onChange({ ...filters, area: e.target.value })}
          aria-label="Filtrar por unidade ou área"
          className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="">Área: Todas</option>
          {options.areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        {/* Categoria */}
        <select
          value={filters.category}
          onChange={(e) => onChange({ ...filters, category: e.target.value })}
          aria-label="Filtrar por categoria"
          className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="">Categoria: Todas</option>
          {options.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {/* Status */}
        <select
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
          aria-label="Filtrar por status"
          className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="">Status: Todos</option>
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {/* Responsável */}
        <select
          value={filters.owner}
          onChange={(e) => onChange({ ...filters, owner: e.target.value })}
          aria-label="Filtrar por responsável"
          className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="">Responsável: Todos</option>
          {options.owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          {options.hasMissingOwner && (
            <option value="__SEM_RESP__">Sem responsável</option>
          )}
        </select>

        {/* Mês + Lançado */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={filters.month}
            onChange={(e) => onChange({ ...filters, month: e.target.value })}
            aria-label="Filtrar por mês previsto"
            className="glass-input px-2.5 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
          >
            <option value="">Mês: Todos</option>
            {MONTHS_ORDER.map((m) => (
              <option key={m} value={m}>
                {m.slice(0, 3)}
              </option>
            ))}
            {options.hasMissingMonth && (
              <option value="__SEM_MES__">A definir</option>
            )}
          </select>

          <select
            value={filters.launched}
            onChange={(e) =>
              onChange({
                ...filters,
                launched: e.target.value as InvestmentFilters["launched"],
              })
            }
            aria-label="Filtrar por projeto lançado"
            className="glass-input px-2.5 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
          >
            <option value="all">Lanç.: Todos</option>
            <option value="sim">Lanç.: Sim</option>
            <option value="nao">Lanç.: Não</option>
          </select>
        </div>

        {/* PE */}
        <select
          value={filters.peFilter ?? "all"}
          onChange={(e) =>
            onChange({
              ...filters,
              peFilter: e.target.value as InvestmentFilters["peFilter"],
            })
          }
          aria-label="Filtrar por Projeto PE"
          className="glass-input px-2.5 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[44px]"
        >
          <option value="all">PE: Todos</option>
          <option value="pe">Somente PE</option>
          <option value="non_pe">Sem PE</option>
        </select>
      </div>
    </section>
  );
}
