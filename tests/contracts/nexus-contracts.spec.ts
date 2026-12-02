import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  addressSchema,
  carrierSchema,
  COLETA_STATUS,
  deliverySchema,
  ENTREGA_STATUS,
} from "../../supabase/functions/_shared/schemas/common";

// Antes este arquivo definia os schemas dentro dele mesmo e validava a si
// próprio: nenhum código de produção era exercitado (ficha 11-01). Agora importa
// os schemas reais de supabase/functions/_shared/schemas/common.ts e serve de
// gate de deriva contra o enum do banco oficial (ficha 09-11).

/** Enums do banco oficial, como o snapshot de `origin/contexto` os publica. */
const ENUMS_DO_BANCO = {
  entrega_status: [
    "aguardando_producao",
    "pronto_despacho",
    "cotacao_frete",
    "nf_emitida",
    "despachado",
    "em_transito",
    "saiu_entrega",
    "entregue",
    "ocorrencia",
    "finalizado",
  ],
  coleta_status: [
    "aguardando_liberacao",
    "solicitada",
    "em_transito",
    "chegou_expedicao",
    "conferencia_ok",
    "divergencia",
    "finalizada",
  ],
};

describe("schemas compartilhados x banco oficial", () => {
  it("ENTREGA_STATUS é exatamente o enum entrega_status", () => {
    expect([...ENTREGA_STATUS]).toEqual(ENUMS_DO_BANCO.entrega_status);
  });

  it("COLETA_STATUS é exatamente o enum coleta_status", () => {
    expect([...COLETA_STATUS]).toEqual(ENUMS_DO_BANCO.coleta_status);
  });

  it("os status do schema também existem no types.ts gerado do banco", () => {
    const types = readFileSync(
      join(process.cwd(), "src/integrations/supabase/types.ts"),
      "utf8",
    );
    for (const status of ENTREGA_STATUS) {
      expect(types).toContain(`"${status}"`);
    }
  });
});

describe("deliverySchema", () => {
  it("aceita status real do banco", () => {
    const r = deliverySchema.safeParse({
      status: "nf_emitida",
      valor_frete: 125.5,
      previsao_entrega: new Date().toISOString(),
    });
    expect(r.success).toBe(true);
  });

  it("recusa status que não existe no banco", () => {
    for (const invalido of [
      "pendente",
      "coletado",
      "atrasado",
      "cancelado",
      "FLYING_TO_MARS",
    ]) {
      const r = deliverySchema.safeParse({ status: invalido, valor_frete: 1 });
      expect(r.success).toBe(false);
    }
  });

  it("recusa frete negativo e uuid malformado", () => {
    expect(
      deliverySchema.safeParse({ status: "entregue", valor_frete: -1 }).success,
    ).toBe(false);
    expect(
      deliverySchema.safeParse({
        id: "nao-e-uuid",
        status: "entregue",
        valor_frete: 1,
      }).success,
    ).toBe(false);
  });
});

describe("carrierSchema", () => {
  it("aceita CNPJ formatado e com 14 dígitos, como o front", () => {
    expect(
      carrierSchema.safeParse({
        nome_fantasia: "ACME",
        cnpj: "12.345.678/0001-95",
      }).success,
    ).toBe(true);
    expect(
      carrierSchema.safeParse({ nome_fantasia: "ACME", cnpj: "12345678000195" })
        .success,
    ).toBe(true);
  });

  it("recusa CNPJ com formato inválido e nome curto", () => {
    expect(
      carrierSchema.safeParse({ nome_fantasia: "ACME", cnpj: "123" }).success,
    ).toBe(false);
    expect(
      carrierSchema.safeParse({ nome_fantasia: "A", cnpj: "12345678000195" })
        .success,
    ).toBe(false);
  });

  it("homologada tem default false", () => {
    const r = carrierSchema.parse({
      nome_fantasia: "ACME",
      cnpj: "12345678000195",
    });
    expect(r.homologada).toBe(false);
  });
});

describe("addressSchema", () => {
  it("aceita CEP com e sem hífen, como o front", () => {
    const base = {
      logradouro: "Rua das Flores",
      numero: "100",
      bairro: "Centro",
      cidade: "São Paulo",
      estado: "SP",
    };
    expect(addressSchema.safeParse({ ...base, cep: "01310-100" }).success).toBe(
      true,
    );
    expect(addressSchema.safeParse({ ...base, cep: "01310100" }).success).toBe(
      true,
    );
    expect(addressSchema.safeParse({ ...base, cep: "1310-100" }).success).toBe(
      false,
    );
    expect(
      addressSchema.safeParse({ ...base, estado: "São Paulo" }).success,
    ).toBe(false);
  });
});
