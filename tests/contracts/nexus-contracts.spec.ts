import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Constants } from "../../src/integrations/supabase/types";
import { blocoDe } from "./_fonte";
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
//
// Até 2026-12-02 o "lado banco" deste gate era uma lista escrita à mão AQUI
// (const ENUMS_DO_BANCO): duas cópias manuais dentro do mesmo repo comparadas
// entre si. Nada vinha do banco, então valor novo ou renomeado no enum passava
// verde. O único teste que lia o arquivo gerado fazia
// `expect(types).toContain('"em_transito"')` — presença em qualquer lugar de um
// arquivo de ~6,5k linhas, e `em_transito`/`entregue` também aparecem em
// coleta_status e frete_interno_status, então passava mesmo se o valor tivesse
// saído de entrega_status. Agora o lado banco sai de
// src/integrations/supabase/types.ts, que o Supabase gera do banco oficial.

const fonte = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

/**
 * A metade "união de tipos" do types.ts: tudo ANTES de `export const Constants`.
 *
 * O arquivo publica `Enums: {` duas vezes — a união de tipos e o array de
 * runtime em `Constants`. Sem este corte, ler o bloco `Enums` do arquivo
 * inteiro deixava o gate ambíguo: com a âncora da união em outra forma, ele
 * caía no `Enums` de dentro de `Constants` e o terceiro teste virava
 * `Constants` contra `Constants` — tautologia sempre verde, mesmo com valor
 * novo na união. Devolve "" se a divisa sumir, e aí `blocoDe` devolve "" e o
 * teste reprova.
 */
const uniaoDeTipos = (fonteTypes: string): string => {
  const divisa = fonteTypes.indexOf("export const Constants");
  return divisa === -1 ? "" : fonteTypes.slice(0, divisa);
};

/**
 * Valores de um enum do banco, lidos da união de tipos
 * `Database["public"]["Enums"]` de src/integrations/supabase/types.ts.
 *
 * Ancorado no nome do enum: só o bloco daquele enum é lido, nada de busca
 * solta pelo arquivo. Devolve [] se a âncora não existir — o teste reprova.
 */
const enumDoBanco = (
  nome: string,
  fonteTypes = fonte("src/integrations/supabase/types.ts"),
): string[] => {
  const linhas = blocoDe(uniaoDeTipos(fonteTypes), "Enums").split("\n");
  const inicio = linhas.findIndex((l) => new RegExp(`^\\s*${nome}:`).test(l));
  if (inicio === -1) return [];
  const resto = linhas.slice(inicio + 1);
  const fim = resto.findIndex((l) => /^\s*\w+:/.test(l));
  const corpo = [linhas[inicio], ...(fim === -1 ? resto : resto.slice(0, fim))];
  return [...corpo.join("\n").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
};

describe("schemas compartilhados x banco oficial", () => {
  // `toEqual` em array cobre as duas direções e a ordem: valor sobrando no
  // schema e valor novo no banco que o schema não tem reprovam igual.
  it("ENTREGA_STATUS é exatamente o enum entrega_status do banco", () => {
    const doBanco = enumDoBanco("entrega_status");
    expect(doBanco.length).toBeGreaterThan(0);
    expect([...ENTREGA_STATUS]).toEqual(doBanco);
  });

  it("COLETA_STATUS é exatamente o enum coleta_status do banco", () => {
    const doBanco = enumDoBanco("coleta_status");
    expect(doBanco.length).toBeGreaterThan(0);
    expect([...COLETA_STATUS]).toEqual(doBanco);
  });

  // O types.ts publica cada enum duas vezes: a união de tipos (lida acima) e o
  // array de runtime em `Constants`. Divergência entre as duas metades = arquivo
  // editado à mão, ou seja deixou de ser o gerado do banco.
  it("as duas metades do types.ts concordam (união de tipos x Constants)", () => {
    for (const nome of ["entrega_status", "coleta_status"] as const) {
      expect(enumDoBanco(nome)).toEqual([...Constants.public.Enums[nome]]);
    }
  });

  // Drible medido em 2026-12-02: a leitura pegava a PRIMEIRA ocorrência
  // literal de `Enums: {` no arquivo inteiro. Com a âncora da união em outra
  // forma (`Enums: /* ... */ {`, `Enums:{`, outra indentação do gerador) ela
  // caía em silêncio no `Enums: {` de dentro de `Constants`: o lado "banco"
  // passava a ser o próprio `Constants`, valor novo só na união ficava
  // invisível e o terceiro teste virava tautologia. Agora o lado banco sai só
  // da metade união, e a âncora é tolerante a formato.
  it("deriva só na união é vista, mesmo com a âncora em outra forma", () => {
    const original = fonte("src/integrations/supabase/types.ts");
    const divisa = original.indexOf("export const Constants");
    const driblado =
      original
        .slice(0, divisa)
        .replace("Enums: {", "Enums: /* gerador novo */ {")
        .replace('| "finalizado"', '| "finalizado"\n        | "extraviado"') +
      original.slice(divisa);

    const lido = enumDoBanco("entrega_status", driblado);
    // Leu a união (tem o valor novo), não o Constants (que não tem).
    expect(lido).toContain("extraviado");
    expect([...Constants.public.Enums.entrega_status]).not.toContain(
      "extraviado",
    );
    // E o gate reprova esse arquivo, em vez de ficar verde.
    expect([...ENTREGA_STATUS]).not.toEqual(lido);
  });

  // Sem a metade união — ou sem a divisa `export const Constants` — não há
  // lado banco: tem de dar [] e reprovar, nunca cair no array de runtime.
  it("união ausente dá [] em vez de cair no Constants", () => {
    const original = fonte("src/integrations/supabase/types.ts");
    const semDivisa = original.replace("export const Constants", "const X");
    expect(enumDoBanco("entrega_status", semDivisa)).toEqual([]);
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
