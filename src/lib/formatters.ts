export function formatCurrency(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "R$ 0";
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return "R$ 0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}M`;
  }
  if (abs >= 1_000) {
    return `R$ ${(value / 1_000).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}k`;
  }
  return formatCurrency(value, 0);
}

export function formatPercent(part: number, total: number, decimals = 1): string {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return "0,0%";
  }
  return `${((part / total) * 100).toLocaleString("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export const MONTHS_ORDER = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

const MONTH_ALIASES: Record<string, string> = {
  janeiro: "Janeiro",
  fevereiro: "Fevereiro",
  marco: "Março",
  março: "Março",
  abril: "Abril",
  maio: "Maio",
  junho: "Junho",
  julho: "Julho",
  agosto: "Agosto",
  setembro: "Setembro",
  outubro: "Outubro",
  novembro: "Novembro",
  dezembro: "Dezembro",
};

export function normalizeMonthName(raw: string | undefined | null): string {
  if (!raw) return "";
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return "";
  return MONTH_ALIASES[cleaned] ?? raw.trim();
}

export function normalizeAreaLabel(raw: string | undefined | null): string {
  if (!raw) return "Sem área definida";
  let s = raw.trim().replace(/\s+/g, " ");
  // Normaliza acentos/grafias inconsistentes da planilha (FÀBRICA -> FÁBRICA, FÁBRICA1/ -> FÁBRICA 1 /)
  s = s.replace(/FÀBRICA/gi, "FÁBRICA");
  s = s.replace(/Fábrica/g, "FÁBRICA");
  s = s.replace(/Fàbrica/g, "FÁBRICA");
  s = s.replace(/FÁBRICA\s*(\d+)\s*\/\s*/gi, "FÁBRICA $1 / ");
  s = s.replace(/FÁBRICA\s*(\d+)$/gi, "FÁBRICA $1");
  return s.toUpperCase();
}
