/**
 * Etapa 061 — reagendamento de entrega.
 *
 * A RTE manda a nova data combinada em `NewDateSchedule` e o motivo em
 * `Reason` no próprio evento. Antes isso era descartado: a nova data só
 * aparecia no pedido se alguém digitasse a previsão à mão.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reagendamentosDosEventos } from "../../supabase/functions/_shared/rodonaves-tracking";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

function blocoSyncTracking(): string {
  const inicio = EDGE.indexOf('case "sync-tracking":');
  return EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
}

const payload = (events: Record<string, unknown>[]) => ({ Data: [{ events }] });

describe("reagendamentos do rastreio", () => {
  it("lê NewDateSchedule e Reason do evento", () => {
    const [reagendamento] = reagendamentosDosEventos(
      payload([
        {
          EventCode: "19",
          Date: "2026-06-19T08:00:00",
          NewDateSchedule: "2026-06-23T00:00:00",
          Reason: "Cliente ausente",
        },
      ]),
    );
    expect(reagendamento.novaData).toBe("2026-06-23T03:00:00.000Z");
    expect(reagendamento.ocorridoEm).toBe("2026-06-19T11:00:00.000Z");
    expect(reagendamento.motivo).toBe("Cliente ausente");
  });

  it("aceita a data no formato do portal (dd/mm/aaaa)", () => {
    const [reagendamento] = reagendamentosDosEventos(
      payload([{ ProcedaCode: "117", NewDateSchedule: "23/06/2026" }]),
    );
    expect(reagendamento.novaData).toBe("2026-06-23T03:00:00.000Z");
    expect(reagendamento.motivo).toBeNull();
  });

  it("ignora evento sem nova data", () => {
    expect(
      reagendamentosDosEventos(payload([{ EventCode: "1", Date: "2026-06-19" }])),
    ).toEqual([]);
    expect(reagendamentosDosEventos({})).toEqual([]);
  });

  it("devolve o reagendamento mais recente primeiro", () => {
    const [primeiro] = reagendamentosDosEventos(
      payload([
        {
          EventCode: "19",
          Date: "2026-06-10T08:00:00",
          NewDateSchedule: "2026-06-12T00:00:00",
        },
        {
          EventCode: "19",
          Date: "2026-06-18T08:00:00",
          NewDateSchedule: "2026-06-24T00:00:00",
        },
      ]),
    );
    expect(primeiro.novaData).toBe("2026-06-24T03:00:00.000Z");
  });
});

describe("contrato do sync-tracking (etapa 061)", () => {
  it("atualiza a previsão do pedido com a nova data", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("reagendamentosDosEventos(trackingData)");
    expect(bloco).toContain('update({ previsao_entrega: reagendamento.novaData })');
    expect(bloco).toContain("reagendados.push(");
    // Etapa 055: o retorno ganhou `consultadas` e `modo`; o reagendamento
    // continua sendo reportado junto com as atualizações.
    expect(bloco).toContain("updates,");
    expect(bloco).toContain("reagendados");
  });

  it("não regrava a previsão quando nada mudou", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("reagendamento.novaData !== previsaoAtual");
  });
});
