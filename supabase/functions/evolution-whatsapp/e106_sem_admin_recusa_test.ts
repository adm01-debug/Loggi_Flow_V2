// E106: usuario autenticado SEM papel admin (colaborador comum, papel `user`) pede
// disparo de WhatsApp. A rota tem de recusar com 403 e a Evolution NAO pode ser
// chamada. Vale para as duas acoes de envio: send_text e send_cotacao.
//
// O fetch e o do Supabase (auth + banco) sao simulados; a Evolution tambem. O papel
// do usuario sai de `has_role` simulado: `user` -> true, `admin` -> false.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const EVOLUTION = "https://evolution.invalido";
const USUARIO = "22222222-2222-4222-8222-222222222222";
const b64 = (v: unknown) =>
  btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
// Token HS256 (sem kid): o getClaims do supabase-js cai em getUser, que o stub atende.
const TOKEN = [
  b64({ alg: "HS256", typ: "JWT" }),
  b64({ sub: USUARIO, role: "authenticated", aal: "aal2", exp: 4102444800 }),
  "assinatura-de-teste",
].join(".");

type Chamada = { metodo: string; caminho: string; corpo: string };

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
  const papeisConsultados: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (entrada: Request | string | URL, init?: RequestInit) => {
    const req = new Request(entrada as Request, init);
    const url = new URL(req.url);
    const corpoEnviado = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
    chamadas.push({ metodo: req.method, caminho: url.pathname, corpo: corpoEnviado });
    let resposta: unknown = [];
    if (url.pathname.endsWith("/auth/v1/user")) {
      resposta = {
        id: USUARIO,
        aud: "authenticated",
        role: "authenticated",
        email: "colaborador@empresa.invalido",
        app_metadata: {},
        user_metadata: {},
      };
    } else if (url.pathname.endsWith("/rpc/has_role")) {
      const { _role } = JSON.parse(corpoEnviado) as { _role: string };
      papeisConsultados.push(_role);
      resposta = _role === "user";
    } else if (url.pathname.endsWith("/rpc/exigir_aal2")) {
      resposta = true;
    }
    return new Response(JSON.stringify(resposta), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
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
    return { status: res.status, corpo, chamadas, papeisConsultados };
  } finally {
    globalThis.fetch = original;
    for (const [n, v] of Object.entries(antes)) {
      if (v === undefined) Deno.env.delete(n);
      else Deno.env.set(n, v);
    }
  }
}

for (const acao of ["send_text", "send_cotacao"]) {
  Deno.test(`E106 ${acao}: usuario autenticado sem admin recebe 403 e a Evolution nao e chamada`, async () => {
    const r = await pedir(acao);
    const evolution = r.chamadas.filter((c) => c.caminho.startsWith(EVOLUTION));
    const rpc = r.chamadas.filter((c) => c.caminho.endsWith("/rpc/has_role")).map((c) => c.corpo);
    console.log(
      `${acao}: usuario = ${USUARIO} (papel user, nao admin) | status = ${r.status} | error = ${String(r.corpo.error)} | mensagem = ${JSON.stringify(r.corpo.message)} | chamadas a Evolution = ${evolution.length} | papeis consultados em has_role = ${JSON.stringify(r.papeisConsultados)} | chamadas = ${JSON.stringify(rpc)}`,
    );
    assertEquals(r.status, 403);
    assertEquals(r.corpo.error, "Forbidden");
    assertEquals(r.corpo.message, "Disparo de mensagem exige o papel de administrador.");
    assertEquals(r.papeisConsultados, ["admin", "user", "admin"]);
    assertEquals(evolution.length, 0);
  });
}
