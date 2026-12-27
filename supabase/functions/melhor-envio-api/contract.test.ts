/**
 * Contrato v1 ligado ao handler: o que o schema recusa e exatamente o que o
 * `index.ts` ja recusava (em 400 ou em 500), e nada do que ele aceitava.
 *
 * Medido em 2026-12-27 lendo `index.ts`; cada caso cita a linha que o sustenta.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ACOES, ACOES_QUE_LEEM_PARAMS, v1 } from "./contract.ts";

Deno.test("menor corpo valido: so a acao, sem params", () => {
  // `listarTransportadoras` nao le `params` (`index.ts`: url fixa).
  assertEquals(v1.safeParse({ action: "listarTransportadoras" }).success, true);
});

Deno.test("acao desconhecida e recusada em `action`", () => {
  const r = v1.safeParse({ action: "__invalid__" });
  assertEquals(r.success, false);
  if (!r.success) {
    assertEquals(r.error.issues.length, 1);
    assertEquals(r.error.issues[0].path, ["action"]);
  }
});

Deno.test(
  "acao ausente, nula, vazia ou de outro tipo e recusada em `action`",
  () => {
    for (const action of [undefined, null, "", 12345, {}]) {
      const r = v1.safeParse(action === undefined ? {} : { action });
      assertEquals(r.success, false, String(action));
      if (!r.success) assertEquals(r.error.issues[0].path, ["action"]);
    }
  },
);

Deno.test(
  "acao com espaco em volta continua recusada (o switch nao aparava)",
  () => {
    // Nada de `.trim()`: `" ambiente"` nunca casou com nenhum `case`.
    assertEquals(v1.safeParse({ action: " ambiente" }).success, false);
  },
);

Deno.test(
  "params ausente ou nulo e recusado so nas acoes que o desreferenciam",
  () => {
    for (const action of ACOES) {
      const esperado = !ACOES_QUE_LEEM_PARAMS.has(action);
      assertEquals(
        v1.safeParse({ action }).success,
        esperado,
        `${action} sem params`,
      );
      const comNulo = v1.safeParse({ action, params: null });
      assertEquals(comNulo.success, esperado, `${action} com params null`);
      if (!comNulo.success)
        assertEquals(comNulo.error.issues[0].path, ["params"]);
    }
  },
);

Deno.test("params de outro tipo continua aceito: o handler encaminha", () => {
  // `("abc").id` e `undefined`: a URL sai com "undefined" e a requisicao vai ao
  // parceiro. Recusar aqui tiraria do ar um corpo hoje aceito.
  for (const params of ["abc", 42, true, [], {}]) {
    assertEquals(
      v1.safeParse({ action: "infoEtiqueta", params }).success,
      true,
      JSON.stringify(params),
    );
  }
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(v1.safeParse(corpo).success, false, String(corpo));
  }
});

Deno.test("campo extra e useSandbox de qualquer tipo nao derrubam", () => {
  assertEquals(
    v1.safeParse({ action: "listarLojas", useSandbox: "talvez", extra: 1 })
      .success,
    true,
  );
});

Deno.test("toda acao do switch esta na lista e vice-versa", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const noSwitch = new Set(
    [...fonte.matchAll(/^\s*case "([a-zA-Z]+)":/gm)].map((m) => m[1]),
  );
  const noContrato = new Set<string>(ACOES);
  // `ambiente` e atendida antes do `switch`, por isso nao tem `case`.
  noContrato.delete("ambiente");
  assertEquals([...noContrato].sort(), [...noSwitch].sort());
});
