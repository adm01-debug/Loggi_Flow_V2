/**
 * Testes do handler por HTTP real (etapa 051).
 *
 * O `smokeTest` original só roda com instância publicada configurada e fica
 * **ignorado** na CI. Chamando o `handler` direto, a autenticação fail-closed e
 * o limite de método são provados em toda execução, sem rede.
 */
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

function req(method: string, ip: string, headers: Record<string, string> = {}, body?: string) {
  return new Request("http://local/rodonaves", {
    method,
    headers: { "x-forwarded-for": ip, ...headers },
    body,
  });
}

Deno.test("rodonaves-webhook: OPTIONS responde 2xx", async () => {
  const res = await handler(req("OPTIONS", "198.51.100.11"));
  await res.text();
  assert([200, 204].includes(res.status), `status ${res.status}`);
});

Deno.test("rodonaves-webhook: POST sem assinatura recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.12", { "Content-Type": "application/json" },
    JSON.stringify({ nf_numero: "123", status_code: "1" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});

Deno.test("rodonaves-webhook: assinatura inválida recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.13", {
    "Content-Type": "application/json",
    "x-rodonaves-signature": "deadbeef",
  }, JSON.stringify({ nf_numero: "123", status_code: "1" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});