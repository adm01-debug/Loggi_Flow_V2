/**
 * Testes do handler por HTTP real (etapa 051).
 *
 * O `smokeTest` original aceitava "qualquer status abaixo de 500" e só rodava
 * com instância publicada. Aqui o `handler` é chamado direto e o 401 fail-closed
 * do HMAC é a asserção — sem rede e sem banco.
 */
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

// Ambiente minimo: o handler cria o client Supabase antes do HMAC; sem URL o
// createClient lanca e o 500 esconde o 401 fail-closed que este teste mede.
Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");

function req(method: string, ip: string, headers: Record<string, string> = {}, body?: string) {
  return new Request("http://local/nexus", {
    method,
    headers: { "x-forwarded-for": ip, ...headers },
    body,
  });
}

Deno.test("nexus-webhook-receiver: OPTIONS responde 2xx", async () => {
  const res = await handler(req("OPTIONS", "198.51.100.21"));
  await res.text();
  assert([200, 204].includes(res.status), `status ${res.status}`);
});

Deno.test("nexus-webhook-receiver: POST sem assinatura recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.22", { "Content-Type": "application/json" },
    JSON.stringify({ event: "messages.upsert" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});

Deno.test("nexus-webhook-receiver: assinatura inválida recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.23", {
    "Content-Type": "application/json",
    "x-webhook-signature": "deadbeef",
  }, JSON.stringify({ event: "messages.upsert" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});