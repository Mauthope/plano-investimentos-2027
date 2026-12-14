"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, RefreshCw, X } from "lucide-react";
import type { AuditLogRecord } from "@/types/auth";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface AuditLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  "project.updated": {
    label: "Editou projeto",
    color: "bg-blue-600/12 text-blue-950 border-blue-400/40",
  },
  "project.created": {
    label: "Criou investimento",
    color: "bg-teal-500/15 text-teal-900 border-teal-400/50",
  },
  "project.deleted": {
    label: "Removeu projeto",
    color: "bg-rose-500/15 text-rose-900 border-rose-400/50",
  },
  "projects.imported": {
    label: "Importou planilha/JSON",
    color: "bg-violet-500/15 text-violet-950 border-violet-400/40",
  },
  "projects.restore_excluded": {
    label: "Reativou itens",
    color: "bg-amber-500/15 text-amber-950 border-amber-400/40",
  },
  "auth.login_success": {
    label: "Entrou no sistema",
    color: "bg-emerald-500/12 text-emerald-900 border-emerald-400/40",
  },
  "auth.login_failed": {
    label: "Tentativa de login",
    color: "bg-rose-500/15 text-rose-900 border-rose-400/40",
  },
  "auth.password_changed": {
    label: "Alterou senha",
    color: "bg-slate-200 text-slate-800 border-slate-300",
  },
  "user.created": {
    label: "Criou usuário",
    color: "bg-blue-600/12 text-blue-950 border-blue-400/40",
  },
  "user.updated": {
    label: "Atualizou usuário",
    color: "bg-amber-500/12 text-amber-950 border-amber-400/40",
  },
};

export function AuditLogsModal({ isOpen, onClose }: AuditLogsModalProps) {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit-logs", { cache: "no-store" });
      const json = (await res.json()) as {
        logs?: AuditLogRecord[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Erro ao carregar histórico.");
        return;
      }
      setLogs(json.logs ?? []);
    } catch {
      setError("Não foi possível carregar o histórico.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchLogs();
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, fetchLogs]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-modal-title"
    >
      <div className="glass-panel w-full max-w-4xl p-5 sm:p-6 bg-white/95 max-h-[90vh] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[#2563EB]" />
            <div>
              <h2
                id="audit-modal-title"
                className="font-heading font-extrabold text-base sm:text-lg text-[#081940]"
              >
                Histórico de Edições e Acessos
              </h2>
              <p className="text-xs font-semibold text-[#4B5D82]">
                Registro em tempo real dos usuários que alteraram projetos, aprovações ou acessaram o sistema.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchLogs()}
              className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs gap-1.5 min-h-[38px]"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
              <span>Atualizar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-white w-9 h-9 flex items-center justify-center"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-y-auto custom-scrollbar divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {loading && logs.length === 0 ? (
            <p className="text-xs font-semibold text-[#4B5D82] p-6 text-center">
              Carregando atividades...
            </p>
          ) : logs.length === 0 ? (
            <p className="text-xs font-semibold text-[#4B5D82] p-6 text-center">
              Nenhuma atividade registrada até o momento.
            </p>
          ) : (
            logs.map((log) => {
              const info = ACTION_LABELS[log.action] ?? {
                label: log.action,
                color: "bg-slate-100 text-slate-800 border-slate-300",
              };
              const when = log.createdAt
                ? new Date(log.createdAt).toLocaleString("pt-BR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";
              const meta = log.metadata || {};

              return (
                <div
                  key={log.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-[#081940]">
                        {log.actorDisplayName || log.actorUsername || "Sistema"}
                      </span>
                      {log.actorUsername && (
                        <span className="font-mono text-[10px] font-bold text-[#4B5D82]">
                          @{log.actorUsername}
                        </span>
                      )}
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-extrabold border",
                          info.color
                        )}
                      >
                        {info.label}
                      </span>
                      {log.targetId && (
                        <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-[#081940]">
                          {log.targetId}
                        </span>
                      )}
                      {meta.portfolio === "budgeted" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-amber-500/12 text-amber-900 border-amber-400/45">
                          Contratado
                        </span>
                      )}
                    </div>

                    {typeof meta.title === "string" && (
                      <p className="text-[11px] font-semibold text-[#4B5D82] truncate">
                        {meta.title}
                        {typeof meta.status === "string" ? ` • Status: ${meta.status}` : ""}
                        {typeof meta.priority === "number" ? ` • P${meta.priority}` : ""}
                        {typeof meta.estimatedValue === "number"
                          ? ` • Est.: ${formatCurrency(meta.estimatedValue)}`
                          : ""}
                        {meta.excludedFromTotals ? " • Fora dos totais" : ""}
                        {meta.isPe ? " • PE" : ""}
                      </p>
                    )}
                    {typeof meta.count === "number" && (
                      <p className="text-[11px] font-semibold text-[#4B5D82]">
                        {meta.count} projetos ({String(meta.mode || "replace")})
                      </p>
                    )}
                  </div>

                  <span className="text-[11px] font-bold text-[#4B5D82] tabular-nums shrink-0">
                    {when}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
