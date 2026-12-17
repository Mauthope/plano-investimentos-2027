import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  buildBackupPayload,
  decodeSpreadsheetBuffer,
  parseBackupJson,
  parseCurrencyCell,
  parseInvestmentsCsv,
} from "@/lib/investments/csv-parser";
import {
  buildCascadeTree,
  DEFAULT_FILTERS,
  filterInvestments,
  getEffectiveApprovedValue,
  getEffectiveEstimatedValue,
  isApprovedStatus,
  STATUS_ORDER,
  summarizeByDimension,
  summarizeByPriority,
  summarizePeProjects,
  tagPortfolio,
} from "@/lib/investments/analytics";

const SAMPLE_CSV = `PLANO DE INVESTIMENTOS | 2027,,,,,,,,,,,,,,,,,
ID,Projeto Lançado,Fábrica,Unidade / Área,Categoria,Investimento / Projeto,Justificativa e benefício esperado,Prioridade,Status,Responsável,Previsão (mês),Valor estimado (R$),Valor aprovado (R$),Jan–Mar (R$),Abr–Jun (R$),Jul–Set (R$),Out–Dez (R$),Observações / decisão necessária
CAP-001,Sim,PLANTA ALFA,SETOR A,Máquinas e equipamentos,AUTOMAÇÃO LINHA 1,Padronização operacional,1,Em estudo,Responsável A,,"R$ 1,250,000",,,,,,"Parcela 2028"
CAP-002,Não,PLANTA BETA,SETOR B ,Infraestrutura,ADEQUAÇÃO PÁTIO,Melhoria estrutural,5,Para aprovação,Responsável B ,Fevereiro,"R$ 450,000",,,,,,
CAP-003,Não,PLANTA GAMA,SETOR C,Tecnologia,SISTEMA SUPERVISÓRIO,Monitoramento remoto,5,Em estudo,Responsável C,Julho,,,,,,,
CAP-004,,,,,,,,,,,,,,,,,
CAP-005,,,,,,,,,,,"R$ 1,700,000",,,,,,`;

describe("csv-parser & analytics", () => {
  it("parses US-style and pt-BR currency formats accurately", () => {
    expect(parseCurrencyCell("R$ 1,250,000")).toBe(1250000);
    expect(parseCurrencyCell("R$ 120,000")).toBe(120000);
    expect(parseCurrencyCell("R$ 1.250.000,50")).toBe(1250000.5);
    expect(parseCurrencyCell("")).toBeNull();
  });

  it("ignores empty and total rows and clamps legacy priorities 4/5 to 3 when parsing CSV", () => {
    const projects = parseInvestmentsCsv(SAMPLE_CSV);
    expect(projects).toHaveLength(3);
    expect(projects[0].estimatedValue).toBe(1250000);
    expect(projects[0].priority).toBe(1);
    expect(projects[1].areaNormalized).toBe("SETOR B");
    expect(projects[1].priority).toBe(3);
    expect(projects[2].hasMissingEstimate).toBe(true);
    expect(projects[2].estimatedValue).toBe(0);
    expect(projects[2].priority).toBe(3);
  });

  it("validates backup JSON roundtrip", () => {
    const projects = parseInvestmentsCsv(SAMPLE_CSV);
    const payload = buildBackupPayload(projects);
    const restored = parseBackupJson(JSON.stringify(payload));
    expect(restored).toHaveLength(3);
    expect(restored[0].id).toBe("CAP-001");
  });

  it("filters by priority and builds cascade tree collapsed-ready", () => {
    const projects = parseInvestmentsCsv(SAMPLE_CSV);
    const onlyP1 = filterInvestments(projects, {
      ...DEFAULT_FILTERS,
      priorities: [1],
    });
    expect(onlyP1).toHaveLength(1);
    expect(onlyP1[0].id).toBe("CAP-001");

    const tree = buildCascadeTree(projects, "priority_factory");
    expect(tree).toHaveLength(2);
    expect(tree[0].key).toBe("P1");
    expect(tree[0].estimatedTotal).toBe(1250000);
  });

  it("excludes checked items from priority, dimension and cascade totals", () => {
    const projects = parseInvestmentsCsv(SAMPLE_CSV);
    projects[0].excludedFromTotals = true;

    const byPriority = summarizeByPriority(projects);
    expect(byPriority).toHaveLength(3);
    expect(byPriority.find((p) => p.priority === 1)?.estimatedTotal).toBe(0);
    expect(byPriority.find((p) => p.priority === 3)?.estimatedTotal).toBe(450000);

    const byFactory = summarizeByDimension(projects, "factory");
    expect(byFactory.find((f) => f.key === "PLANTA ALFA")?.estimatedTotal).toBe(0);

    const tree = buildCascadeTree(projects, "priority_factory");
    expect(tree[0].estimatedTotal).toBe(0);
    expect(tree[1].estimatedTotal).toBe(450000);
  });

  it("validates local confidential seed structure when present on disk", () => {
    const seedPath = path.join(
      process.cwd(),
      "dados-sigilosos",
      "investimentos-2027-inicial.json"
    );
    if (!fs.existsSync(seedPath)) return;

    const raw = fs.readFileSync(seedPath, "utf8");
    const projects = parseBackupJson(raw);
    expect(projects.length).toBeGreaterThan(0);

    const byPriority = summarizeByPriority(projects);
    expect(byPriority).toHaveLength(3);

    const byFactory = summarizeByDimension(projects, "factory");
    expect(byFactory.length).toBeGreaterThan(0);
  });

  it("decodes Windows-1252 Excel CSV bytes with Ç, Ã, Ô and en-dash cleanly", () => {
    const win1252 = new Uint8Array([
      0x53, 0x55, 0x42, 0x53, 0x54, 0x49, 0x54, 0x55, 0x49, 0xc7, 0xc3, 0x4f,
      0x20, 0x96, 0x20, 0x52, 0x4f, 0x42, 0xd4,
    ]);
    expect(decodeSpreadsheetBuffer(win1252.buffer)).toBe("SUBSTITUIÇÃO – ROBÔ");

    const utf8WithBom = new Uint8Array([
      0xef, 0xbb, 0xbf,
      ...new TextEncoder().encode("AQUISIÇÃO DE MÁQUINAS"),
    ]);
    expect(decodeSpreadsheetBuffer(utf8WithBom.buffer)).toBe(
      "AQUISIÇÃO DE MÁQUINAS"
    );
  });

  it("defaults isPe to false, summarizes PE totals excluding unchecked or excluded rows, and filters by PE", () => {
    const projects = parseInvestmentsCsv(SAMPLE_CSV);
    expect(projects.every((p) => p.isPe === false)).toBe(true);
    expect(summarizePeProjects(projects)).toEqual({ count: 0, total: 0 });

    projects[0].isPe = true;
    projects[1].isPe = true;
    projects[1].excludedFromTotals = true;

    expect(summarizePeProjects(projects)).toEqual({ count: 1, total: 1250000 });
    expect(
      filterInvestments(projects, { ...DEFAULT_FILTERS, peFilter: "pe" })
    ).toHaveLength(2);
    expect(
      filterInvestments(projects, { ...DEFAULT_FILTERS, peFilter: "non_pe" })
    ).toHaveLength(1);
  });

  it("merges Proposto + Contratado in one cascade, listing PE items without adding their value and keeping each source portfolio", () => {
    const investment = parseInvestmentsCsv(SAMPLE_CSV);
    const budgeted = parseInvestmentsCsv(SAMPLE_CSV).slice(0, 2);
    investment[0].isPe = true;
    budgeted[0].title = "AUTOMAÇÃO LINHA 1 CONTRATADA";
    budgeted[1].excludedFromTotals = true;

    const combined = [
      ...tagPortfolio(investment, "investment"),
      ...tagPortfolio(budgeted, "budgeted"),
    ];
    const tree = buildCascadeTree(
      filterInvestments(combined, DEFAULT_FILTERS),
      "priority_factory"
    );

    // P1: o PE do Proposto aparece na lista mas não soma, fica só 1.250.000 do Contratado
    // P3: 450.000 do Proposto; o do Contratado está fora dos totais
    expect(tree.map((g) => [g.key, g.count, g.estimatedTotal])).toEqual([
      ["P1", 2, 1250000],
      ["P3", 3, 450000],
    ]);

    // Mesmo código nas duas carteiras: cada item mantém a sua origem
    const sameCode = tree[0].subgroups
      .flatMap((s) => s.projects)
      .filter((p) => p.id === "CAP-001");
    expect(sameCode.map((p) => [p.portfolio, p.title])).toEqual([
      ["investment", "AUTOMAÇÃO LINHA 1"],
      ["budgeted", "AUTOMAÇÃO LINHA 1 CONTRATADA"],
    ]);
  });

  it("accepts Em andamento and Concluído in CSV, backup JSON, cascade and approval rules", () => {
    const csv = SAMPLE_CSV.replace(",1,Em estudo,", ",1,Em Andamento,").replace(
      ",5,Para aprovação,",
      ",5,Concluido,"
    );
    const projects = parseInvestmentsCsv(csv);
    expect(projects.map((p) => p.status)).toEqual([
      "Em andamento",
      "Concluído",
      "Em estudo",
    ]);

    const restored = parseBackupJson(JSON.stringify(buildBackupPayload(projects)));
    expect(restored.map((p) => p.status)).toEqual(projects.map((p) => p.status));

    const tree = buildCascadeTree(projects, "priority_factory");
    expect(tree[0].statusBreakdown).toMatchObject({ emAndamento: 1, concluido: 0 });
    expect(tree[1].statusBreakdown).toMatchObject({ concluido: 1, emEstudo: 1 });

    expect(STATUS_ORDER.filter(isApprovedStatus)).toEqual([
      "Concluído",
      "Em andamento",
      "Aprovado",
    ]);
  });

  it("keeps PE projects out of estimated and approved totals until they are unmarked", () => {
    const [project] = parseInvestmentsCsv(SAMPLE_CSV);
    project.approvedValue = 900000;
    expect(getEffectiveEstimatedValue(project)).toBe(1250000);
    expect(getEffectiveApprovedValue(project)).toBe(900000);

    const pe = { ...project, isPe: true };
    expect(getEffectiveEstimatedValue(pe)).toBe(0);
    expect(getEffectiveApprovedValue(pe)).toBe(0);
    expect(summarizeByPriority([project, pe])[0]).toMatchObject({
      count: 2,
      estimatedTotal: 1250000,
      approvedTotal: 900000,
    });
  });
});
