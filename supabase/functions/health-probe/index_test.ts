// Contrato de autenticação: a sonda roda por cron, sem usuário, e grava na
// tabela que o painel de saúde lê. Sem a checagem interna, qualquer portador da
// anon key (que é pública) escreveria medição em `system_heartbeat`.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";
import { SMOKE_ANON, SMOKE_URL, smokeTest } from "../_shared/smokeTarget.ts";

const url = "https://localhost/functions/v1/health-probe";

Deno.test("health-probe: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 204);
  await res.text();
});

Deno.test(
  "health-probe: sem x-internal-secret nem service_role devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

Deno.test("health-probe: x-internal-secret errado nao passa", async () => {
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

Deno.test(
  "health-probe: autorizado mas sem config nao grava nada (503)",
  async () => {
    Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
    const urlAntiga = Deno.env.get("SUPABASE_URL");
    Deno.env.delete("SUPABASE_URL");
    try {
      const res = await handler(
        new Request(url, {
          method: "POST",
          headers: { "x-internal-secret": "segredo-certo" },
        }),
      );
      assertEquals(res.status, 503);
      const body = await res.json();
      assertEquals(body.error, "CONFIG_AUSENTE");
    } finally {
      Deno.env.delete("INTERNAL_FN_SECRET");
      if (urlAntiga) Deno.env.set("SUPABASE_URL", urlAntiga);
    }
  },
);

// Etapa 074/075: a sonda nao le corpo. Corpo ausente ou `{}` (o que o cron
// manda, migration 20261202210000_cron_health_probe.sql) tem de continuar
// passando; qualquer chave vira 422 no envelope unico.
async function comAutorizacaoSemConfig(
  body: string | undefined,
): Promise<Response> {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
  const urlAntiga = Deno.env.get("SUPABASE_URL");
  Deno.env.delete("SUPABASE_URL");
  try {
    return await handler(
      new Request(url, {
        method: "POST",
        headers: {
          "x-internal-secret": "segredo-certo",
          "Content-Type": "application/json",
        },
        body,
      }),
    );
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
    if (urlAntiga) Deno.env.set("SUPABASE_URL", urlAntiga);
  }
}

Deno.test(
  "health-probe: corpo ausente passa pelo filtro de corpo",
  async () => {
    const res = await comAutorizacaoSemConfig(undefined);
    assertEquals(res.status, 503);
    const body = await res.json();
    assertEquals(body.error, "CONFIG_AUSENTE");
  },
);

Deno.test("health-probe: corpo `{}` passa pelo filtro de corpo", async () => {
  const res = await comAutorizacaoSemConfig("{}");
  assertEquals(res.status, 503);
  const body = await res.json();
  assertEquals(body.error, "CONFIG_AUSENTE");
});

Deno.test("health-probe: corpo com chave devolve 422 no envelope", async () => {
  const res = await comAutorizacaoSemConfig(JSON.stringify({ algo: 1 }));
  assertEquals(res.status, 422);
  const body = await res.json();
  assertEquals(body.code, "VALIDATION_FAILED");
  assertEquals(body.fields[0].path, "body");
  assertEquals(body.fields[0].code, "unrecognized_keys");
  assertEquals(typeof body.version, "string");
});

smokeTest(
  "health-probe: endpoint publicado nao devolve 5xx a anon nem vaza segredo",
  async () => {
    const res = await fetch(`${SMOKE_URL}/functions/v1/health-probe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SMOKE_ANON },
      body: "{}",
    });
    const body = await res.text();
    assertEquals(res.status < 500, true);
    assertEquals(/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(body), false);
  },
);
