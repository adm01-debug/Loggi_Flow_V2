// Prova das duas correcoes do grupo 5 em check-rate-limit:
//
// 1) a consulta de bloqueio (`:66-72` antes do fix) nao filtrava por
//    `endpoint`, so por `ip_address` + `blocked=true`. Como ela le a MESMA
//    tabela `public.rate_limit_logs` que `_shared/rateLimiter.ts` grava, assim
//    que o limitador compartilhado passou a gravar `blocked=true` de verdade,
//    estourar UM endpoint passava a bloquear o IP em TODOS;
// 2) `window_start` recebia o limite inferior da janela (`agora - 60s`) e a
//    contagem comparava a coluna com esse mesmo limite inferior, o que exige
//    "instante da linha >= agora": a contagem dava 0 e nenhum 429 saia.
//
// O teste nao fala com o banco: troca o `fetch` global por um PostgREST falso
// com as tabelas em memoria, para que a linha gravada pela funcao seja a mesma
// que a chamada seguinte conta. Mesmo molde de `_shared/rateLimiter_test.ts`.
import {
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";

const CHAVE = "chave-de-servico-sem-valor";
Deno.env.set("SUPABASE_URL", "http://postgrest.invalido");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", CHAVE);
Deno.env.set("SUPABASE_ANON_KEY", "anon-sem-valor");

const { handler } = await import("./index.ts");

interface Linha {
  ip_address: string;
  endpoint: string;
  request_count: number;
  blocked: boolean;
  window_start: string;
  created_at: string;
}

let rateLimitLogs: Linha[] = [];
let securityEvents: Record<string, unknown>[] = [];

/** Aplica os filtros `eq.` e `gte.` da query string sobre a tabela em memoria. */
function filtrar(params: URLSearchParams): Linha[] {
  let linhas = rateLimitLogs;
  for (const [coluna, expressao] of params) {
    if (coluna === "select" || coluna === "limit" || coluna === "order") {
      continue;
    }
    const ponto = expressao.indexOf(".");
    const op = expressao.slice(0, ponto);
    const valor = expressao.slice(ponto + 1);
    linhas = linhas.filter((linha) => {
      const atual = String(
        (linha as unknown as Record<string, unknown>)[coluna],
      );
      if (op === "eq") return atual === valor;
      if (op === "gte") return atual >= valor;
      throw new Error(`operador fora do fake de PostgREST: ${op}`);
    });
  }
  return linhas;
}

globalThis.fetch = ((
  entrada: string | URL | Request,
  init?: RequestInit,
): Promise<Response> => {
  const url = new URL(String(entrada));
  const metodo = (init?.method ?? "GET").toUpperCase();
  const alvo = url.pathname.split("/").pop();

  if (metodo === "POST") {
    const corpo = JSON.parse(String(init?.body)) as Record<string, unknown>[];
    for (const nova of corpo) {
      if (alvo === "security_events") {
        securityEvents.push(nova);
        continue;
      }
      rateLimitLogs.push({
        ip_address: String(nova.ip_address),
        endpoint: String(nova.endpoint),
        request_count: Number(nova.request_count ?? 1),
        blocked: Boolean(nova.blocked),
        window_start: String(nova.window_start),
        // `created_at` tem default now() na tabela real.
        created_at: new Date().toISOString(),
      });
    }
    return Promise.resolve(
      new Response("[]", {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }

  const linhas = filtrar(url.searchParams);

  // `select("id", { count: "exact", head: true })` — usado por
  // `_shared/rateLimiter.ts` — vira HEAD e le a contagem no content-range.
  if (metodo === "HEAD") {
    return Promise.resolve(
      new Response(null, {
        status: 206,
        headers: { "content-range": `0-0/${linhas.length}` },
      }),
    );
  }

  return Promise.resolve(
    new Response(
      JSON.stringify(
        linhas.map((linha, i) => ({ ...linha, id: `linha-${i}` })),
      ),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
}) as typeof fetch;

/** `requireUser` aceita o service_role key por comparacao direta (auth.ts:39-42). */
function chamar(endpoint: string, ip = "203.0.113.9"): Promise<Response> {
  return handler(
    new Request("http://funcao.invalido/", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CHAVE}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ip_address: ip, endpoint }),
    }),
  );
}

/** Chave do ledger proprio da funcao (`LEDGER_PREFIX` em index.ts). */
function chave(endpoint: string): string {
  return `check-rate-limit:${endpoint}`;
}

/**
 * Semeia uma linha **no ledger desta funcao**. A funcao le e grava so sob
 * `check-rate-limit:<endpoint>`; linha sob o slug cru (o que
 * `_shared/rateLimiter.ts` grava para as suas 18 functions) e de proposito
 * invisivel para ela — e o ultimo teste deste arquivo prova o inverso.
 */
function semear(linha: Partial<Linha>): void {
  const base = {
    ip_address: "203.0.113.9",
    endpoint: "endpoint-a",
    request_count: 1,
    blocked: false,
    window_start: new Date().toISOString(),
    created_at: new Date().toISOString(),
    ...linha,
  };
  rateLimitLogs.push({ ...base, endpoint: chave(base.endpoint) });
}

function zerar(): void {
  rateLimitLogs = [];
  securityEvents = [];
}

Deno.test({
  name: "check-rate-limit: bloqueio de um endpoint nao atinge outro",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    zerar();
    // Bloqueio no ledger desta funcao para endpoint-a.
    semear({ endpoint: "endpoint-a", blocked: true });

    const res = await chamar("endpoint-b");

    // Sem o `.eq("endpoint", ...)` na consulta de bloqueio, isto vinha 429.
    assertEquals(res.status, 200);
    assertEquals((await res.json()).allowed, true);
  },
});

Deno.test({
  name: "check-rate-limit: bloqueio vale no proprio endpoint e nao se renova",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    zerar();
    semear({ endpoint: "endpoint-a", blocked: true });

    const res = await chamar("endpoint-a");

    assertEquals(res.status, 429);
    // A tentativa recusada nao grava outra linha `blocked=true` com
    // `created_at` = agora: era isso que empurrava a janela de 15 min para
    // frente a cada nova tentativa e tornava o bloqueio perpetuo.
    assertEquals(rateLimitLogs.length, 1);
  },
});

Deno.test({
  name: "check-rate-limit: a linha gravada conta na janela da chamada seguinte",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    zerar();
    // MAX_REQUESTS_PER_WINDOW = 100. Com 99 linhas na janela, a 1a chamada
    // chega a 100 (passa) e grava a centesima; a 2a tem de chegar a 101.
    for (let i = 0; i < 99; i++) semear({ endpoint: "endpoint-c" });

    const primeira = await chamar("endpoint-c");
    assertEquals(primeira.status, 200);
    assertEquals(rateLimitLogs.length, 100);

    const segunda = await chamar("endpoint-c");

    // Sem o fix a linha gravada pela 1a chamada guardava `agora - 60s`, que a
    // 2a chamada ja considera fora da janela: a contagem voltava a 99 e nenhum
    // 429 saia nunca.
    assertEquals(segunda.status, 429);
    const corpo = await segunda.json();
    assertFalse(corpo.allowed);
    assertEquals(corpo.blocked, true);
    // O evento critico de seguranca continua sendo registrado.
    assertEquals(securityEvents.length, 1);
    assertEquals(securityEvents[0].event_type, "rate_limit_exceeded");
  },
});

Deno.test({
  name: "check-rate-limit: bloqueio gravado com IP de terceiro nao prende esse IP nas funcoes do _shared",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    zerar();
    const ipVitima = "198.51.100.42";
    // Slug real de uma das 18 functions que usam o limitador compartilhado
    // (supabase/functions/push-send/index.ts:54).
    const alvo = "push-send";

    // Atacante: qualquer usuario autenticado — `requireUser` nao olha papel.
    // MAX_REQUESTS_PER_WINDOW = 100: a 101a chamada estoura e grava
    // `blocked = true` com o `ip_address` e o `endpoint` que ele mandou.
    let ultima: Response | undefined;
    for (let i = 0; i < 101; i++) {
      ultima = await chamar(alvo, ipVitima);
      if (i < 100) await ultima.body?.cancel();
    }
    assertEquals(ultima!.status, 429);
    assertEquals((await ultima!.json()).blocked, true);
    assertEquals(rateLimitLogs.filter((l) => l.blocked).length, 1);

    // A vitima chega em `push-send` pelo limitador compartilhado.
    const vitima = await checkRateLimit(
      new Request("http://funcao.invalido/", {
        headers: { "x-forwarded-for": ipVitima },
      }),
      alvo,
      { maxRequests: 60, windowMs: 60_000 },
    );

    // Sem o namespace do ledger, as 101 linhas (a de bloqueio inclusive) ficavam
    // sob o endpoint "push-send" e esta chamada vinha `allowed: false`: um
    // usuario autenticado qualquer prendia o IP de outra pessoa por 15 min em
    // qualquer uma das 18 functions protegidas pelo _shared.
    assertEquals(vitima.allowed, true);
    // As 101 linhas da funcao ficam no ledger proprio...
    assertEquals(
      rateLimitLogs.filter((l) => l.endpoint === `check-rate-limit:${alvo}`)
        .length,
      101,
    );
    // ...e sob a chave crua que o _shared le ha so a linha que ele mesmo
    // acabou de gravar, nenhuma marcada como bloqueio.
    const sobChaveCrua = rateLimitLogs.filter((l) => l.endpoint === alvo);
    assertEquals(sobChaveCrua.length, 1);
    assertEquals(sobChaveCrua.filter((l) => l.blocked).length, 0);
  },
});
