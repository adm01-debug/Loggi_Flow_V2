/**
 * Contrato do webhook Rodonaves (etapa 006 do plano de transportadoras).
 *
 * O mapa antigo marcava `1` como entregue (e `1` e transferencia no dicionario
 * canonico) e gravava toda ocorrencia como "atraso". Aqui o codigo passa pelo
 * dicionario e nenhum codigo de ocorrencia vira entrega.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { statusDoWebhook } from "../../supabase/functions/_shared/rodonaves-webhook-status.ts";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-webhook/index.ts"),
  "utf8",
);

describe("status do webhook Rodonaves", () => {
  it("codigo 1 e transferencia, nunca entregue", () => {
    const r = statusDoWebhook({ statusCode: "1" });
    expect(r.status).toBe("em_transito");
    expect(r.tipoOcorrencia).toBeNull();
  });

  it("codigo 6 e a entrega real", () => {
    const r = statusDoWebhook({ statusCode: "6" });
    expect(r.status).toBe("entregue");
  });

  it("codigo 3 e saida para entrega", () => {
    expect(statusDoWebhook({ statusCode: "3" }).status).toBe("saiu_entrega");
  });

  it("serie 80-85 e extravio/parcial, jamais entregue", () => {
    for (const codigo of ["80", "82", "83", "84", "85"]) {
      const r = statusDoWebhook({ statusCode: codigo });
      expect(r.status).toBe("ocorrencia");
      expect(r.tipoOcorrencia).toBe("extravio");
    }
    const parcial = statusDoWebhook({ statusCode: "81" });
    expect(parcial.status).toBe("ocorrencia");
    expect(parcial.tipoOcorrencia).toBe("outros");
  });

  it("procedaCode define o tipo da ocorrencia", () => {
    expect(
      statusDoWebhook({ statusCode: "2", procedaCode: "9" }).tipoOcorrencia,
    ).toBe("extravio");
    expect(
      statusDoWebhook({ statusCode: "2", procedaCode: "8" }).tipoOcorrencia,
    ).toBe("avaria");
    expect(
      statusDoWebhook({ statusCode: "2", procedaCode: "5" }).tipoOcorrencia,
    ).toBe("endereco_incorreto");
    expect(
      statusDoWebhook({ statusCode: "2", procedaCode: "2" }).tipoOcorrencia,
    ).toBe("ausente");
  });

  it("codigo desconhecido e ignorado em vez de chutado", () => {
    const r = statusDoWebhook({ statusCode: "999" });
    expect(r.status).toBeNull();
    expect(r.tipoOcorrencia).toBeNull();

    expect(statusDoWebhook({}).status).toBeNull();
  });

  it("procedaCode operacional nao vira excecao", () => {
    expect(statusDoWebhook({ statusCode: "6", procedaCode: "99" }).status).toBe(
      "entregue",
    );
  });
});

describe("codigo do webhook", () => {
  it("usa o tradutor canonico e nao tem mapa proprio", () => {
    expect(edge).toContain("statusDoWebhook");
    expect(edge).not.toContain("function mapRodonavesStatus");
  });

  it("nao grava tipo de ocorrencia fixo", () => {
    expect(edge).toContain("traduzido.tipoOcorrencia");
    expect(edge).not.toContain('tipo_ocorrencia: "atraso"');
  });

  it("so marca entregue quando a traducao diz entregue", () => {
    expect(edge).toContain('if (newStatus === "entregue")');
    expect(edge).not.toContain("codeNum === 1) return");
  });
});