import React from "react";
import { ShieldCheck } from "lucide-react";

export function AppFooter() {
  return (
    <footer className="border-t border-white/75 bg-white/45 backdrop-blur-md py-5 text-center text-xs text-[#52658B] mt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
          <span className="font-bold text-[#081940]">Plano de Investimentos 2027</span>
          <span className="hidden sm:inline text-[#0B1B3F]/20">/</span>
          <span>CAPEX Industrial — Consolidação Executiva por Prioridade</span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[#4B5D82] font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
          <span>Dados armazenados localmente no seu navegador (sem banco externo)</span>
        </div>
      </div>
    </footer>
  );
}
