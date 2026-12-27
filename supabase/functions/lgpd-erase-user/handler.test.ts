/**
 * Prova de que o schema esta LIGADO ao handler: payload invalido sai no
 * envelope unico (422 `VALIDATION_FAILED` com `fields[].path`) e o menor corpo
 * valido NAO e recusado pelo schema.
 *
 * O `fetch` e trocado aqui dentro porque esta funcao le o papel do chamador na
 * tabela `user_roles` ANTES de validar o corpo. O stub do harness
 * (`_shared/harnessContrato/stubFetch.ts`) responde lista vazia a toda consulta
 * do PostgREST, entao com ele o chamador nunca e admin e todo caso para em 403
 * sem tocar no schema — medido em 2026-12-26. Aqui o stub devolve a linha
 * `{ role: "admin" }` para `user_roles`, que e o unico estado em que a
 * validacao do corpo e alcancavel.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");

const { handler } = await import("./index.ts");

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";
const fetchOriginal = globalThis.fetch;

function stubarComAdmin(): void {
  globalThis.fetch = ((entrada: string | URL | Request) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada);
    if (url.includes("/auth/v1/user")) {
      return Promise.resolve(
        Response.json({ id: UUID, email: "admin@teste.local" }),
      );
    }
    if (url.includes("user_roles")) {
      return Promise.resolve(Response.json([{ role: "admin" }]));
    }
    // `exigir_aal2` entrou em `index.ts` com o 2FA de servidor (#1337) e e
    // checado ANTES do corpo: sem esta resposta o handler devolve 401 e nenhum
    // caso chega ao schema.
    if (url.includes("exigir_aal2")) {
      return Promise.resolve(Response.json(true));
    }
    return Promise.resolve(Response.json([]));
  }) as typeof fetch;
}

async function chamar(
  corpo: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  stubarComAdmin();
  try {
    const res = await handler(
      new Request("https://teste.local/", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: "Bearer token-de-teste",
        },
        body: JSON.stringify(corpo),
      }),
    );
    const texto = await res.text();
    return { status: res.status, json: texto ? JSON.parse(texto) : {} };
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

Deno.test("menor corpo valido nao e recusado pelo schema", async () => {
  const { status, json } = await chamar({ userId: UUID, confirm: true });
  assert(
    status !== 422,
    `o schema recusou o proprio payload minimo: ${JSON.stringify(json)}`,
  );
});

Deno.test(
  "payload invalido sai 422 no envelope unico com o campo certo",
  async () => {
    for (const [corpo, path] of [
      [{ confirm: true }, "userId"],
      [{ userId: 12345, confirm: true }, "userId"],
      [{ userId: null, confirm: true }, "userId"],
      [{ userId: "", confirm: true }, "userId"],
      [{ userId: UUID }, "confirm"],
      [{ userId: UUID, confirm: "sim" }, "confirm"],
      [{ userId: UUID, confirm: null }, "confirm"],
    ] as const) {
      const { status, json } = await chamar(corpo);
      assertEquals(status, 422, JSON.stringify(corpo));
      assertEquals(json.code, "VALIDATION_FAILED", JSON.stringify(corpo));
      const fields = json.fields as { path: string }[];
      assertEquals(
        fields.map((f) => f.path),
        [path],
        JSON.stringify(corpo),
      );
    }
  },
);
