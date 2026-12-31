// E106: criar e cancelar corrida paga na Lalamove exige alçada, pela function
// própria e pelo gateway. Cotar e consultar seguem abertos a quem está logado.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { temAlcadaFinanceira } from "./alcadaFinanceira.ts";
import { handler as lalamove } from "../lalamove-api/index.ts";
import { handler as gateway } from "../carrier-gateway/index.ts";

const AMBIENTE = {
  LALAMOVE_API_KEY: "chave-do-ambiente-1234567890",
  LALAMOVE_API_SECRET: "segredo-segredo-segredo-ambiente",
  SUPABASE_ANON_KEY: "anon-de-teste",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
  SUPABASE_URL: "https://projeto.supabase.co",
};
const USUARIO = "11111111-1111-4111-8111-111111111111";

const b64 = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
const TOKEN = [
  b64({ alg: "HS256", typ: "JWT" }),
  b64({ sub: USUARIO, role: "authenticated", aal: "aal1", exp: 4102444800 }),
  "assinatura",
].join(".");

type Alcada = boolean | "erro";

/** Roda o handler como pessoa logada e conta o que chegou à Lalamove. */
async function chamar(
  handler: (req: Request) => Promise<Response>,
  corpo: unknown,
  alcada: Alcada,
  token = TOKEN,
) {
  const antes = Object.keys(AMBIENTE).map((n) => [n, Deno.env.get(n)] as const);
  for (const [n, v] of Object.entries(AMBIENTE)) Deno.env.set(n, v);
  const original = globalThis.fetch;
  let parceiro = 0;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url = new URL(new Request(entrada, init).url);
    let resposta: unknown = {};
    let status = 200;
    if (url.hostname === "rest.lalamove.com" || url.pathname.endsWith("/functions/v1/lalamove-api")) {
      parceiro++;
    } else if (url.pathname.endsWith("/auth/v1/user")) {
      resposta = { id: USUARIO, aud: "authenticated", role: "authenticated" };
    } else if (url.pathname.endsWith("/rpc/tem_alcada_financeira")) {
      resposta = alcada === "erro" ? { message: "fora do ar" } : alcada;
      if (alcada === "erro") status = 500;
    } else if (url.pathname.includes("/rpc/")) {
      resposta = url.pathname.endsWith("/exigir_aal2") ? true : null;
    } else if (url.pathname.includes("/rest/v1/")) {
      resposta = [];
    }
    return Promise.resolve(
      new Response(JSON.stringify(resposta), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("http://localhost/functions/v1/x", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      }),
    );
    return { status: res.status, corpo: await res.json(), parceiro };
  } finally {
    globalThis.fetch = original;
    for (const [n, v] of antes) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  }
}

const teste = (nome: string, fn: () => Promise<void>) =>
  Deno.test({ name: nome, fn, sanitizeOps: false, sanitizeResources: false });

const CRIAR = { path: "/orders", method: "POST", quotationId: "123" };
const CANCELAR = { path: "/orders/123456789/cancel", method: "PUT" };
const CONSULTAR = { path: "/orders/123456789", method: "GET" };

for (const [nome, corpo] of [["criar", CRIAR], ["cancelar", CANCELAR]] as const) {
  teste(`${nome} corrida sem alçada: 403 e a Lalamove não é chamada`, async () => {
    const r = await chamar(lalamove, corpo, false);
    assertEquals([r.status, r.corpo.error, r.parceiro], [403, "SEM_ALCADA", 0]);
  });
  teste(`${nome} corrida com alçada segue para a Lalamove`, async () => {
    const r = await chamar(lalamove, corpo, true);
    assertEquals([r.status, r.parceiro], [200, 1]);
  });
}

teste("falha ao conferir a alçada é recusa, nunca permissão", async () => {
  const r = await chamar(lalamove, CRIAR, "erro");
  assertEquals([r.status, r.parceiro], [403, 0]);
});

teste("consultar corrida não exige alçada", async () => {
  const r = await chamar(lalamove, CONSULTAR, false);
  assertEquals([r.status, r.parceiro], [200, 1]);
});

teste("chamada interna do gateway segue para a Lalamove", async () => {
  const r = await chamar(lalamove, CRIAR, false, AMBIENTE.SUPABASE_SERVICE_ROLE_KEY);
  assertEquals([r.status, r.parceiro], [200, 1]);
});

for (const [carrier, operation] of [["lalamove", "book"], ["lalamove", "cancel"], [" LALAMOVE", "BOOK"]]) {
  teste(`gateway não vira atalho: ${carrier} ${operation} sem alçada recusa`, async () => {
    const r = await chamar(
      gateway,
      { carrier, operation, payload: { orderId: "123456789" } },
      false,
    );
    assertEquals(r.parceiro, 0);
    assertEquals([r.status, r.corpo.code], [403, "SEM_ALCADA"]);
  });
}

teste("gateway: consulta sem alçada continua passando", async () => {
  const r = await chamar(
    gateway,
    { carrier: "lalamove", operation: "track", payload: { orderId: "123456789" } },
    false,
  );
  assertEquals([r.status, r.parceiro], [200, 1]);
});

teste("sem usuário identificado não há alçada", async () => {
  assertEquals(await temAlcadaFinanceira({ role: "authenticated" }), false);
});
