// E107: cotar e pedir corrida usam a credencial salva na tela, como o rastreio.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const AMBIENTE = {
  LALAMOVE_API_KEY: "chave-do-ambiente-1234567890",
  LALAMOVE_API_SECRET: "segredo-segredo-segredo-ambiente",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
  SUPABASE_URL: "https://projeto.supabase.co",
};

/** Chave que chegou a Lalamove no cabecalho `hmac <chave>:<hora>:<assinatura>`. */
async function chaveEnviada(naTela: Record<string, string>) {
  const antes = Object.keys(AMBIENTE).map((n) => [n, Deno.env.get(n)] as const);
  for (const [n, v] of Object.entries(AMBIENTE)) Deno.env.set(n, v);
  const original = globalThis.fetch;
  let chave: string | undefined;
  globalThis.fetch = (async (
    entrada: Request | string | URL,
    init?: RequestInit,
  ) => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    let corpo: unknown = {};
    if (url.hostname === "rest.lalamove.com") {
      chave = req.headers.get("Authorization")?.split(" ")[1].split(":")[0];
    } else if (url.pathname.endsWith("/rest/v1/transportadoras")) {
      corpo = [{ id: "11111111-1111-1111-1111-111111111111" }];
    } else if (url.pathname.includes("/rpc/")) {
      corpo = naTela[(await req.json()).p_chave] ?? null;
    }
    return new Response(JSON.stringify(corpo), {
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("http://localhost/functions/v1/lalamove-api", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + AMBIENTE.SUPABASE_SERVICE_ROLE_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ path: "/orders/123456789", method: "GET" }),
      }),
    );
    await res.text();
    return chave;
  } finally {
    globalThis.fetch = original;
    for (const [n, v] of antes) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  }
}

Deno.test("credencial da Lalamove salva na tela vence a do ambiente", async () => {
  assertEquals(
    await chaveEnviada({
      LALAMOVE_API_KEY: "chave-da-tela-1234567890",
      LALAMOVE_API_SECRET: "segredo-segredo-segredo-tela",
    }),
    "chave-da-tela-1234567890",
  );
});

Deno.test("sem credencial na tela, vale a do ambiente", async () => {
  assertEquals(await chaveEnviada({}), AMBIENTE.LALAMOVE_API_KEY);
});
