// E106: usuario autenticado SEM papel admin (colaborador comum, papel `user`) pede
// disparo de WhatsApp. A rota tem de recusar com 403 e a Evolution NAO pode ser
// chamada. Vale para as duas acoes de envio: send_text e send_cotacao.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";
import { comFetchFalso, type Chamada } from "../_shared/test/fetchStub.ts";

const EVOLUTION = "https://evolution.invalido";

function tokenDe(usuario: string | null): string {
  const b64 = (v: unknown) =>
    btoa(JSON.stringify(v)).replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
  const claims = usuario
    ? { sub: usuario, role: "authenticated", aal: "aal2", exp: 4102444800 }
    : { role: "anon", exp: 4102444800 };
  return [b64({ alg: "HS256", typ: "JWT" }), b64(claims), "assinatura"].join(".");
}

const USUARIO = "22222222-2222-4222-8222-222222222222";

async function pedir(
  acao: string,
  papeisDoBanco: string[],
  usuario: string | null = USUARIO,
): Promise<{ status: number; corpo: Record<string, unknown>; evolution: Chamada[]; papeisConsultados: unknown[] }> {
  const antes = {
    url: Deno.env.get("EVOLUTION_API_URL"),
    chave: Deno.env.get("EVOLUTION_API_KEY"),
    service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    supabase: Deno.env.get("SUPABASE_URL"),
    anon: Deno.env.get("SUPABASE_ANON_KEY"),
  };
  Deno.env.set("EVOLUTION_API_URL", EVOLUTION);
  Deno.env.set("EVOLUTION_API_KEY", "chave-de-teste");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-de-teste");
  Deno.env.set("SUPABASE_URL", "https://projeto.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
  const papeisConsultados: unknown[] = [];
  try {
    const { chamadas } = await comFetchFalso(
      (url) => {
        if (url.endsWith("/rpc/has_role")) return null;
        return {};
      },
      async () => {
        const original = globalThis.fetch;
        globalThis.fetch = ((entrada: Request | string | URL, init?: RequestInit) => {
          const req = new Request(entrada as Request, init);
          const url = new URL(req.url);
          if (url.pathname.endsWith("/auth/v1/user")) {
            return Promise.resolve(
              new Response(JSON.stringify({ id: USUARIO, aud: "authenticated", role: "authenticated" }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          if (url.pathname.endsWith("/auth/v1/claims")) {
            return Promise.resolve(
              new Response(JSON.stringify({ claims: { sub: USUARIO, role: "authenticated", aal: "aal2" } }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }
          if (url.pathname.endsWith("/rpc/has_role")) {
            const corpo = req.body ? JSON.parse(new TextDecoder().decode(init?.body as Uint8Array ?? new Uint8Array())) : {};
            return Promise.resolve(
              new Response(JSON.stringify(null), { status: 200, headers: { "Content-Type": "application/json" } }),
            );
          }
          return Promise.resolve(
            new Response(JSON.stringify(null), { status: 200, headers: { "Content-Type": "application/json" } }),
          );
        }) as typeof fetch;
        try {
          const res = await handler(
            new Request("http://localhost/functions/v1/evolution-whatsapp", {
              method: "POST",
              headers: { Authorization: `Bearer ${tokenDe(usuario)}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                action: acao,
                data: { instance: "promo", phone: "+5511999999999", message: "oi" },
              }),
            }),
          );
          const corpo = (await res.json()) as Record<string, unknown>;
          return { status: res.status, corpo, chamadas };
        } finally {
          globalThis.fetch = original;
        }
      },
    );
    const evolution = chamadas.filter((c) => c.url.includes("evolution.invalido"));
    return { status: chamadas.status, corpo: chamadas.corpo, evolution, papeisConsultados };
  } finally {
    for (const [nome, valor] of [
      ["EVOLUTION_API_URL", antes.url],
      ["EVOLUTION_API_KEY", antes.chave],
      ["SUPABASE_SERVICE_ROLE_KEY", antes.service],
      ["SUPABASE_URL", antes.supabase],
      ["SUPABASE_ANON_KEY", antes.anon],
    ] as const) {
      if (valor === undefined) Deno.env.delete(nome);
      else Deno.env.set(nome, valor);
    }
  }
}

for (const acao of ["send_text", "send_cotacao"]) {
  Deno.test(`${acao}: usuario autenticado sem admin recebe 403 e a Evolution nao e chamada`, async () => {
    const r = await pedir(acao, []);
    assertEquals(r.status, 403);
    assertEquals(r.corpo.error, "Forbidden");
    assertEquals(r.evolution.length, 0);
  });
}