/**
 * Etapa 062 — NF recusada.
 *
 * A RTE devolve `RefusedInvoice` no evento de recusa. Sem ler o campo a recusa
 * chegava como ocorrência genérica: não se sabia qual nota voltaria e o
 * vendedor só descobria depois.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { recusasDeNf } from "../../supabase/functions/_shared/rodonaves-tracking";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

function blocoSyncTracking(): string {
  const inicio = EDGE.indexOf('case "sync-tracking":');
  return EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
}

const payload = (events: Record<string, unknown>[]) => ({ Data: [{ events }] });

describe("recusas de NF", () => {
  it("lê RefusedInvoice com motivo e data", () => {
    const [recusa] = recusasDeNf(
      payload([
        {
          ProcedaCode: "1",
          Date: "2026-06-19T08:00:00",
          RefusedInvoice: "12345",
          Reason: "Mercadoria divergente",
        },
      ]),
    );
    expect(recusa.nf).toBe("12345");
    expect(recusa.motivo).toBe("Mercadoria divergente");
    expect(recusa.ocorridoEm).toBe("2026-06-19T11:00:00.000Z");
  });

  it("aceita o campo em minúsculo", () => {
    const [recusa] = recusasDeNf(
      payload([{ refusedInvoice: 987, description: "Cliente recusou" }]),
    );
    expect(recusa.nf).toBe("987");
    expect(recusa.motivo).toBe("Cliente recusou");
  });

  it("ignora evento sem RefusedInvoice", () => {
    expect(recusasDeNf(payload([{ EventCode: "1" }]))).toEqual([]);
    expect(recusasDeNf({})).toEqual([]);
  });

  it("devolve a recusa mais recente primeiro", () => {
    const [primeira] = recusasDeNf(
      payload([
        { Date: "2026-06-10", RefusedInvoice: "111" },
        { Date: "2026-06-18", RefusedInvoice: "222" },
      ]),
    );
    expect(primeira.nf).toBe("222");
  });
});

describe("contrato do sync-tracking (etapa 062)", () => {
  it("abre ocorrência de recusa por NF", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("recusasDeNf(trackingData)");
    expect(bloco).toContain("RTE-RECUSA-NF-${recusa.nf}");
    expect(bloco).toContain("recusada ·");
  });

  it("avisa o vendedor no mesmo ciclo da sincronização", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain('destinatario: recusa ? "vendedor" : "operacao"');
    expect(bloco).toContain("devolucaoPendente: true");
  });
});
