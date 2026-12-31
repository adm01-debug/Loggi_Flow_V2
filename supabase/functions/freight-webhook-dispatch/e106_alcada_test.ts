// E106: disparar webhook de frete e acao paga; pessoa logada sem alcada recebe
// 403 SEM_ALCADA e nenhum endpoint e chamado. Chamada interna (service_role) segue.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const USUARIO = "33333333-3333-4333-8333-333333333333";
const b64 = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
const TOKEN = [
  b64({ alg: "HS256", typ: "JWT" }),
  b64({ sub: USUARIO, role: "authenticated", aal: "aal1", exp: 4102444800 }),
  "assinatura",
].join(".");
const AMBIENTE = {
  SUPABASE_SERVICE_ROLE_KEY: "service-role-de-teste",
  SUPABASE_URL: "https://projeto.supabase.co",
  SUPABASE_ANON_KEY: "anon-de-teste",
};
const CORPO = { event_type: "entrega.criada", payload: { entrega_id: "e1" } };

async function chamar(alcada: boolean | "erro", token = TOKEN) {
  const antes = Object.keys(AMBIENTE).map((n) => [n, Deno.env.get(n)] as const);
  for (const [n, v] of Object.entries(AMBIENTE)) Deno.env.set(n, v);
  const original = globalThis.fetch;
  let parceiro = 0;
  globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
    const url = new URL(new Request(entrada, init).url);
    let corpo: unknown = {};
    let status = 200;
    if (url.hostname === "webhook.cliente.com") {
      parceiro++;
    } else if (url.pathname.endsWith("/auth/v1/user")) {
      corpo = { id: USUARIO, aud: "authenticated", role: "authenticated" };
    } else if (url.pathname.endsWith("/rpc/tem_alcada_financeira")) {
      corpo = alcada === "erro" ? { message: "fora do ar" } : alcada;
      if (alcada === "erro") status = 500;
    } else if (url.pathname.endsWith("/rpc/has_role")) {
      corpo = true;
    } else if (url.pathname.endsWith("/rpc/exigir_aal2")) {
      corpo = true;
    } else if (url.pathname.includes("/rest/v1/freight_webhooks")) {
      corpo = url.searchParams.get("event_type")?.startsWith("eq.")
        ? [{ id: "w1", endpoint_url: "https://webhook.cliente.com/hook", event_type: "entrega.criada", secret_key: null, transportadora_id: null }]
        : [];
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
      new Request("http://localhost/functions/v1/freight-webhook-dispatch", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(CORPO),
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

Deno.test({ name: "webhook de frete sem alcada: 403 SEM_ALCADA e o endpoint nao recebe", fn: async () => {
  const r = await chamar(false);
  assertEquals([r.status, r.corpo.error, r.parceiro], [403, "SEM_ALCADA", 0]);
}, sanitizeOps: false, sanitizeResources: false });

Deno.test({ name: "falha ao conferir a alcada: recusa e o endpoint nao recebe", fn: async () => {
  const r = await chamar("erro");
  assertEquals([r.status, r.parceiro], [403, 0]);
}, sanitizeOps: false, sanitizeResources: false });

Deno.test({ name: "chamada interna (service_role) entrega o webhook", fn: async () => {
  const r = await chamar(false, AMBIENTE.SUPABASE_SERVICE_ROLE_KEY);
  assertEquals([r.status, r.parceiro], [200, 1]);
}, sanitizeOps: false, sanitizeResources: false });
