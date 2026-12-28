// push-send manda notificação para o celular do usuário: request sem Bearer
// não pode passar, e a resposta não pode vazar as chaves VAPID.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/push-send";

Deno.test("push-send: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 204);
  await res.text();
});

Deno.test(
  "push-send: sem Authorization devolve 401 e nao vaza VAPID",
  async () => {
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "00000000-0000-0000-0000-000000000000",
        }),
      }),
    );
    assertEquals(res.status, 401);
    const body = await res.text();
    assertEquals(
      /VAPID_PRIVATE_KEY|VAPID_PUBLIC_KEY|service_role/i.test(body),
      false,
    );
  },
);

smokeTest(
  "push-send: endpoint publicado nao devolve 5xx nem vaza segredo",
  async () => {
    const res = await fetch(`${SMOKE_URL}/functions/v1/push-send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
      body: JSON.stringify({ __fuzz__: true }),
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/VAPID_PRIVATE_KEY|service_role/i.test(body), false);
  },
);

// --- contrato de entrada ligado ao handler ---------------------------------
// Bearer igual a SUPABASE_SERVICE_ROLE_KEY: o caminho de servico nao chama
// `auth.getUser`, entao o corpo chega ao schema sem depender de rede. O `fetch`
// e stubado porque `checkRateLimitSafe` fala com o PostgREST antes de tudo e o
// host de teste nao existe (cada chamada esperaria o timeout de DNS).
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");

const fetchOriginal = globalThis.fetch;

async function chamarComServico(corpo: string): Promise<Response> {
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response("[]", {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-range": "0-0/0",
        },
      }),
    )) as typeof fetch;
  try {
    return await handler(
      new Request(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer service-de-teste",
        },
        body: corpo,
      }),
    );
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

Deno.test(
  "push-send: menor corpo valido nao e recusado pelo schema",
  async () => {
    const res = await chamarComServico(
      JSON.stringify({ title: "Coleta a caminho", body: "Chega em 10 min" }),
    );
    // 503 = passou pelo schema e parou no VAPID ausente (sem segredo no teste).
    assertEquals(res.status, 503);
    await res.text();
  },
);

Deno.test(
  "push-send: title vazio e extras de tipo torto seguem aceitos",
  async () => {
    // Medido no handler anterior: `title: ""` e `icon`/`data`/`userId` de
    // qualquer tipo eram ACEITOS (o handler nao conferia). Ligar o schema nao
    // pode passar a recusa-los.
    const res = await chamarComServico(
      JSON.stringify({ title: "", body: "", icon: 123, data: 5, userId: 9 }),
    );
    assertEquals(res.status, 503);
    await res.text();
  },
);

Deno.test("push-send: corpo sem title sai 422 apontando o campo", async () => {
  const res = await chamarComServico(JSON.stringify({ body: "so o corpo" }));
  assertEquals(res.status, 422);
  const envelope = await res.json();
  assertEquals(envelope.code, "VALIDATION_FAILED");
  assertEquals(
    envelope.fields.map((f: { path: string }) => f.path),
    ["title"],
  );
});

Deno.test("push-send: um erro por campo, sem path repetido", async () => {
  const res = await chamarComServico("{}");
  assertEquals(res.status, 422);
  const envelope = await res.json();
  const paths = envelope.fields.map((f: { path: string }) => f.path);
  assertEquals(paths, ["title", "body"]);
});

Deno.test(
  "push-send: pedido da chave publica nao exige title nem body",
  async () => {
    const res = await chamarComServico(
      JSON.stringify({ action: "public-key" }),
    );
    // 503 `vapid_not_configured`: o ramo responde antes de olhar o resto.
    assertEquals(res.status, 503);
    assertEquals((await res.json()).error, "vapid_not_configured");
  },
);

Deno.test("push-send: sem Bearer o corpo invalido nao vira 422", async () => {
  // Mesmo stub de rede: sem ele o limitador de taxa espera o timeout de DNS do
  // host de teste e este caso sozinho leva 16 s (medido).
  globalThis.fetch = (() =>
    Promise.resolve(new Response("[]", { status: 200 }))) as typeof fetch;
  try {
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
    );
    assertEquals(res.status, 401);
    await res.text();
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
