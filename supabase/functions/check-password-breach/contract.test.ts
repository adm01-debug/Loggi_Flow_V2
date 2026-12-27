/**
 * Contrato v1 do `check-password-breach`: o que o schema recusa e, na outra
 * metade, o que ele continua aceitando.
 *
 * Duas camadas de proposito. A primeira mede o schema sozinho (`v1.safeParse`),
 * que e o unico lugar onde o formato do prefixo ainda vive. A segunda mede o
 * schema LIGADO ao handler: ate 2026-12-26 nenhum teste do repo provava a
 * ligacao desta funcao — medido com `deno test
 * _shared/harnessContrato/contratoDeEntrada.test.ts`, que gerava 93 casos e
 * nenhum com o nome desta funcao, porque ela seguia em `SEM_SCHEMA_LIGADO`.
 *
 * O `fetch` so e trocado no caso valido: a validacao do corpo roda ANTES do
 * limite de taxa e da HIBP (`index.ts:51-74`), entao corpo invalido nao toca a
 * rede. O corpo valido toca as duas coisas, e o stub responde por elas para que
 * o teste nao dependa de `rate_limit_logs` nem da api.pwnedpasswords.com.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");

const { handler } = await import("./index.ts");

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

const fetchOriginal = globalThis.fetch;

async function chamar(
  corpo: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  globalThis.fetch = ((entrada: string | URL | Request) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada);
    if (url.includes("api.pwnedpasswords.com")) {
      return Promise.resolve(
        new Response("0018A45C4D1DEF81644B54AB7F969B88D65:1\n"),
      );
    }
    return Promise.resolve(Response.json([]));
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("https://teste.local/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corpo),
      }),
    );
    const texto = await res.text();
    return { status: res.status, json: texto ? JSON.parse(texto) : {} };
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

// --- schema sozinho ---

Deno.test("prefixo de 5 hex passa, em maiuscula e em minuscula", () => {
  for (const prefix of ["ABCDE", "abcde", "00000", "9f1A2"]) {
    assertEquals(v1.safeParse({ prefix }).success, true, prefix);
  }
});

Deno.test(
  "prefixo fora do formato e recusado, com um unico erro no campo",
  () => {
    // Cada um destes ja era recusado pelo `if` antigo, que testava o mesmo regex
    // no mesmo valor cru. Um erro por campo: sem `.min()`/`.max()` o `""` nao
    // gera dois objetos no mesmo path.
    for (const prefix of ["", "ABC", "ABCDEF", "ABCDG", " ABCDE", "ABCDE "]) {
      assertEquals(
        caminhos({ prefix }),
        ["prefix"],
        `deveria recusar so em prefix: ${JSON.stringify(prefix)}`,
      );
    }
  },
);

Deno.test("prefix ausente, nulo ou de outro tipo e recusado em prefix", () => {
  assertEquals(caminhos({}), ["prefix"]);
  assertEquals(caminhos({ prefix: null }), ["prefix"]);
  assertEquals(caminhos({ prefix: 12345 }), ["prefix"]);
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", [1]]) {
    assertEquals(v1.safeParse(corpo).success, false, JSON.stringify(corpo));
  }
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // O handler le so `prefix`. O smoke test desta funcao manda `__fuzz__`.
  assertEquals(v1.safeParse({ prefix: "ABCDE", __fuzz__: true }).success, true);
});

// --- schema ligado ao handler ---

Deno.test("menor corpo valido nao e recusado pelo schema", async () => {
  const { status, json } = await chamar({ prefix: "ABCDE" });
  assert(
    status !== 422,
    `o schema recusou o proprio payload minimo: ${JSON.stringify(json)}`,
  );
  assertEquals(status, 200);
});

Deno.test(
  "payload invalido sai 422 no envelope unico com o campo certo",
  async () => {
    for (const corpo of [
      {},
      { prefix: 12345 },
      { prefix: null },
      { prefix: "" },
    ]) {
      const { status, json } = await chamar(corpo);
      assertEquals(status, 422, JSON.stringify(corpo));
      assertEquals(json.code, "VALIDATION_FAILED", JSON.stringify(corpo));
      const fields = json.fields as { path: string }[];
      assertEquals(
        fields.map((f) => f.path),
        ["prefix"],
        JSON.stringify(corpo),
      );
    }
  },
);
