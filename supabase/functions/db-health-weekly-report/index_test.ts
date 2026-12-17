// O import fica no topo de propósito: `await import("./index.ts")` dentro do
// corpo do teste criava o listener do `Deno.serve` durante o teste, e o
// sanitizador do Deno reprovava com "http was created during the test, but not
// cleaned up" (falha que o `|| true` da CI escondia).
import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/db-health-weekly-report";

Deno.test("db-health-weekly-report: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  await res.text();
});

Deno.test(
  "db-health-weekly-report: sem segredo interno devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

Deno.test(
  "db-health-weekly-report: x-internal-secret errado nao passa",
  async () => {
    Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
    try {
      const res = await handler(
        new Request(url, {
          method: "POST",
          headers: { "x-internal-secret": "errado" },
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
  "db-health-weekly-report: endpoint publicado nao devolve 5xx nem vaza segredo",
  async () => {
    const res = await fetch(
      `${SMOKE_URL}/functions/v1/db-health-weekly-report`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
        body: "{}",
      },
    );
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/RESEND_API_KEY|service_role/i.test(body), false);
  },
);
