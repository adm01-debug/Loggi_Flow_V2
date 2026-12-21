/**
 * Contrato do tomador do frete (etapa 065 do plano Braspress).
 *
 * A Braspress casa a consulta de rastreio pelo CNPJ de quem contratou o frete.
 * Antes disso o `braspress-sync` mandava sempre o CNPJ do cliente, então o
 * frete CIF (que quem paga é a Promo) corria o risco de não ser encontrado.
 *
 * O CNPJ da Promo vem do secret `BRASPRESS_CNPJ_TOMADOR`. Sem ele a regra
 * devolve o CNPJ do cliente — o comportamento anterior — em vez de mandar vazio
 * e perder o rastreio inteiro; a function registra o aviso no log.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  documentoDoTomador,
  faltaCnpjDoTomador,
} from "../../supabase/functions/_shared/carrierRastreioSync.ts";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/braspress-sync/index.ts"),
  "utf8",
);

const CLIENTE = "11222333000181";
const PROMO = "99888777000166";

describe("etapa 065 — de quem é o CNPJ tomador", () => {
  it("CIF usa o CNPJ da Promo", () => {
    expect(
      documentoDoTomador({
        tipoFrete: "cif",
        cnpjCliente: CLIENTE,
        cnpjProprio: PROMO,
      }),
    ).toBe(PROMO);
  });

  it("cortesia também é frete da Promo", () => {
    expect(
      documentoDoTomador({
        tipoFrete: "cortesia",
        cnpjCliente: CLIENTE,
        cnpjProprio: PROMO,
      }),
    ).toBe(PROMO);
  });

  it("FOB usa o CNPJ do cliente, mesmo com o secret configurado", () => {
    expect(
      documentoDoTomador({
        tipoFrete: "fob",
        cnpjCliente: CLIENTE,
        cnpjProprio: PROMO,
      }),
    ).toBe(CLIENTE);
  });

  it("tipo ausente não muda o comportamento antigo", () => {
    expect(
      documentoDoTomador({
        tipoFrete: null,
        cnpjCliente: CLIENTE,
        cnpjProprio: PROMO,
      }),
    ).toBe(CLIENTE);
  });

  it("sem o secret, CIF cai no CNPJ do cliente em vez de ficar vazio", () => {
    expect(
      documentoDoTomador({
        tipoFrete: "cif",
        cnpjCliente: CLIENTE,
        cnpjProprio: null,
      }),
    ).toBe(CLIENTE);
  });

  it("sem CNPJ nenhum devolve null, não string vazia", () => {
    expect(
      documentoDoTomador({
        tipoFrete: "cif",
        cnpjCliente: "   ",
        cnpjProprio: "",
      }),
    ).toBeNull();
  });

  it("maiúscula e espaço no tipo não escapam da regra", () => {
    expect(
      documentoDoTomador({
        tipoFrete: " CIF ",
        cnpjCliente: CLIENTE,
        cnpjProprio: PROMO,
      }),
    ).toBe(PROMO);
  });
});

describe("etapa 065 — aviso de secret ausente", () => {
  it("acusa falta só quando o frete é da Promo", () => {
    expect(faltaCnpjDoTomador({ tipoFrete: "cif", cnpjProprio: null })).toBe(
      true,
    );
    expect(faltaCnpjDoTomador({ tipoFrete: "cortesia", cnpjProprio: "" })).toBe(
      true,
    );
    expect(faltaCnpjDoTomador({ tipoFrete: "fob", cnpjProprio: null })).toBe(
      false,
    );
    expect(faltaCnpjDoTomador({ tipoFrete: "cif", cnpjProprio: PROMO })).toBe(
      false,
    );
  });

  it("a function lê o secret e avisa quando ele falta", () => {
    expect(edge).toContain('Deno.env.get("BRASPRESS_CNPJ_TOMADOR")');
    expect(edge).toContain("faltaCnpjDoTomador");
    expect(edge).toContain("BRASPRESS_CNPJ_TOMADOR ausente");
  });

  it("a fila traz tipo_frete, senão a regra nunca veria o tipo", () => {
    expect(edge).toContain("tipo_frete");
  });
});
