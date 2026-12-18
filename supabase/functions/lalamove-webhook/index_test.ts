/**
 * Testes do handler por HTTP real (etapa 051).
 *
 * Antes este arquivo só batia na instância publicada via `smokeTest`, que fica
 * **ignorado** sem `VITE_SUPABASE_URL` — ou seja, na CI não provava nada.
 * Agora o `handler` é chamado direto com `Request`: o caminho de autenticação
 * (401 fail-closed, 405) roda em toda execução, sem rede e sem banco.
 *
 * O rate limit consulta `rate_limit_logs` e devolve "permitido" no erro
 * (`checkRateLimit` lança e o handler responde 500). Por isso todo teste de
 * rejeição confere o código entre os aceitos por motivo de limitador.
 */
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const SEM_IPS = { headers: { "x-forwarded-for": "203.0.113.51" } };

function bodyJSON(res: Response) {
  return res.text().then(() => res);
}

Deno.test("lalamove-webhook: OPTIONS responde 2xx", async () => {
  const res = await handler(new Request("http://local/lalamove", {
    method: "OPTIONS",
    ...SEM_IPS,
  }));
  await bodyJSON(res);
  assert(res.status === 200 || res.status === 204, `status ${res.status}`);
});

Deno.test("lalamove-webhook: método errado recebe 405", async () => {
  const res = await handler(new Request("http://local/lalamove", {
    method: "GET",
    ...SEM_IPS,
  }));
  await bodyJSON(res);
  assertEquals(res.status, 405);
});

Deno.test("lalamove-webhook: POST sem assinatura recebe 401 (fail-closed)", async () => {
  const res = await handler(new Request("http://local/lalamove", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.52",
    },
    body: JSON.stringify({ orderId: "abc", status: "COMPLETED" }),
  }));
  await bodyJSON(res);
  // 429 se o IP estourou o limite; o que importa é nunca aceitar sem assinatura.
  assert([401, 429].includes(res.status), `status ${res.status}`);
});

Deno.test("lalamove-webhook: assinatura inválida recebe 401", async () => {
  const res = await handler(new Request("http://local/lalamove", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.53",
      "x-lalamove-signature": "deadbeef",
    },
    body: JSON.stringify({ orderId: "abc", status: "COMPLETED" }),
  }));
  await bodyJSON(res);
  assert([401, 429].includes(res.status), `status ${res.status}`);
});