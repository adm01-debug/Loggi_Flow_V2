import { describe, expect, it } from "vitest";

import {
  chavesDeSegredo,
  credenciaisConfiguradas,
  resumoDaTransportadora,
  SEGREDOS_POR_TRANSPORTADORA,
} from "../../supabase/functions/_shared/carrierCredentials";

/**
 * A ficha "API" do cadastro de transportadora pedia endpoint, chave, usuario e
 * senha e gravava tudo em `transportadoras.credentials`, que a tela lia de
 * volta: a credencial ficava legivel no navegador e ninguem a usava, porque as
 * edges ja leem `Deno.env` (rodonaves-api:244, lalamove-tracking:64,
 * melhor-envio-api:78). Etapa 031 do PLANO_TRANSPORTADORAS_200_ETAPAS.
 */
describe("etapa 031 - credenciais so no servidor", () => {
  it("cada transportadora com API declara as chaves de segredo que a edge le", () => {
    expect(SEGREDOS_POR_TRANSPORTADORA["rodonaves"]).toEqual([
      "RODONAVES_USERNAME",
      "RODONAVES_PASSWORD",
    ]);
    expect(SEGREDOS_POR_TRANSPORTADORA["lalamove"]).toEqual([
      "LALAMOVE_API_KEY",
      "LALAMOVE_API_SECRET",
    ]);
    expect(SEGREDOS_POR_TRANSPORTADORA["melhor-envio"]).toEqual([
      "MELHOR_ENVIO_TOKEN",
    ]);
  });

  it("transportadora sem integracao nao pede segredo nenhum", () => {
    expect(chavesDeSegredo("frota")).toEqual([]);
    expect(chavesDeSegredo("transportadora-nova")).toEqual([]);
    expect(credenciaisConfiguradas("frota", {}).configurado).toBe(false);
  });

  it("tudo configurado conta como configurado e nao revela o valor", () => {
    const resumo = credenciaisConfiguradas("rodonaves", {
      RODONAVES_USERNAME: "usuario-real",
      RODONAVES_PASSWORD: "senha-real",
    });
    expect(resumo.configurado).toBe(true);
    expect(resumo.faltando).toEqual([]);
    expect(JSON.stringify(resumo)).not.toContain("senha-real");
    expect(JSON.stringify(resumo)).not.toContain("usuario-real");
  });

  it("placeholder, vazio, espacos e <entre_sinais> contam como faltando", () => {
    const resumo = credenciaisConfiguradas("lalamove", {
      LALAMOVE_API_KEY: "PLACEHOLDER_NEEDS_SETUP",
      LALAMOVE_API_SECRET: "<LALAMOVE_API_SECRET>",
    });
    expect(resumo.configurado).toBe(false);
    expect(resumo.faltando).toEqual(["LALAMOVE_API_KEY", "LALAMOVE_API_SECRET"]);
  });

  it("faltando so uma das chaves continua nao configurado", () => {
    const resumo = credenciaisConfiguradas("melhor-envio", {
      MELHOR_ENVIO_TOKEN: "   ",
    });
    expect(resumo.configurado).toBe(false);
    expect(resumo.faltando).toEqual(["MELHOR_ENVIO_TOKEN"]);
  });

  it("o resumo da transportadora diz configurado / nao configurado sem vazar valor", () => {
    const resumo = resumoDaTransportadora("rodonaves", {
      RODONAVES_USERNAME: "u",
      RODONAVES_PASSWORD: "p",
    });
    expect(resumo.slug).toBe("rodonaves");
    expect(resumo.chaves).toEqual(["RODONAVES_USERNAME", "RODONAVES_PASSWORD"]);
    expect(resumo.configurado).toBe(true);
    expect(resumo.texto).toBe("configurado");
    expect(resumoDaTransportadora("rodonaves", {}).texto).toBe(
      "não configurado",
    );
  });
});

function desconhecida(): string {
  return "transportadora-nova";
}