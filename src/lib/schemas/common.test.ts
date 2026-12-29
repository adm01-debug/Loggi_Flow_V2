import { describe, expect, it } from "vitest";
import { deliverySchema, statusEntregaSchema } from "./common";

describe("validacao de entrega", () => {
  it("aceita status que existe em entrega_status", () => {
    for (const status of [
      "aguardando_producao",
      "cotacao_frete",
      "em_transito",
      "ocorrencia",
      "finalizado",
    ]) {
      expect(statusEntregaSchema.safeParse(status).success).toBe(true);
    }
  });

  it("recusa status que nunca existiu no enum do banco", () => {
    for (const status of ["atrasado", "cancelado", "coletado"]) {
      expect(statusEntregaSchema.safeParse(status).success).toBe(false);
    }
  });

  it("deliverySchema aceita uma entrega real com status do banco", () => {
    expect(
      deliverySchema.safeParse({
        status: "aguardando_producao",
        valor_frete: 0,
      }).success,
    ).toBe(true);
  });
});
