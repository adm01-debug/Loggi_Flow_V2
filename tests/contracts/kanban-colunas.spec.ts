import { describe, expect, it } from "vitest";

import { COLUMNS } from "../../src/pages/KanbanEntregas.colunas";

/**
 * A consulta do kanban devolve toda entrega com `deleted_at` nulo que não esteja
 * `finalizado`. Status sem coluna some da tela sem aviso — era o caso de
 * `aguardando_producao`, `cotacao_frete`, `saiu_entrega` e `ocorrencia`.
 */
const STATUS_NA_QUERY = [
  "aguardando_producao",
  "cotacao_frete",
  "pronto_despacho",
  "nf_emitida",
  "despachado",
  "em_transito",
  "saiu_entrega",
  "entregue",
  "ocorrencia",
] as const;

describe("etapa 028 - kanban cobre todos os status", () => {
  it("nenhum status devolvido pela consulta fica sem coluna", () => {
    const ids = COLUMNS.map((coluna) => coluna.id);
    for (const status of STATUS_NA_QUERY) {
      expect(ids).toContain(status);
    }
  });

  it("as colunas seguem a ordem do fluxo", () => {
    expect(COLUMNS.map((coluna) => coluna.id)).toEqual([...STATUS_NA_QUERY]);
  });

  it("cada coluna tem titulo, icone e cor", () => {
    for (const coluna of COLUMNS) {
      expect(coluna.title.length).toBeGreaterThan(0);
      expect(coluna.icon).toBeTruthy();
      expect(coluna.color.length).toBeGreaterThan(0);
      expect(coluna.bgColor.length).toBeGreaterThan(0);
    }
  });

  it("finalizado fica fora do quadro de proposito", () => {
    expect(COLUMNS.map((coluna) => coluna.id)).not.toContain("finalizado");
  });
});
