/**
 * Etapa 015 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: configuração de
 * cotação por transportadora vem do banco (`transportadoras`), com o ambiente
 * como sobreposição de emergência.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONFIG_TRANSPORTADORA_VAZIA,
  limitePesoDoModal,
  normalizarConfigTransportadora,
} from "../../supabase/functions/_shared/carrierConfigTransportadora.ts";
import { lerLimitePesoAereoKg } from "../../supabase/functions/_shared/braspressLimites.ts";
import { normaliza } from "./_fonte";

const fonte = (caminho: string) => normaliza(readFileSync(caminho, "utf8"));

describe("configuração da transportadora no banco (etapa 015)", () => {
  it("lê as colunas da linha de transportadoras", () => {
    const config = normalizarConfigTransportadora({
      codigo_integracao: " braspress ",
      modal_padrao: "R",
      tipo_frete_padrao: 1,
      limite_peso_modal: { A: "750", rodoviario: 5000 },
    });

    expect(config).toEqual({
      codigoIntegracao: "braspress",
      modalPadrao: "R",
      tipoFretePadrao: 1,
      limitePesoModal: { a: 750, rodoviario: 5000 },
    });
  });

  it("linha ausente ou com lixo não estoura a cotação", () => {
    expect(normalizarConfigTransportadora(null)).toEqual(
      CONFIG_TRANSPORTADORA_VAZIA,
    );
    expect(normalizarConfigTransportadora("braspress")).toEqual(
      CONFIG_TRANSPORTADORA_VAZIA,
    );

    const config = normalizarConfigTransportadora({
      codigo_integracao: "   ",
      modal_padrao: "",
      tipo_frete_padrao: 9,
      limite_peso_modal: { a: -1, r: "abc", x: null },
    });
    expect(config).toEqual(CONFIG_TRANSPORTADORA_VAZIA);
  });

  it("o teto do banco vence o teto do ambiente", () => {
    const config = normalizarConfigTransportadora({
      limite_peso_modal: { a: 800 },
    });
    expect(limitePesoDoModal(config, "A", lerLimitePesoAereoKg("500"))).toBe(
      800,
    );
    expect(
      limitePesoDoModal(config, "a", lerLimitePesoAereoKg(undefined)),
    ).toBe(800);
  });

  it("sem linha no banco, o ambiente continua valendo", () => {
    expect(limitePesoDoModal(null, "A", lerLimitePesoAereoKg("500"))).toBe(500);
    expect(limitePesoDoModal(CONFIG_TRANSPORTADORA_VAZIA, "R", 1234)).toBe(
      1234,
    );
  });

  it("gateway e adaptador da Braspress usam a configuração do banco", () => {
    const gateway = fonte("supabase/functions/carrier-gateway/index.ts");
    expect(gateway).toContain('.from("transportadoras")');
    expect(gateway).toContain('.eq("codigo_integracao", slug)');
    expect(gateway).toContain("carrierConfig: configDaTransportadora");

    const registry = fonte("supabase/functions/_shared/carrierRegistry.ts");
    expect(registry).toContain(
      "limitePesoDoModal( context.carrierConfig, modal,",
    );
    expect(registry).toContain('context.carrierConfig?.modalPadrao ?? "R"');
    expect(registry).toContain(
      "Number(dados.tipoFrete ?? context.carrierConfig?.tipoFretePadrao)",
    );
  });
});
