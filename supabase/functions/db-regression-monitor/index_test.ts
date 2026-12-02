// Mesmo contrato do db-health-snapshot: chamada pelo cron 89 com
// x-internal-secret, fora do config.toml, logo acessível com a anon key pública
// se não houver checagem interna. Esta função escreve nexus_tactical_logs e
// notifications, então disparo anônimo seria vetor de spam.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/db-regression-monitor";

Deno.test("db-regression-monitor: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  await res.text();
});

Deno.test(
  "db-regression-monitor: sem segredo interno devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

Deno.test(
  "db-regression-monitor: INTERNAL_FN_SECRET ausente e fail-closed",
  async () => {
    Deno.env.delete("INTERNAL_FN_SECRET");
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "x-internal-secret": "qualquer" },
      }),
    );
    assertEquals(res.status, 401);
    await res.text();
  },
);

smokeTest(
  "db-regression-monitor: endpoint publicado nao devolve 5xx nem vaza segredo",
  async () => {
    const res = await fetch(`${SMOKE_URL}/functions/v1/db-regression-monitor`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
      body: "{}",
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body), false);
  },
);
