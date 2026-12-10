"use client";

import React, { useRef, useState } from "react";
import {
  Activity,
  Cloud,
  Download,
  FileSpreadsheet,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  ShieldCheck,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { SessionUser } from "@/types/auth";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  user: SessionUser;
  projectCount: number;
  syncing: boolean;
  lastSyncedAt: string | null;
  presentationMode: boolean;
  onTogglePresentationMode: () => void;
  onExportBackup: () => void;
  onImportFile: (file: File) => void;
  onOpenPasswordModal: () => void;
  onOpenUsersModal?: () => void;
  onOpenAuditModal?: () => void;
  onLogout: () => Promise<void>;
}

const ROLE_BADGE: Record<SessionUser["role"], string> = {
  director: "Diretoria",
  editor: "Editor",
  viewer: "Leitura",
};

export function AppHeader({
  user,
  projectCount,
  syncing,
  lastSyncedAt,
  presentationMode,
  onTogglePresentationMode,
  onExportBackup,
  onImportFile,
  onOpenPasswordModal,
  onOpenUsersModal,
  onOpenAuditModal,
  onLogout,
}: AppHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDirector = user.role === "director";
  const canEdit = user.role !== "viewer";

  const savedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
      e.target.value = "";
    }
  };

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="glass-panel sticky top-0 z-40">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.csv,application/json,text/csv"
        className="hidden"
        onChange={handleFileChange}
      />

      <div
        className={cn(
          presentationMode ? "max-w-[1640px]" : "max-w-[1440px]",
          "mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 transition-all"
        )}
      >
        {/* Identidade */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0F2B7B] via-[#2563EB] to-[#00D2FF] flex items-center justify-center text-white shadow-[0_10px_22px_-6px_rgba(15,43,123,0.5)] ring-2 ring-white/80 shrink-0">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-extrabold text-sm sm:text-lg tracking-tight text-[#081940] truncate">
                Investimentos <span className="text-[#2563EB]">2027</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 bg-teal-500/12 text-teal-900 border-teal-400/45 backdrop-blur-md">
                {syncing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Cloud className="w-3 h-3" />
                )}
                {syncing ? "Salvando..." : `Supabase (${projectCount})`}
              </span>
            </div>
            <p className="text-[11px] font-semibold text-[#52658B] hidden md:flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-3 h-3 text-teal-700 shrink-0" />
              <span>
                <strong className="text-[#081940]">{user.displayName}</strong> (
                {ROLE_BADGE[user.role]})
                {savedTime ? ` • Sincronizado às ${savedTime}` : " • Online"}
              </span>
            </p>
          </div>
        </div>

        {/* Navegação Desktop */}
        <div className="hidden lg:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePresentationMode}
            className={cn(
              "glossy-pill px-3.5 py-2 text-xs gap-1.5 min-h-[42px]",
              presentationMode ? "glossy-pill-amber" : "glossy-pill-navy"
            )}
            title={
              presentationMode
                ? "Sair da tela cheia"
                : "Ativar Modo Apresentação em tela cheia"
            }
          >
            {presentationMode ? (
              <>
                <Minimize2 className="w-4 h-4 shrink-0" />
                <span>Sair Tela Cheia</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>Apresentar</span>
              </>
            )}
          </button>

          {isDirector && onOpenAuditModal && (
            <button
              type="button"
              onClick={onOpenAuditModal}
              className="glossy-pill glossy-pill-white px-3 py-2 text-xs gap-1.5 min-h-[42px]"
              title="Ver quem editou ou acessou o painel"
            >
              <History className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>Atividade</span>
            </button>
          )}

          {isDirector && onOpenUsersModal && (
            <button
              type="button"
              onClick={onOpenUsersModal}
              className="glossy-pill glossy-pill-white px-3 py-2 text-xs gap-1.5 min-h-[42px]"
              title="Criar e gerenciar usuários"
            >
              <Users className="w-4 h-4 text-[#0F2B7B] shrink-0" />
              <span>Usuários</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportBackup}
            disabled={projectCount === 0}
            className="glossy-pill glossy-pill-emerald px-3 py-2 text-xs gap-1.5 min-h-[42px]"
            title="Baixar Backup JSON do banco online"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Backup JSON</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="glossy-pill glossy-pill-white px-3 py-2 text-xs gap-1.5 min-h-[42px]"
              title="Importar Backup JSON ou Planilha CSV para o Supabase"
            >
              <Upload className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span>Importar</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPasswordModal}
            className="glossy-pill glossy-pill-white px-3 py-2 text-xs gap-1.5 min-h-[42px]"
            title="Alterar minha senha"
          >
            <KeyRound className="w-4 h-4 text-[#4B5D82] shrink-0" />
            <span>Senha</span>
          </button>

          <button
            type="button"
            onClick={handleLogoutClick}
            disabled={loggingOut}
            className="glossy-pill glossy-pill-red px-3 py-2 text-xs gap-1.5 min-h-[42px]"
            title="Encerrar sessão"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair</span>
          </button>
        </div>

        {/* Ações Mobile / Tablet */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePresentationMode}
            className={cn(
              "glossy-pill px-3 py-2 text-xs gap-1 min-h-[44px]",
              presentationMode ? "glossy-pill-amber" : "glossy-pill-navy"
            )}
          >
            {presentationMode ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
            <span>{presentationMode ? "Sair Tela" : "Apresentar"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="glossy-pill glossy-pill-white w-11 h-11 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-2.5 shadow-lg">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100 text-xs">
            <div>
              <p className="font-extrabold text-[#081940]">
                {user.displayName} (@{user.username})
              </p>
              <p className="font-semibold text-[#4B5D82]">
                Perfil: {ROLE_BADGE[user.role]} • {projectCount} projetos online no Supabase
              </p>
            </div>
          </div>

          {isDirector && onOpenAuditModal && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuditModal();
              }}
              className="glossy-pill glossy-pill-white w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
            >
              <History className="w-4 h-4 text-[#2563EB]" />
              <span>Atividade de Edições</span>
            </button>
          )}

          {isDirector && onOpenUsersModal && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenUsersModal();
              }}
              className="glossy-pill glossy-pill-white w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
            >
              <Users className="w-4 h-4 text-[#0F2B7B]" />
              <span>Gerenciar Usuários</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onExportBackup();
            }}
            disabled={projectCount === 0}
            className="glossy-pill glossy-pill-emerald w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            <span>Baixar Backup JSON</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                fileInputRef.current?.click();
              }}
              className="glossy-pill glossy-pill-white w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#2563EB]" />
              <span>Importar Backup JSON / CSV</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPasswordModal();
              }}
              className="glossy-pill glossy-pill-white w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
            >
              <KeyRound className="w-4 h-4" />
              <span>Senha</span>
            </button>

            <button
              type="button"
              onClick={handleLogoutClick}
              disabled={loggingOut}
              className="glossy-pill glossy-pill-red w-full py-2.5 px-4 text-xs gap-2 min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
