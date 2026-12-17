import { z } from "zod";
import {
  InvestmentBackupPayload,
  InvestmentPriority,
  InvestmentProject,
  InvestmentStatus,
  PortfolioKind,
} from "@/types/investment";
import { normalizeAreaLabel, normalizeMonthName } from "@/lib/formatters";

export const investmentProjectSchema = z.object({
  id: z.string().trim().min(1),
  launched: z.boolean(),
  factory: z.string().trim().min(1),
  areaOriginal: z.string().trim(),
  areaNormalized: z.string().trim().min(1),
  category: z.string().trim().min(1),
  title: z.string().trim().min(1),
  justification: z.string().trim(),
  priority: z.preprocess((val) => {
    const n = typeof val === "number" ? val : Number.parseInt(String(val ?? ""), 10);
    if (n === 1 || n === 2 || n === 3) return n;
    if (n === 4 || n === 5) return 3;
    return val;
  }, z.union([z.literal(1), z.literal(2), z.literal(3)])),
  status: z.enum([
    "Em estudo",
    "Em cotação",
    "Para aprovação",
    "Aprovado",
    "Em andamento",
    "Concluído",
  ]),
  owner: z.string().trim(),
  forecastMonth: z.string().trim(),
  estimatedValue: z.number().finite().nonnegative(),
  approvedValue: z.number().finite().nonnegative().nullable(),
  q1Value: z.number().finite().nonnegative().nullable(),
  q2Value: z.number().finite().nonnegative().nullable(),
  q3Value: z.number().finite().nonnegative().nullable(),
  q4Value: z.number().finite().nonnegative().nullable(),
  notes: z.string().trim(),
  hasMissingEstimate: z.boolean().optional(),
  excludedFromTotals: z.boolean().optional(),
  isPe: z.boolean().optional(),
  updatedAt: z.string().optional(),
});

export const backupPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  app: z.literal("plano-investimentos-2027"),
  portfolio: z.enum(["investment", "budgeted"]).optional(),
  exportedAt: z.string().optional(),
  projectCount: z.number().int().nonnegative().optional(),
  totalEstimated: z.number().nonnegative().optional(),
  projects: z.array(investmentProjectSchema),
});

export function parseCurrencyCell(raw: string | number | undefined | null): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (!raw) return null;
  const cleaned = raw.replace(/R\$/gi, "").replace(/\s+/g, "").trim();
  if (!cleaned) return null;

  // Detecta formato US-style usado na exportação da planilha: "1,278,204" ou "120,000"
  if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    const num = Number(cleaned.replace(/,/g, ""));
    return Number.isFinite(num) ? num : null;
  }

  // Formato pt-BR com vírgula decimal: "1.278.204,50" ou "120.000,00"
  if (cleaned.includes(",") && cleaned.includes(".")) {
    const normalized =
      cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  if (cleaned.includes(",")) {
    const num = Number(cleaned.replace(",", "."));
    return Number.isFinite(num) ? num : null;
  }

  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const num = Number(cleaned.replace(/\./g, ""));
    return Number.isFinite(num) ? num : null;
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === "," || ch === ";") && !inQuotes && ch === detectSeparator(text)) {
      row.push(field.trim());
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && next === "\n") i++;
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

function detectSeparator(text: string): "," | ";" {
  const headerLine = text.split(/\r?\n/).find((l) => l.includes("Prioridade") || l.includes("ID")) ?? "";
  const commas = (headerLine.match(/,/g) || []).length;
  const semis = (headerLine.match(/;/g) || []).length;
  return semis > commas ? ";" : ",";
}

function normalizeStatus(raw: string | undefined): InvestmentStatus {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "aprovado") return "Aprovado";
  if (s.includes("conclu")) return "Concluído";
  if (s.includes("andamento")) return "Em andamento";
  if (s.includes("aprova")) return "Para aprovação";
  if (s.includes("cota")) return "Em cotação";
  return "Em estudo";
}

function normalizePriority(raw: string | undefined): InvestmentPriority {
  const n = Number.parseInt((raw ?? "").trim(), 10);
  if (n === 1) return 1;
  if (n === 2) return 2;
  return 3;
}

/**
 * Faz o parse de um CSV no formato "PLANO DE INVESTIMENTOS | 2027",
 * ignorando cabeçalhos, linhas vazias e linhas totalizadoras (como INV-108).
 */
export function parseInvestmentsCsv(csvText: string): InvestmentProject[] {
  const rows = parseCsvRows(csvText);
  const headerIdx = rows.findIndex(
    (r) =>
      r.some((c) => c.toLowerCase() === "id") &&
      r.some((c) => c.toLowerCase().includes("prioridade"))
  );
  if (headerIdx === -1) {
    throw new Error(
      "Cabeçalho da planilha não encontrado. Certifique-se de que as colunas ID, Fábrica, Prioridade e Valor estimado (R$) existam."
    );
  }

  const projects: InvestmentProject[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const c = rows[i];
    const id = (c[0] ?? "").trim();
    const factory = (c[2] ?? "").trim().toUpperCase();
    const title = (c[5] ?? "").trim();

    // Ignora linhas vazias (INV-107) ou linha totalizadora (INV-108)
    if (!id || !factory || !title) continue;

    const areaOriginal = (c[3] ?? "").trim();
    const estimatedParsed = parseCurrencyCell(c[11]);

    projects.push({
      id,
      launched: (c[1] ?? "").trim().toLowerCase() === "sim",
      factory,
      areaOriginal,
      areaNormalized: normalizeAreaLabel(areaOriginal),
      category: (c[4] ?? "").trim() || "Outros",
      title,
      justification: (c[6] ?? "").trim(),
      priority: normalizePriority(c[7]),
      status: normalizeStatus(c[8]),
      owner: (c[9] ?? "").trim().replace(/\s+/g, " "),
      forecastMonth: normalizeMonthName(c[10]),
      estimatedValue: estimatedParsed ?? 0,
      approvedValue: parseCurrencyCell(c[12]),
      q1Value: parseCurrencyCell(c[13]),
      q2Value: parseCurrencyCell(c[14]),
      q3Value: parseCurrencyCell(c[15]),
      q4Value: parseCurrencyCell(c[16]),
      notes: (c[17] ?? "").trim(),
      hasMissingEstimate: estimatedParsed === null,
      isPe: false,
    });
  }

  return projects;
}

export function buildBackupPayload(
  projects: InvestmentProject[],
  portfolio: PortfolioKind = "investment"
): InvestmentBackupPayload {
  const totalEstimated = projects.reduce((acc, p) => acc + p.estimatedValue, 0);
  return {
    schemaVersion: 1,
    app: "plano-investimentos-2027",
    portfolio,
    exportedAt: new Date().toISOString(),
    projectCount: projects.length,
    totalEstimated,
    projects,
  };
}

export function parseBackupJson(jsonText: string): InvestmentProject[] {
  const raw = JSON.parse(jsonText) as unknown;
  // Suporta tanto o envelope completo de backup quanto um array direto de projetos
  if (Array.isArray(raw)) {
    const parsedArr = z.array(investmentProjectSchema).safeParse(raw);
    if (!parsedArr.success) {
      throw new Error("Formato de lista JSON inválido para projetos de investimento.");
    }
    return parsedArr.data;
  }

  const parsed = backupPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      "Arquivo JSON incompatível com o backup do Plano de Investimentos 2027."
    );
  }
  return parsed.data.projects;
}

/**
 * Decodifica arquivos CSV/JSON suportando UTF-8 (com ou sem BOM), UTF-16
 * e arquivos ANSI / Windows-1252 gerados pelo Excel em português (Ç, Ã, Õ, –).
 */
export function decodeSpreadsheetBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);

  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  ) {
    return new TextDecoder("utf-8").decode(bytes.subarray(3));
  }

  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  }

  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
