"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Plus,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import type { PublicUserRecord, UserRole } from "@/types/auth";
import { cn } from "@/lib/utils";

interface UsersModalProps {
  isOpen: boolean;
  currentUserId: string;
  onClose: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  director: "Diretoria (Admin)",
  editor: "Editor",
  viewer: "Visualização",
};

export function UsersModal({
  isOpen,
  currentUserId,
  onClose,
}: UsersModalProps) {
  const [users, setUsers] = useState<PublicUserRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("editor");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const json = (await res.json()) as {
        users?: PublicUserRecord[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Erro ao carregar usuários.");
        return;
      }
      setUsers(json.users ?? []);
    } catch {
      setError("Não foi possível carregar os usuários.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        void fetchUsers();
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, fetchUsers]);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setCreating(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, displayName, role, password }),
      });
      const json = (await res.json()) as {
        user?: PublicUserRecord;
        error?: string;
      };
      if (!res.ok || !json.user) {
        setError(json.error || "Não foi possível criar o usuário.");
        return;
      }
      setUsers((prev) => [...prev, json.user!]);
      setUsername("");
      setDisplayName("");
      setPassword("");
      setRole("editor");
      setSuccess(`Usuário "${json.user.username}" criado com sucesso.`);
    } catch {
      setError("Erro ao criar usuário.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u: PublicUserRecord) => {
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: u.id, isActive: !u.isActive }),
      });
      const json = (await res.json()) as {
        user?: PublicUserRecord;
        error?: string;
      };
      if (!res.ok || !json.user) {
        setError(json.error || "Erro ao atualizar usuário.");
        return;
      }
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? json.user! : item))
      );
      setSuccess(
        `Usuário "${u.username}" ${json.user.isActive ? "ativado" : "desativado"}.`
      );
    } catch {
      setError("Falha ao atualizar status do usuário.");
    }
  };

  const handleResetPassword = async (userId: string) => {
    if (resetPassword.length < 6) {
      setError("A nova senha deve ter ao menos 6 caracteres.");
      return;
    }
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, password: resetPassword }),
      });
      const json = (await res.json()) as {
        user?: PublicUserRecord;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || "Erro ao redefinir senha.");
        return;
      }
      setResetUserId(null);
      setResetPassword("");
      setSuccess("Senha redefinida com sucesso.");
    } catch {
      setError("Erro ao redefinir senha.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="users-modal-title"
    >
      <div className="glass-panel w-full max-w-3xl p-5 sm:p-6 bg-white/95 max-h-[90vh] overflow-y-auto custom-scrollbar space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#2563EB]" />
            <div>
              <h2
                id="users-modal-title"
                className="font-heading font-extrabold text-base sm:text-lg text-[#081940]"
              >
                Gestão Simples de Usuários
              </h2>
              <p className="text-xs font-semibold text-[#4B5D82]">
                Cadastre acessos para que a diretoria acompanhe quem está editando os investimentos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glossy-pill glossy-pill-white w-9 h-9 flex items-center justify-center shrink-0"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Formulário de Novo Usuário */}
        <form
          onSubmit={handleCreate}
          className="glass-cell rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#081940]">
            <UserPlus className="w-4 h-4 text-[#2563EB]" />
            <span>Criar Novo Usuário</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Usuário (ex: joao.silva)"
              className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nome completo"
              className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="glass-input px-3 py-2 rounded-xl text-xs font-bold text-[#081940] min-h-[42px]"
            >
              <option value="editor">Editor (edita e cria)</option>
              <option value="director">Diretoria (Admin total)</option>
              <option value="viewer">Visualização (somente leitura)</option>
            </select>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha (mín. 6 chars)"
              className="glass-input px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="glossy-pill glossy-pill-blue px-4 py-2 text-xs gap-1.5 min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              <span>{creating ? "Criando..." : "Cadastrar Usuário"}</span>
            </button>
          </div>
        </form>

        {error && (
          <div className="flex items-center gap-2 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 text-xs font-bold text-teal-900 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Lista de Usuários */}
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#4B5D82]">
            Usuários Cadastrados ({users.length})
          </h3>

          {loading ? (
            <p className="text-xs font-semibold text-[#4B5D82] py-4">
              Carregando usuários...
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden">
              {users.map((u) => (
                <div
                  key={u.id}
                  className={cn(
                    "p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5",
                    !u.isActive && "bg-slate-50 opacity-70"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-extrabold text-sm text-[#081940]">
                        {u.displayName}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-[#4B5D82]">
                        @{u.username}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border",
                          u.role === "director"
                            ? "bg-blue-600/12 text-blue-950 border-blue-400/40"
                            : u.role === "editor"
                              ? "bg-teal-500/12 text-teal-900 border-teal-400/40"
                              : "bg-slate-200 text-slate-700 border-slate-300"
                        )}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        {ROLE_LABELS[u.role]}
                      </span>
                      {!u.isActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          Inativo
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {resetUserId === u.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="password"
                          minLength={6}
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          placeholder="Nova senha"
                          className="glass-input px-2.5 py-1.5 rounded-lg text-xs font-semibold w-32"
                        />
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(u.id)}
                          className="glossy-pill glossy-pill-blue px-3 py-1.5 text-[11px] min-h-[34px]"
                        >
                          Salvar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetUserId(null);
                            setResetPassword("");
                          }}
                          className="glossy-pill glossy-pill-white px-2.5 py-1.5 text-[11px] min-h-[34px]"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setResetUserId(u.id);
                          setResetPassword("");
                        }}
                        className="glossy-pill glossy-pill-white px-3 py-1.5 text-[11px] gap-1 min-h-[34px]"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Redefinir Senha</span>
                      </button>
                    )}

                    {u.id !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(u)}
                        className={cn(
                          "glossy-pill px-3 py-1.5 text-[11px] gap-1 min-h-[34px]",
                          u.isActive ? "glossy-pill-red" : "glossy-pill-emerald"
                        )}
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="w-3 h-3" />
                            <span>Desativar</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3" />
                            <span>Ativar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
