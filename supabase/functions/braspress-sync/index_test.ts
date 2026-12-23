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

Deno.test(
  "braspress-sync: sem x-internal-secret nem service_role devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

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

// Etapa 090 — rastreio unitario sob demanda. O `envioId` abre a function para o
// operador logado (so um envio, com limite), entao o formato dele e recusado
// antes de qualquer consulta, e sem credencial nenhuma continua 401.
Deno.test(
  "braspress-sync: envioId fora do formato uuid devolve 400",
  async () => {
    const res = await handler(
      new Request(`${url}?envioId=nao-e-uuid`, { method: "POST" }),
    );
    assertEquals(res.status, 400);
    const body = await res.json();
    assertEquals(body.error, "ENVIO_ID_INVALIDO");
  },
);

Deno.test(
  "braspress-sync: envioId valido sem credencial continua 401",
  async () => {
    const res = await handler(
      new Request(`${url}?envioId=11111111-2222-3333-4444-555555555555`, {
        method: "POST",
      }),
    );
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);
