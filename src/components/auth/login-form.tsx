"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(json.error || "Usuário ou senha inválidos.");
        return;
      }
      router.push(json.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Não foi possível validar o login no momento.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chrome-card w-full max-w-md p-6 sm:p-8">
      <div className="flex flex-col items-center text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0F2B7B] via-[#2563EB] to-[#00D2FF] flex items-center justify-center text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.5)] ring-2 ring-white/80 mb-3">
          <Activity className="w-7 h-7 stroke-[2.5]" />
        </div>
        <h1 className="font-heading font-extrabold text-2xl text-[#081940] tracking-tight">
          Investimentos <span className="text-[#2563EB]">2027</span>
        </h1>
        <p className="text-xs sm:text-sm text-[#4B5D82] font-semibold mt-1">
          Acesso restrito ao Painel Executivo de CAPEX
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="username"
            className="block text-[11px] uppercase tracking-[0.11em] font-extrabold text-[#4B5D82] mb-1.5"
          >
            Usuário
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#4B5D82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="diretoria"
              className="glass-input w-full text-base md:text-sm pl-10 pr-3.5 py-2.5 rounded-xl text-[#081940] font-semibold min-h-[44px]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-[11px] uppercase tracking-[0.11em] font-extrabold text-[#4B5D82] mb-1.5"
          >
            Senha
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#4B5D82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Digite sua senha"
              className="glass-input w-full text-base md:text-sm pl-10 pr-3.5 py-2.5 rounded-xl text-[#081940] font-semibold min-h-[44px]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 text-xs font-bold text-rose-900 bg-rose-50/95 border border-rose-300/80 rounded-xl px-3.5 py-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="glossy-pill glossy-pill-blue w-full py-3 px-5 text-sm gap-2 min-h-[48px] mt-2"
        >
          <span>{loading ? "Validando acesso..." : "Entrar no Painel"}</span>
          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-slate-200/75 flex items-start gap-2 text-[11px] text-[#4B5D82] font-semibold leading-relaxed">
        <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <span>
          Os dados da planilha permanecem armazenados{" "}
          <strong className="text-[#081940]">exclusivamente no seu navegador</strong>,
          sem banco de dados em nuvem. Utilize o Backup JSON para transferir entre PCs.
        </span>
      </div>
    </div>
  );
}
