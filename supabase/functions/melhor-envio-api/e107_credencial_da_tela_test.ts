// E107: o token salvo na tela da transportadora vence o `Deno.env`. O trecho ja
// se perdeu uma vez na main (#1542, base antiga) sem nenhum teste reclamar.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const AMBIENTE = {
  MELHOR_ENVIO_TOKEN: "token-do-ambiente-1234567890",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
  SUPABASE_URL: "https://projeto.supabase.co",
};

/** Token que chegou ao parceiro e codigo de integracao procurado no banco. */
async function chamar(tokenNoBanco: string | null) {
  const antes = Object.keys(AMBIENTE).map((n) => [n, Deno.env.get(n)] as const);
  for (const [n, v] of Object.entries(AMBIENTE)) Deno.env.set(n, v);
  const original = globalThis.fetch;
  let autorizacao: string | null = null;
  let codigo: string | null = null;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    let corpo: unknown = {};
    if (url.hostname.endsWith("melhorenvio.com.br")) {
      autorizacao = req.headers.get("Authorization");
    } else if (url.pathname.endsWith("/rest/v1/transportadoras")) {
      codigo = url.searchParams.get("codigo_integracao");
      corpo = [{ id: "11111111-1111-1111-1111-111111111111" }];
    } else if (url.pathname.endsWith("/rpc/transportadora_credencial_para_servidor")) {
      corpo = tokenNoBanco;
    }
    return Promise.resolve(
      new Response(JSON.stringify(corpo), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("http://localhost/functions/v1/melhor-envio-api", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + AMBIENTE.SUPABASE_SERVICE_ROLE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "saldoUsuario", params: {} }),
      }),
    );
    await res.text();
    return { autorizacao, codigo };
  } finally {
    globalThis.fetch = original;
    for (const [n, v] of antes) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  }
}

Deno.test("token salvo na tela vence o do ambiente", async () => {
  const { autorizacao, codigo } = await chamar("token-da-tela-1234567890");
  assertEquals(codigo, "eq.melhor_envio");
  assertEquals(autorizacao, "Bearer token-da-tela-1234567890");
});

Deno.test("sem token salvo na tela, vale o do ambiente", async () => {
  const { autorizacao } = await chamar(null);
  assertEquals(autorizacao, "Bearer " + AMBIENTE.MELHOR_ENVIO_TOKEN);
});
