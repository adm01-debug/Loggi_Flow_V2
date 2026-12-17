// Contrato de autenticação do sync: com `verify_jwt = false` no config.toml, a
// anon key (pública) passaria pela plataforma. Sem a checagem interna, qualquer
// um dispararia consulta paga à Braspress. Só `x-internal-secret` (cron) ou
// Bearer service_role entram.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

const url = "https://localhost/functions/v1/braspress-sync";

Deno.test("braspress-sync: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 204);
  await res.text();
});

Deno.test("braspress-sync: sem x-internal-secret nem service_role devolve 401", async () => {
  const res = await handler(new Request(url, { method: "POST" }));
  assertEquals(res.status, 401);
  const body = await res.json();
  assertEquals(body.ok, false);
});

Deno.test("braspress-sync: x-internal-secret errado nao passa", async () => {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
  try {
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "x-internal-secret": "segredo-errado" },
      }),
    );
    assertEquals(res.status, 401);
    await res.text();
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
  }
});