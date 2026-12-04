// Prova do achado do grupo A: a contagem da janela comparava a coluna
// `window_start` (que recebia o limite inferior da janela) com o proprio limite
// inferior, o que exigia "instante da linha >= agora". A contagem dava 0 em toda
// chamada, `requestCount` ficava em 1 e nenhum 429 saia. Medido no banco oficial
// em 2026-12-02: 27.682 linhas desde 2026-09-03, max(request_count)=1, zero
// linha com `blocked`.
//
// O teste nao fala com o banco: ele troca o `fetch` global por um PostgREST
// falso com a tabela em memoria, para que a linha gravada pelo limitador seja a
// mesma que a chamada seguinte conta.
import {
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { checkRateLimit } from "./rateLimiter.ts";
import { log } from "./logger.ts";

Deno.env.set("SUPABASE_URL", "http://postgrest.invalido");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste-sem-valor");

interface Linha {
  ip_address: string;
  endpoint: string;
  request_count: number;
  blocked: boolean;
  window_start: string;
  created_at: string;
}

/** Tabela `rate_limit_logs` em memoria, zerada por cada caso. */
let tabela: Linha[] = [];

/** Quando preenchido, todo INSERT volta 403 com esta mensagem. */
let postRecusa: string | null = null;

/** Aplica os filtros `eq.` e `gte.` da query string sobre a tabela em memoria. */
function filtrar(params: URLSearchParams): Linha[] {
  let linhas = tabela;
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

// Instalado uma vez: o cliente do supabase-js captura o `fetch` global no
// momento em que o limitador o cria, e ele cria um por chamada.
globalThis.fetch = ((
  entrada: string | URL | Request,
  init?: RequestInit,
): Promise<Response> => {
  const url = new URL(String(entrada));
  const metodo = (init?.method ?? "GET").toUpperCase();

  if (metodo === "POST") {
    if (postRecusa) {
      return Promise.resolve(
        new Response(JSON.stringify({ message: postRecusa, code: "42501" }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }
    const corpo = JSON.parse(String(init?.body)) as Partial<Linha>[];
    for (const nova of corpo) {
      tabela.push({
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

  // `select(..., { count: "exact", head: true })` vira HEAD e le a contagem do
  // cabecalho content-range.
  if (metodo === "HEAD") {
    return Promise.resolve(
      new Response(null, {
        status: 206,
        headers: { "content-range": `0-0/${linhas.length}` },
      }),
    );
  }

  return Promise.resolve(
    new Response(JSON.stringify(linhas.map((_, i) => ({ id: `linha-${i}` }))), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
}) as typeof fetch;

function requisicao(ip = "203.0.113.7"): Request {
  return new Request("http://funcao.invalido/", {
    headers: { "x-forwarded-for": ip },
  });
}

function semear(linha: Partial<Linha>): void {
  tabela.push({
    ip_address: "203.0.113.7",
    endpoint: "endpoint-a",
    request_count: 1,
    blocked: false,
    window_start: new Date().toISOString(),
    created_at: new Date().toISOString(),
    ...linha,
  });
}

Deno.test("rateLimiter: chamada acima do limite e recusada", async () => {
  tabela = [];
  const cfg = { maxRequests: 2, windowMs: 60_000 };

  const primeira = await checkRateLimit(requisicao(), "endpoint-a", cfg);
  const segunda = await checkRateLimit(requisicao(), "endpoint-a", cfg);
  const terceira = await checkRateLimit(requisicao(), "endpoint-a", cfg);

  assertEquals(primeira.allowed, true);
  assertEquals(segunda.allowed, true);
  // Sem o fix, a contagem devolvia 0 aqui e a terceira passava.
  assertFalse(terceira.allowed);
  // A linha de bloqueio tem de ficar registrada para o bloqueio de 15 min.
  assertEquals(tabela.filter((l) => l.blocked).length, 1);
});

Deno.test("rateLimiter: linha fora da janela nao conta", async () => {
  tabela = [];
  semear({ window_start: new Date(Date.now() - 120_000).toISOString() });

  const r = await checkRateLimit(requisicao(), "endpoint-a", {
    maxRequests: 1,
    windowMs: 60_000,
  });

  assertEquals(r.allowed, true);
});

Deno.test("rateLimiter: bloqueio de um endpoint nao atinge outro", async () => {
  tabela = [];
  semear({ endpoint: "endpoint-a", blocked: true });

  const outro = await checkRateLimit(requisicao(), "endpoint-b", {
    maxRequests: 2,
    windowMs: 60_000,
  });

  // Sem o filtro de endpoint na consulta de bloqueio, o IP saia bloqueado em
  // todos os endpoints por 15 min.
  assertEquals(outro.allowed, true);
});

Deno.test("rateLimiter: bloqueio vale no proprio endpoint", async () => {
  tabela = [];
  semear({ endpoint: "endpoint-a", blocked: true });

  const mesmo = await checkRateLimit(requisicao(), "endpoint-a", {
    maxRequests: 2,
    windowMs: 60_000,
  });

  assertFalse(mesmo.allowed);
  // Requisicao de IP bloqueado nao grava linha nova (so a semeada continua).
  assertEquals(tabela.length, 1);
});

Deno.test(
  "rateLimiter: falha ao gravar a linha e registrada no log",
  async () => {
    tabela = [];
    postRecusa = "new row violates row-level security policy";
    // Intercepta pelo proprio `log.warn`, nao pelo objeto global de log: o gate
    // `npm run validate:no-console` varre tambem os `*_test.ts`, porque o filtro
    // dele e `.test.` e nao `_test.` (scripts/validate-no-console, linha 19).
    const warnOriginal = log.warn;
    const avisos: string[] = [];
    log.warn = (mensagem: string, meta?: Record<string, unknown>) => {
      avisos.push(`${mensagem} ${JSON.stringify(meta ?? {})}`);
    };

    try {
      const r = await checkRateLimit(requisicao(), "endpoint-a", {
        maxRequests: 2,
        windowMs: 60_000,
      });

      // Fail-open de proposito: o limitador nao derruba a requisicao.
      assertEquals(r.allowed, true);
      // Antes o resultado do `.insert()` era descartado: a contagem voltava a
      // zero para sempre e o limitador parava de limitar sem deixar rastro.
      assertEquals(avisos.length, 1);
      assertStringIncludes(avisos[0], "falha ao registrar em rate_limit_logs");
      assertStringIncludes(avisos[0], "row-level security");
      assertEquals(tabela.length, 0);
    } finally {
      log.warn = warnOriginal;
      postRecusa = null;
    }
  },
);
