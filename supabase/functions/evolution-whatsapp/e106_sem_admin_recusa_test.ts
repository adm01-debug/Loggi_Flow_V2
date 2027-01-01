// E106: usuario autenticado SEM papel admin (colaborador comum, papel `user`) pede
// disparo de WhatsApp. A rota tem de recusar com 403 e a Evolution NAO pode ser
// chamada. Vale para as duas acoes de envio: send_text e send_cotacao.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const EVOLUTION = "https://evolution.invalido";
const USUARIO = "22222222-2222-4222-8222-222222222222";
const b64 = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
const TOKEN = [
  b64({ alg: "HS256", typ: "JWT" }),
  b64({ sub: USUARIO, role: "authenticated", aal: "aal2", exp: 4102444800, kid: "chave-de-teste" }),
  "assinatura",
].join(".");

type Chamada = { url: string; corpo: unknown };

async function pedir(acao: string) {
  const antes = Object.fromEntries(
    ["EVOLUTION_API_URL", "EVOLUTION_API_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL", "SUPABASE_ANON_KEY"]
      .map((n) => [n, Deno.env.get(n)] as const),
  );
  Deno.env.set("EVOLUTION_API_URL", EVOLUTION);
  Deno.env.set("EVOLUTION_API_KEY", "chave-de-teste");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
  Deno.env.set("SUPABASE_URL", "https://projeto.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");

  const chamadas: Chamada[] = [];
  const papeisPedidos: string[] = [];
  const chamadasParaCadaFetch: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: Request | string | URL, init?: RequestInit) => {
    const req = new Request(entrada as Request, init);
    const url = new URL(req.url);
    let corpo: unknown = null;
    if (url.pathname.endsWith("/auth/v1/user")) {
      // Formato do _userResponse do auth-js (getClaims com HS256 cai em getUser):
      // { id, aud, role, ... } no topo OU userResponse { user: {...} }. O stub
      // devolve os dois juntos para o getUser do supabase-js reconhecer a sessao.
      const u = {
        id: USUARIO,
        aud: "authenticated",
        role: "authenticated",
        email: "colaborador@empresa.invalido",
        app_metadata: {},
        user_metadata: {},
        created_at: "2026-01-01T00:00:00Z",
      };
      corpo = { user: u };
    } else if (url.pathname.endsWith("/auth/v1/claims")) {
      corpo = { claims: { sub: USUARIO, role: "authenticated", aal: "aal2" } };
    } else if (url.pathname.endsWith("/rpc/has_role")) {
      // Usuario tem o papel `user`, NAO tem `admin`.
      const corpoEnviado = JSON.parse(new TextDecoder().decode(req.body as Uint8Array));
      papeisPedidos.push(corpoEnviado._role);
      corpo = corpoEnviado._role === "user";
    } else if (url.pathname.includes("/rate_limit_logs")) {
      corpo = [];
    } else if (url.pathname.includes("/rpc/")) {
      corpo = true;
    }
    const _txt = init?.body ? String(init.body).slice(0, 300) : "";
    console.error("DBG_REQ " + req.method + " " + req.url + " body=" + _txt);
    chamadasParaCadaFetch.push(url.pathname);
    chamadas.push({ url: req.url, corpo });
    return Promise.resolve(
      new Response(JSON.stringify(corpo), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;

  try {
    const res = await handler(
      new Request("http://localhost/functions/v1/evolution-whatsapp", {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: acao,
          data: { instance: "promo", phone: "+5511999999999", message: "oi" },
        }),
      }),
    );
    const corpo = (await res.json()) as Record<string, unknown>;
    return {
      status: res.status,
      corpo,
      evolution: chamadas.filter((c) => c.url.includes("evolution.invalido")),
      papeisPedidos,
      rede: chamadasParaCadaFetch,
    };
  } finally {
    globalThis.fetch = original;
    for (const [n, v] of Object.entries(antes)) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  }
}

for (const acao of ["send_text", "send_cotacao"]) {
  Deno.test(`${acao}: usuario autenticado sem admin recebe 403 e a Evolution nao e chamada`, async () => {
    const r = await pedir(acao);
    console.log(
      `${acao}: papel do usuario = user | status = ${r.status} | error = ${String(r.corpo.error)} | mensagem = ${String(r.corpo.message)} | chamadas a Evolution = ${r.evolution.length} | papeis consultados = ${JSON.stringify(r.papeisPedidos)} | chamadas de rede = ${JSON.stringify(r.rede)}`,
    );
    assertEquals(r.status, 403);
    assertEquals(r.corpo.error, "Forbidden");
    assertEquals(r.evolution.length, 0);
  });
}