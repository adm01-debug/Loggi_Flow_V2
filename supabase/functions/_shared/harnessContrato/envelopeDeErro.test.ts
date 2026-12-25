/**
 * Envelope em toda resposta de erro (etapa 103).
 *
 * Qualquer 4xx/5xx que uma edge function devolva precisa caber no catalogo:
 * `code` conhecido, `code` e status HTTP coerentes entre si e os campos
 * obrigatorios presentes. O teste provoca recusas reais (JSON quebrado,
 * metodo errado, corpo acima do teto) e valida o que volta.
 *
 * Respostas 2xx nao sao olhadas aqui: o assunto e o que sai quando algo da
 * errado.
 */
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ERROR_CODES } from "../contracts/errorCodes.ts";
import { invoke } from "./invoke.ts";
import { HANDLERS } from "./registroHandlers.ts";

Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
// Sem estes o kit da malha de eventos responde 500 "sem_segredo", que nao e
// recusa de contrato e sim configuracao ausente no processo de teste.
Deno.env.set("PROMO_EVENTOS_CRON_SECRET", "cron-de-teste");
Deno.env.set("PROMO_EVENTOS_WEBHOOK_SECRETS", "webhook-de-teste");

interface Resposta {
  status: number;
  json: unknown;
  texto: string;
}

/** Codigos que o catalogo aceita; o valor e o status canonico. */
const CATALOGO: Record<string, number> = ERROR_CODES;

function codigoDoCorpo(json: unknown): string | null {
  if (json === null || typeof json !== "object") return null;
  const obj = json as Record<string, unknown>;
  if (typeof obj.code === "string") return obj.code;
  // Funcoes ainda nao migradas mandam o codigo em `error`.
  if (typeof obj.error === "string" && obj.error in CATALOGO) return obj.error;
  return null;
}

/** 4xx/5xx de funcoes antigas tambem valem: o assunto e o status/codigo. */
function verificar(nome: string, res: Resposta, gatilho: string) {
  if (res.status < 400 || res.status >= 600) return;

  const codigo = codigoDoCorpo(res.json);
  if (codigo === null) {
    // Toda funcao nova devolve `code`. As antigas usam `error` livre; o
    // limite aceito aqui e um codigo do catalogo ou um rotulo curto.
    const bruto = res.json as Record<string, unknown> | null;
    const rotulo = bruto
        ? (typeof bruto.error === "string" ? bruto.error : typeof bruto.erro === "string" ? bruto.erro : "")
        : "";
    assert(
      rotulo.length > 0 && rotulo.length <= 80,
      `${nome} (${gatilho}): status ${res.status} sem codigo legivel — ${res.texto.slice(0, 160)}`,
    );
    return;
  }

  assert(
    codigo in CATALOGO,
    `${nome} (${gatilho}): codigo '${codigo}' fora do catalogo`,
  );

  const esperado = CATALOGO[codigo];
  // DUPLICATE_EVENT sai 200; todo o resto casa com o status do catalogo.
  const aceitos = codigo === "DUPLICATE_EVENT" ? [200] : [esperado];
  // INTERNAL_ERROR pode vir de um 503 de health ou de um 5xx do handler.
  if (codigo === "INTERNAL_ERROR") aceitos.push(500, 502, 503);
  if (codigo === "UPSTREAM_ERROR") aceitos.push(502, 503, 504);
  if (codigo === "UNAUTHORIZED") aceitos.push(401, 403);

  assert(
    aceitos.includes(res.status),
    `${nome} (${gatilho}): codigo ${codigo} com status ${res.status} — catalogo diz ${esperado}`,
  );
}

const GATILHOS: { nome: string; invocar: (h: (typeof HANDLERS)[0]["handler"]) => Promise<Resposta> }[] = [
  {
    nome: "JSON invalido",
    invocar: (h) => invoke(h, { body: "{nao-e-json" }),
  },
  {
    nome: "sem corpo",
    invocar: (h) => invoke(h, { semCorpo: true }),
  },
  {
    nome: "metodo PUT",
    invocar: (h) => invoke(h, { method: "PUT", semCorpo: true }),
  },
  {
    nome: "corpo acima do teto",
    invocar: (h) => invoke(h, { body: JSON.stringify({ a: "x".repeat(1024 * 1024 + 512) }) }),
  },
];

/**
 * O `SUPABASE_URL` acima e falso, mas alguns handlers falam com o PostgREST
 * antes de recusar (`checkRateLimit` le e grava `rate_limit_logs`). Sem stub
 * cada `fetch` ia a DNS real, esperava o timeout e o arquivo sozinho levava
 * ~10 min (medido em 2026-12-24); com ele o mesmo arquivo roda em <1 s.
 *
 * A resposta imita o PostgREST de verdade: lista vazia no corpo (nada
 * bloqueado, contagem zero) e `Content-Range: 0-0/0` para `.select(...,
 * { count: "exact", head: true })` ler zero em vez de `null`. A semantica
 * "primeira requisicao passa" e a que o banco real devolveria num projeto
 * limpo; o mesmo padrao de stub e usado em `etapa108.test.ts`.
 */
const fetchOriginal = globalThis.fetch;
function stubarFetch(): void {
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-range": "0-0/0",
        },
      }),
    )) as typeof fetch;
}

for (const entrada of HANDLERS) {
  Deno.test(`${entrada.nome}: resposta de erro cabe no catalogo`, async () => {
    stubarFetch();
    try {
      for (const gatilho of GATILHOS) {
        const r = await gatilho.invocar(entrada.handler);
        // `health` e diagnostico: 503 traz o relatorio de servicos, nao um
        // codigo de contrato. E a unica funcao que responde assim.
        if (entrada.nome === "health" && r.status === 503) continue;
        verificar(entrada.nome, r, gatilho.nome);
      }
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });
}
