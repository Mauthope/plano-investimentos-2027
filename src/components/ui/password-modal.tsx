"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, KeyRound, X } from "lucide-react";

interface PasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PasswordModal({ isOpen, onClose }: PasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError("A confirmação de senha não confere.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Não foi possível alterar a senha.");
        return;
      }
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      window.setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 1200);
    } catch {
      setError("Erro de conexão ao alterar a senha.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-modal-title"
    >
      <div className="glass-panel w-full max-w-md p-5 sm:p-6 bg-white/95">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#2563EB]" />
            <h2
              id="password-modal-title"
              className="font-heading font-extrabold text-base sm:text-lg text-[#081940]"
            >
              Alterar Minha Senha
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="glossy-pill glossy-pill-white w-9 h-9 flex items-center justify-center"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Senha Atual
            </span>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
          </label>

          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Nova Senha (mín. 6 caracteres)
            </span>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
          </label>

          <label className="block">
            <span className="block text-[11px] uppercase font-extrabold text-[#4B5D82] mb-1">
              Confirmar Nova Senha
            </span>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="glass-input w-full px-3 py-2 rounded-xl text-xs font-semibold text-[#081940] min-h-[42px]"
            />
          </label>

          {error && (
            <div className="flex items-center gap-2 text-xs font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 text-xs font-bold text-teal-900 bg-teal-50 border border-teal-200 rounded-xl px-3 py-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Senha atualizada com sucesso!</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-white px-4 py-2 text-xs min-h-[40px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="glossy-pill glossy-pill-blue px-5 py-2 text-xs min-h-[40px]"
            >
              {saving ? "Salvando..." : "Atualizar Senha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
