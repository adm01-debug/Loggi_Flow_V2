/**
 * O que se mede aqui e a PARIDADE com o que o handler aceitava antes do schema:
 * `requireEnum`/`requireString` de `_shared/validate.ts` e a primeira linha de
 * `validarFiltros`. Cada caso abaixo foi conferido contra aquelas regras — um
 * teto, um `.strict()` ou um campo tipado a mais recusaria corpo que hoje passa.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

Deno.test("menor corpo valido de select passa", () => {
  const r = v1.safeParse({ action: "select", table: "clientes" });
  assertEquals(r.success, true);
});

Deno.test("menor corpo valido de rpc passa (sem table)", () => {
  const r = v1.safeParse({ action: "rpc", rpcName: "contar_clientes" });
  assertEquals(r.success, true);
});

Deno.test("action com espaco em volta continua aceito", () => {
  // `requireEnum` compara o texto aparado (`_shared/validate.ts:102`).
  const r = v1.safeParse({ action: " select ", table: "clientes" });
  assertEquals(r.success, true);
});

Deno.test("action fora da lista e recusado em 'action', com um erro so", () => {
  const r = v1.safeParse({ action: "drop", table: "clientes" });
  assertEquals(r.success, false);
  if (!r.success) {
    assertEquals(r.error.issues.length, 1);
    assertEquals(r.error.issues[0].path, ["action"]);
  }
});

Deno.test(
  "action vazia, nula, ausente ou de outro tipo cita so 'action'",
  () => {
    for (const corpo of [
      { action: "", table: "clientes" },
      { action: "   ", table: "clientes" },
      { action: null, table: "clientes" },
      { table: "clientes" },
      { action: 12345, table: "clientes" },
    ]) {
      const r = v1.safeParse(corpo);
      assertEquals(r.success, false);
      if (!r.success) {
        assertEquals(r.error.issues.length, 1);
        assertEquals(r.error.issues[0].path, ["action"]);
      }
    }
  },
);

Deno.test("table ausente, vazia, nula ou de outro tipo cita 'table'", () => {
  for (const table of [undefined, "", "   ", null, 12345]) {
    const r = v1.safeParse({ action: "select", table });
    assertEquals(r.success, false);
    if (!r.success) {
      assertEquals(r.error.issues.length, 1);
      assertEquals(r.error.issues[0].path, ["table"]);
    }
  }
});

Deno.test("rpcName ausente ou vazio cita 'rpcName' quando action e rpc", () => {
  for (const rpcName of [undefined, "", null, 12345]) {
    const r = v1.safeParse({ action: "rpc", rpcName });
    assertEquals(r.success, false);
    if (!r.success) assertEquals(r.error.issues[0].path, ["rpcName"]);
  }
});

Deno.test("campo do outro ramo nao e conferido", () => {
  // `index.ts` le `rpcName` so quando a acao e rpc, e `table` so quando nao e:
  // o campo que o ramo ignora nunca derrubou a requisicao.
  assertEquals(
    v1.safeParse({ action: "select", table: "clientes", rpcName: 123 }).success,
    true,
  );
  assertEquals(
    v1.safeParse({ action: "rpc", rpcName: "contar_clientes", table: 123 })
      .success,
    true,
  );
});

Deno.test("table sem teto de tamanho: 500 caracteres passa", () => {
  // `requireString` so compara comprimento com `opts.maxLength`, que `index.ts`
  // nunca passou. Quem barra tabela desconhecida e a allowlist, nao o tamanho.
  const r = v1.safeParse({ action: "select", table: "t".repeat(500) });
  assertEquals(r.success, true);
});

Deno.test("campo extra passa (passthrough)", () => {
  const r = v1.safeParse({
    action: "select",
    table: "clientes",
    campo_que_nao_existe: "valor",
  });
  assertEquals(r.success, true);
});

Deno.test("campos repassados ao postgrest seguem sem tipo", () => {
  // Medido em `index.ts:253-265`: nenhum deles e conferido hoje.
  const r = v1.safeParse({
    action: "select",
    table: "clientes",
    selectColumns: 123,
    limit: "10",
    offset: "0",
    countMode: 7,
    orderBy: { nao: "texto" },
    ascending: "talvez",
    data: "nao-objeto",
  });
  assertEquals(r.success, true);
});

Deno.test("filters nao-array e recusado em 'filters'", () => {
  for (const filters of [null, "nao-objeto", {}, 7]) {
    const r = v1.safeParse({ action: "select", table: "clientes", filters });
    assertEquals(r.success, false);
    if (!r.success) assertEquals(r.error.issues[0].path, ["filters"]);
  }
});

Deno.test(
  "filters ausente ou array passa: o conteudo e de validarFiltros",
  () => {
    assertEquals(
      v1.safeParse({ action: "select", table: "clientes" }).success,
      true,
    );
    assertEquals(
      v1.safeParse({ action: "select", table: "clientes", filters: [] })
        .success,
      true,
    );
    // Elemento invalido NAO e recusado aqui de proposito: `validarFiltros`
    // (`index.ts:83`) segue sendo a unica fonte das regras de coluna/operador.
    assertEquals(
      v1.safeParse({
        action: "select",
        table: "clientes",
        filters: [{ coluna: "errada" }],
      }).success,
      true,
    );
  },
);
