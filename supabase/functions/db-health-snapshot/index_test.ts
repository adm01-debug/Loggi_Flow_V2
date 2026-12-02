// Teste do contrato de autenticação: a função é chamada pelo cron 90 com
// x-internal-secret e não está em supabase/config.toml, então o verify_jwt da
// plataforma aceita a anon key (pública). Sem a checagem interna, qualquer um
// dispararia a coleta/persistência de snapshot.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/db-health-snapshot";

Deno.test("db-health-snapshot: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  await res.text();
});

Deno.test(
  "db-health-snapshot: sem x-internal-secret nem service_role devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

Deno.test(
  "db-health-snapshot: x-internal-secret errado nao passa",
  async () => {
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
  },
);

smokeTest(
  "db-health-snapshot: endpoint publicado nao devolve 5xx nem vaza segredo",
  async () => {
    const res = await fetch(`${SMOKE_URL}/functions/v1/db-health-snapshot`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
      body: "{}",
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body), false);
  },
);
