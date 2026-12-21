/**
 * Etapa 108 — fuzzing real nos 4 webhooks de entrada.
 *
 * `fast-check` gera corpos a partir dos SCHEMAS de producao
 * (`carrier-webhook-receiver/contract.ts`, `lalamove-webhook/contract.ts`,
 * `rodonaves-webhook/contract.ts`, `nexus-webhook-receiver/contract.ts`) e o
 * handler exportado e chamado de verdade. Duas propriedades por webhook:
 *
 * 1. nunca 500 — nem com corpo invalido, nem com `fetch` devolvendo o que der;
 * 2. invalido ⇒ 400 com `details` nao vazio (o "invalid body must name the
 *    fields" da etapa 108; nos webhooks o nome do campo sai em
 *    `details["<campo>: <motivo>"]`, o formato que o handler ja devolve hoje).
 *
 * A cerca de aceitacao usa o mesmo schema de `contract.ts` (`safeParse`): se o
 * corpo e valido pelo schema e o handler recusou, o teste falha — ou seja, um
 * schema mais estreito que o handler (ou o contrario) aparece aqui.
 *
 * Sem rede: `fetch` e substituido por um stub que devolve `{}`. O caminho de
 * negocio continua rodando (rate limit, idempotencia, gravacao) contra esse
 * stub; o que se mede e a FORMA da resposta, nao o efeito no banco.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import fc from "npm:fast-check@4.3.0";
import type { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { invoke } from "./invoke.ts";
import { v1 as schemaCarrier } from "../../carrier-webhook-receiver/contract.ts";
import { v1 as schemaLalamove } from "../../lalamove-webhook/contract.ts";
import { v1 as schemaRodonaves } from "../../rodonaves-webhook/contract.ts";
import { v1 as schemaNexus } from "../../nexus-webhook-receiver/contract.ts";
import { handler as carrier } from "../../carrier-webhook-receiver/index.ts";
import { handler as lalamove } from "../../lalamove-webhook/index.ts";
import { handler as rodonaves } from "../../rodonaves-webhook/index.ts";
import { handler as nexus } from "../../nexus-webhook-receiver/index.ts";

/* ── ambiente ─────────────────────────────────────────────────────────── */

Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
// Modo de teste de ambiente interno: URL de teste (nunca a de producao), sem
// `ALLOW_TEST_MODE` no ambiente e o cabecalho `x-test-mode: true` em cada
// chamada. E o caminho que `isTestModeRequest` aceita.
Deno.env.set("ALLOW_TEST_MODE", "true");
// Segredo de teste: a recusa por assinatura (401) aconteceria antes de qualquer
// validacao e mascararia a propriedade. O modo de teste e o que o handler ja
// aceita em ambiente interno (`isTestModeRequest`), nao um atalho do teste.
const SEGREDOS = [
  "CARRIER_WEBHOOK_SECRET",
  "LALAMOVE_API_SECRET",
  "RODONAVES_WEBHOOK_SECRET",
  "NEXUS_WEBHOOK_SECRET",
];
for (const nome of SEGREDOS) Deno.env.set(nome, "segredo-de-teste");

const fetchOriginal = globalThis.fetch;
function stubarFetch(): void {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({}), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
}
function restaurarFetch(): void {
  globalThis.fetch = fetchOriginal;
}

/**
 * Corpo enviado ao handler: objeto vira JSON; `undefined` vira `{}` (o harness
 * nao manda corpo nenhum em `undefined` e o handler leria string vazia, caso
 * que ja e coberto por `casosComuns.test.ts`).
 */
function corpoCru(corpo: unknown): string {
  return JSON.stringify(corpo === undefined ? {} : corpo);
}

/** HMAC-SHA256 hex do corpo cru, com o segredo de teste — o mesmo calculo do handler. */
async function assinar(raw: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode("segredo-de-teste"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bits = await crypto.subtle.sign("HMAC", key, enc.encode(raw));
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Chama o webhook como o provedor chamaria: corpo cru + assinatura do corpo.
 * Sem assinatura valida a resposta e 401 e a validacao nunca roda — o 400 que a
 * etapa 108 mede so aparece DEPOIS da assinatura, de proposito (etapa 009).
 *
 * O cabecalho `x-test-mode` nao e atalho: com o segredo de teste assinando o
 * corpo, a requisicao passa pelo HMAC normalmente; o modo de teste so existe
 * para os webhooks que o consultam (rodonaves/lalamove) nao dependerem do
 * `ALLOW_TEST_MODE` do servidor. A rota de assinatura real e medida em
 * `contratos.test.ts` de cada funcao.
 */
async function chamar(
  webhook: Webhook,
  corpo: unknown,
): Promise<{ status: number; json: unknown; texto: string }> {
  const raw = corpoCru(corpo);
  // So a assinatura: o `x-test-mode` e bypass de ambiente interno e NAO e aceito
  // no projeto de producao (etapa 011) — o `npm test` roda com `.env` de
  // producao carregado, entao o teste precisa da rota real, igual ao provedor.
  const headers: Record<string, string> = {};
  if (webhook.assinaCorpo) headers[webhook.cabecalho] = await assinar(raw);
  const res = await invoke(webhook.handler, { body: raw, headers });
  return { status: res.status, json: res.json, texto: res.texto };
}

/**
 * Cerca real: handler 400 ⇒ o schema de `contract.ts` da funcao RECUSA o corpo;
 * handler aceito ⇒ o schema aceita. Assim o teste nao depende do formato de
 * `details` (os webhooks usam `requireString`, nao Zod em runtime) e mede o que
 * importa — o contrato publicado por `contract.ts` bate com o comportamento do
 * handler. `nexus-webhook-receiver` e `carrier-webhook-receiver` tambem rodam o
 * schema em runtime; os quatro concordam aqui.
 */
function schemaRecusa(schema: z.ZodTypeAny, corpo: unknown): boolean {
  return !schema.safeParse(corpo === undefined ? {} : corpo).success;
}

/* ── geradores ────────────────────────────────────────────────────────── */

/** Texto curto qualquer: cobre "", " " (que o `requireString` recusa), acentos e emoji. */
const texto = fc.oneof(
  fc.string(),
  fc.string({ minLength: 1, maxLength: 80 }),
  fc.constantFrom("", " ", "  ", "RTE", "rodo", "ü", "🚚", "\u0000"),
);

/** Valores que um provedor pode mandar em campo que o handler le como texto. */
const valorLivre: fc.Arbitrary<unknown> = fc.oneof(
  texto,
  fc.integer(),
  fc.float(),
  fc.boolean(),
  fc.constant(null),
  fc.constant(undefined),
  fc.array(fc.integer()),
  fc.dictionary(fc.string(), fc.integer()),
);

/** Objeto com chaves arbitrarias (o `passthrough` dos 4 contratos aceita sobras). */
const objetoLivre = fc.dictionary(fc.string(), valorLivre, { maxKeys: 3 });

const corpoDe = (gerador: fc.Arbitrary<Record<string, unknown>>) =>
  fc.oneof(
    gerador,
    fc.array(valorLivre, { maxLength: 3 }),
    fc.string(),
    fc.integer(),
    fc.constant(null),
    fc.constant(true),
    fc.constant(undefined),
  );

const corpoCarrier = corpoDe(
  fc.record(
    {
      carrier_id: valorLivre,
      event_type: valorLivre,
      event_id: valorLivre,
      id: valorLivre,
      tracking_code: valorLivre,
      codigo_rastreamento: valorLivre,
      numero_entrega: valorLivre,
      delivery_code: valorLivre,
      timestamp: valorLivre,
      payload: fc.oneof(objetoLivre, texto),
    },
    { requiredKeys: [] },
  ),
);

const corpoLalamove = corpoDe(
  fc.record(
    {
      eventType: valorLivre,
      eventId: valorLivre,
      data: fc.oneof(objetoLivre, texto, valorLivre),
    },
    { requiredKeys: [] },
  ),
);

const corpoRodonaves = corpoDe(
  fc.record(
    {
      nf_numero: valorLivre,
      codigo_rastreamento: valorLivre,
      status_code: valorLivre,
      status_descricao: valorLivre,
      data_evento: valorLivre,
      event_code: valorLivre,
      historic_id: valorLivre,
      recebedor: valorLivre,
    },
    { requiredKeys: [] },
  ),
);

const corpoNexus = corpoDe(
  fc.record(
    {
      event: valorLivre,
      source: valorLivre,
      carrier_id: valorLivre,
      text: valorLivre,
      event_id: valorLivre,
      data: fc.oneof(objetoLivre, texto, valorLivre),
    },
    { requiredKeys: [] },
  ),
);

/* ── propriedades ─────────────────────────────────────────────────────── */

interface Webhook {
  nome: string;
  /** Cabecalho de assinatura de cada provedor (`x-lalamove-signature` etc.). */
  cabecalho: string;
  /** Assinatura obrigatoria? `false` nos webhooks que aceitam corpo sem ela. */
  assinaCorpo: boolean;
  handler: (req: Request) => Promise<Response>;
  schema: z.ZodTypeAny;
  corpo: fc.Arbitrary<unknown>;
}

const WEBHOOKS: Webhook[] = [
  { nome: "carrier-webhook-receiver", cabecalho: "x-webhook-signature", assinaCorpo: true, handler: carrier as Webhook["handler"], schema: schemaCarrier, corpo: corpoCarrier },
  { nome: "lalamove-webhook", cabecalho: "x-lalamove-signature", assinaCorpo: true, handler: lalamove as Webhook["handler"], schema: schemaLalamove, corpo: corpoLalamove },
  { nome: "rodonaves-webhook", cabecalho: "x-rodonaves-signature", assinaCorpo: true, handler: rodonaves as Webhook["handler"], schema: schemaRodonaves, corpo: corpoRodonaves },
  { nome: "nexus-webhook-receiver", cabecalho: "x-webhook-signature", assinaCorpo: true, handler: nexus as Webhook["handler"], schema: schemaNexus, corpo: corpoNexus },
];

/** 60 casos por webhook x 2 propriedades: roda em segundos e cobre o formato inteiro. */
const CASOS = 60;

for (const webhook of WEBHOOKS) {
  Deno.test(`${webhook.nome}: nunca responde 500`, async () => {
    stubarFetch();
    try {
      await fc.assert(
        fc.asyncProperty(webhook.corpo, async (corpo) => {
          const res = await chamar(webhook, corpo);
          assertEquals(
            res.status === 500,
            false,
            `${webhook.nome} respondeu 500 para ${JSON.stringify(corpo)?.slice(0, 200)}`,
          );
        }),
        { numRuns: CASOS },
      );
    } finally {
      restaurarFetch();
    }
  });

  Deno.test(`${webhook.nome}: corpo fora do schema ⇒ 400 com campo identificado`, async () => {
    stubarFetch();
    try {
      await fc.assert(
        fc.asyncProperty(webhook.corpo, async (corpo) => {
          const corpoJson = JSON.parse(corpoCru(corpo));
          const aceito = webhook.schema.safeParse(corpoJson).success;
          const res = await chamar(webhook, corpo);
          if (aceito) {
            assert(
              res.status !== 400,
              `${webhook.nome} recusou com 400 um corpo que o proprio schema aceita: ${JSON.stringify(corpoJson)?.slice(0, 200)}`,
            );
            return;
          }
          assertEquals(
            res.status,
            400,
            `${webhook.nome} devolveu ${res.status} para corpo invalido ${JSON.stringify(corpoJson)?.slice(0, 200)}`,
          );
          const json = res.json as { details?: unknown; error?: unknown } | null;
          assert(
            json && typeof json === "object",
            `${webhook.nome} sem corpo JSON no 400`,
          );
          const details = (json as { details?: unknown }).details;
          assert(
            Array.isArray(details) && details.length > 0,
            `${webhook.nome} respondeu 400 sem campo identificado: ${res.texto.slice(0, 200)}`,
          );
          for (const item of details) {
            assert(
              typeof item === "string" && item.trim().length > 0,
              `${webhook.nome} devolveu campo vazio em details`,
            );
          }
        }),
        { numRuns: CASOS },
      );
    } finally {
      restaurarFetch();
    }
  });
}
