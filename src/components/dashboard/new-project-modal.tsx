"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import type {
  DashboardView,
  InvestmentPriority,
  InvestmentProject,
  InvestmentStatus,
} from "@/types/investment";
import { MONTHS_ORDER, normalizeAreaLabel } from "@/lib/formatters";
import { PRIORITY_META, STATUS_ORDER } from "@/lib/investments/analytics";
import { parseCurrencyCell } from "@/lib/investments/csv-parser";

export interface NewProjectPrefill {
  factory?: string;
  area?: string;
  category?: string;
  priority?: InvestmentPriority;
  contextLabel?: string;
}

interface NewProjectModalProps {
  activeView?: DashboardView;
  existingFactories: string[];
  existingAreas: string[];
  existingCategories: string[];
  nextSuggestedId: string;
  prefill?: NewProjectPrefill | null;
  onClose: () => void;
  onCreate: (project: InvestmentProject) => void;
}

export function NewProjectModal({
  activeView = "investment",
  existingFactories,
  existingAreas,
  existingCategories,
  nextSuggestedId,
  prefill,
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const [id, setId] = useState(nextSuggestedId);
  const [factory, setFactory] = useState(
    prefill?.factory || existingFactories[0] || "A DEFINIR"
  );
  const [area, setArea] = useState(prefill?.area || "");
  const [category, setCategory] = useState(
    prefill?.category || existingCategories[0] || "Máquinas e equipamentos"
  );
  const [title, setTitle] = useState("");
  const [justification, setJustification] = useState("");
  const [priority, setPriority] = useState<InvestmentPriority>(
    prefill?.priority ?? 1
  );
  const [status, setStatus] = useState<InvestmentStatus>("Em estudo");
  const [owner, setOwner] = useState("");
  const [forecastMonth, setForecastMonth] = useState("");
  const [estimatedRaw, setEstimatedRaw] = useState("");
  const [notes, setNotes] = useState("");
  const [isPe, setIsPe] = useState(activeView === "pe");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!id.trim() || !title.trim() || !factory.trim()) {
      setError("Informe ao menos Código (ID), Fábrica e Nome do Investimento.");
      return;
    }

    const estimated = parseCurrencyCell(estimatedRaw) ?? 0;
    const areaClean = area.trim() || factory.trim();

    onCreate({
      id: id.trim().toUpperCase(),
      launched: false,
      factory: factory.trim().toUpperCase(),
      areaOriginal: areaClean,
      areaNormalized: normalizeAreaLabel(areaClean),
      category: category.trim() || "Máquinas e equipamentos",
      title: title.trim(),
      justification: justification.trim(),
      priority,
      status,
      owner: owner.trim(),
      forecastMonth,
      estimatedValue: estimated,
      approvedValue: null,
      q1Value: null,
      q2Value: null,
      q3Value: null,
      q4Value: null,
      notes: notes.trim(),
      hasMissingEstimate: estimated === 0,
      isPe,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="glass-panel w-full max-w-2xl p-5 sm:p-6 bg-white/95 max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <h2
              id="new-project-title"
              className="font-heading font-extrabold text-lg text-[#081940]"
            >
              {activeView === "pe"
                ? "Adicionar Novo Projeto PE"
                : activeView === "budgeted"
                  ? "Adicionar Novo Projeto Contratado"
                  : "Adicionar Novo Investimento"}
            </h2>
            {prefill?.contextLabel && (
              <span className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-600/12 text-[#1D4ED8] border border-blue-500/30">
                Pré-preenchido para: {prefill.contextLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glossy-pill glossy-pill-white w-10 h-10 flex items-center justify-center shrink-0"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Código (ID) *
              </span>
              <input
                type="text"
                required
                value={id}
                onChange={(e) => setId(e.target.value)}
                className="glass-input w-full px-3 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Fábrica *
              </span>
              <input
                type="text"
                list="factories-datalist"
                required
                value={factory}
                onChange={(e) => setFactory(e.target.value)}
                className="glass-input w-full px-3 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              />
              <datalist id="factories-datalist">
                {existingFactories.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Unidade / Área
              </span>
              <input
                type="text"
                list="areas-datalist"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Ex: FÁBRICA 1 / EXTRUSORA"
                className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
              />
              <datalist id="areas-datalist">
                {existingAreas.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Investimento / Projeto *
            </span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título objetivo do investimento"
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Prioridade
              </span>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(Number(e.target.value) as InvestmentPriority)
                }
                className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              >
                {[1, 2, 3].map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_META[p as InvestmentPriority].shortLabel}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InvestmentStatus)}
                className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Categoria
              </span>
              <input
                type="text"
                list="categories-datalist"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              />
              <datalist id="categories-datalist">
                {existingCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Valor Estimado (R$)
              </span>
              <input
                type="text"
                value={estimatedRaw}
                onChange={(e) => setEstimatedRaw(e.target.value)}
                placeholder="Ex: 250000"
                className="glass-input w-full px-2.5 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Responsável
              </span>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="Ex: Responsável Técnico"
                className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
                Previsão (Mês)
              </span>
              <select
                value={forecastMonth}
                onChange={(e) => setForecastMonth(e.target.value)}
                className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
              >
                <option value="">A definir</option>
                {MONTHS_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Justificativa e Benefício Esperado
            </span>
            <textarea
              rows={2}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940]"
            />
          </label>

          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Observações / Decisão Necessária
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
          </label>

          <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPe}
              onChange={(e) => setIsPe(e.target.checked)}
              className="w-4 h-4 rounded accent-[#2563EB] cursor-pointer"
            />
            <span className="text-xs font-extrabold text-[#081940]">
              Projeto de Investimento PE
            </span>
            <span className="text-[11px] font-semibold text-[#4B5D82]">
              (marcar para somar no card Projeto de Investimento PE)
            </span>
          </label>

          {error && (
            <p className="text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-white px-4 py-2 text-xs min-h-[42px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="glossy-pill glossy-pill-blue px-5 py-2 text-xs gap-1.5 min-h-[42px]"
            >
              <Plus className="w-4 h-4" />
              <span>Salvar no Supabase</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
