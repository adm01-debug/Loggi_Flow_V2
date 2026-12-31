import { describe, expect, it } from "vitest";

import { CREDENCIAIS_POR_INTEGRACAO } from "@/lib/credenciaisTransportadora";
import {
  chavesDaTela,
  SEGREDOS_POR_TRANSPORTADORA,
} from "../../supabase/functions/_shared/carrierCredentials";

/**
 * E107: a tela sugeria "usuario, senha, token" e o servidor so procura
 * `RODONAVES_USERNAME` e afins: a credencial era gravada e ninguem a lia.
 */
describe("E107 - a ficha oferece as chaves que o servidor le", () => {
  it.each(Object.keys(SEGREDOS_POR_TRANSPORTADORA))("%s", (slug) => {
    const naTela = CREDENCIAIS_POR_INTEGRACAO[slug.replaceAll("-", "_")] ?? [];
    expect(naTela.map((c) => c.chave)).toEqual(chavesDaTela(slug));
  });

  it("a URL base nunca vem da tela", () => {
    expect(chavesDaTela("braspress")).toEqual([
      "BRASPRESS_USER",
      "BRASPRESS_PASS",
    ]);
  });
});
