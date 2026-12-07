import { describe, expect, it } from "vitest";
import {
  FORM_REVERSA_VAZIO,
  SEM_VINCULO,
  formDeReversa,
  montarPayload,
  parseValorEstorno,
} from "./logisticaReversaForm";
import type { LogisticaReversa } from "./useLogisticaReversaReal";

describe("parseValorEstorno", () => {
  it("vazio vira null (sem estorno)", () => {
    expect(parseValorEstorno("  ")).toEqual({ ok: true, valor: null });
  });

  it.each([
    ["150", 150],
    ["150.5", 150.5],
    ["1.234,56", 1234.56],
    ["99,9", 99.9],
    ["0", 0],
  ])("aceita %s", (texto, valor) => {
    expect(parseValorEstorno(texto)).toEqual({ ok: true, valor });
  });

  it.each(["-10", "abc", "1,234,5", "10.123", "100000000"])(
    "rejeita %s",
    (texto) => {
      expect(parseValorEstorno(texto).ok).toBe(false);
    },
  );
});

describe("montarPayload", () => {
  it("exige motivo", () => {
    const r = montarPayload({ ...FORM_REVERSA_VAZIO, motivo: "  " });
    expect(r).toEqual({ ok: false, erro: "Informe o motivo da solicitação." });
  });

  it("sem vínculo vira null e grava cliente, entrega e estorno quando informados", () => {
    const vazio = montarPayload({ ...FORM_REVERSA_VAZIO, motivo: "Avaria" });
    expect(vazio).toMatchObject({
      ok: true,
      payload: { cliente_id: null, entrega_id: null, valor_estorno: null },
    });

    const cheio = montarPayload({
      ...FORM_REVERSA_VAZIO,
      motivo: " Avaria ",
      cliente_id: "c1",
      entrega_id: "e1",
      valor_estorno: "1.234,50",
    });
    expect(cheio).toMatchObject({
      ok: true,
      payload: {
        motivo: "Avaria",
        cliente_id: "c1",
        entrega_id: "e1",
        valor_estorno: 1234.5,
      },
    });
  });

  it("propaga erro de valor inválido", () => {
    const r = montarPayload({
      ...FORM_REVERSA_VAZIO,
      motivo: "x",
      valor_estorno: "-1",
    });
    expect(r.ok).toBe(false);
  });
});

describe("formDeReversa", () => {
  it("preenche o formulário a partir do registro e usa sentinela sem vínculo", () => {
    const item = {
      id: "1",
      entrega_id: null,
      cliente_id: "c1",
      motivo: "m",
      descricao_detalhada: null,
      status: "pendente",
      prioridade: "alta",
      codigo_rastreio_reverso: null,
      valor_estorno: 12.5,
      created_at: "",
      updated_at: "",
      created_by: null,
    } as LogisticaReversa;
    expect(formDeReversa(item)).toMatchObject({
      cliente_id: "c1",
      entrega_id: SEM_VINCULO,
      valor_estorno: "12.5",
      prioridade: "alta",
    });
  });
});
