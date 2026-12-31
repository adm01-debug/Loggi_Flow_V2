// E106: papel `user` sem alcada financeira nao compra, nao estorna, nao insere
// reversa nem credito no Melhor Envio. A recusa sai do handler (403 SEM_ALCADA)
// e o parceiro nem e chamado — cotar, consultar e etiqueta continuam abertos.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const USUARIO = "22222222-2222-4222-8222-222222222222";
const b64 = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
const TOKEN = [
  b64({ alg: "HS256", typ: "JWT" }),
  b64({ sub: USUARIO, role: "authenticated", aal: "aal1", exp: 4102444800 }),
  "assinatura",
].join(".");
const AMBIENTE = {
  MELHOR_ENVIO_TOKEN: "e106-token-1234567890",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
  SUPABASE_URL: "https://projeto.supabase.co",
  SUPABASE_ANON_KEY: "anon-de-teste",
};

type Alcada = boolean | "erro";

async function chamar(
  acao: string,
  params: Record<string, unknown>,
  alcada: Alcada,
  token = TOKEN,
) {
  const antes = Object.keys(AMBIENTE).map((n) => [n, Deno.env.get(n)] as const);
  for (const [n, v] of Object.entries(AMBIENTE)) Deno.env.set(n, v);
  const original = globalThis.fetch;
  let parceiro = 0;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url = new URL(new Request(entrada, init).url);
    let corpo: unknown = {};
    let status = 200;
    if (url.hostname.endsWith("melhorenvio.com.br")) {
      parceiro++;
      corpo = { data: [] };
    } else if (url.pathname.endsWith("/auth/v1/user")) {
      corpo = { id: USUARIO, aud: "authenticated", role: "authenticated" };
    } else if (url.pathname.endsWith("/rpc/tem_alcada_financeira")) {
      corpo = alcada === "erro" ? { message: "fora do ar" } : alcada;
      if (alcada === "erro") status = 500;
    } else if (url.pathname.endsWith("/rpc/has_role")) {
      corpo = true;
    } else if (url.pathname.endsWith("/rpc/exigir_aal2")) {
      corpo = true;
    } else if (url.pathname.includes("/rpc/")) {
      corpo = null;
    } else if (url.pathname.includes("/rest/v1/")) {
      corpo = [];
    }
    return Promise.resolve(
      new Response(JSON.stringify(corpo), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("http://localhost/functions/v1/melhor-envio-api", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: acao, params }),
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

for (const [acao, params] of [
  ["comprarFretes", { orders: ["o1"], valor: 50 }],
  ["cancelarEtiquetas", { orders: ["o1"] }],
  ["inserirSaldo", { value: 100 }],
  ["inserirCarrinho", { service: 1 }],
  ["inserirLogisticaReversa", { service: 1 }],
] as const) {
  teste(`${acao} sem alcada: 403 SEM_ALCADA e o parceiro nao e chamado`, async () => {
    const r = await chamar(acao, params as Record<string, unknown>, false);
    assertEquals([r.status, r.corpo.error, r.parceiro], [403, "SEM_ALCADA", 0]);
  });
  teste(`${acao} com alcada segue para o parceiro`, async () => {
    const r = await chamar(acao, params as Record<string, unknown>, true);
    assertEquals([r.status, r.parceiro], [200, 1]);
  });
}

teste("falha ao conferir alcada e recusa, nunca permissao", async () => {
  const r = await chamar("comprarFretes", { orders: ["o1"], valor: 50 }, "erro");
  assertEquals([r.status, r.parceiro], [403, 0]);
});

teste("cotar nao exige alcada", async () => {
  const r = await chamar("listarTransportadoras", {}, false);
  assertEquals([r.status, r.parceiro], [200, 1]);
});

teste("chamada interna do servico (service_role) segue", async () => {
  const r = await chamar(
    "comprarFretes",
    { orders: ["o1"], valor: 50 },
    false,
    AMBIENTE.SUPABASE_SERVICE_ROLE_KEY,
  );
  assertEquals([r.status, r.parceiro], [200, 1]);
});
