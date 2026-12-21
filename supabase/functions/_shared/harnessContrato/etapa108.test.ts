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
  handler: (req: Request) => Promise<Response>;
  schema: z.ZodTypeAny;
  corpo: fc.Arbitrary<unknown>;
}

const WEBHOOKS: Webhook[] = [
  { nome: "carrier-webhook-receiver", handler: carrier as Webhook["handler"], schema: schemaCarrier, corpo: corpoCarrier },
  { nome: "lalamove-webhook", handler: lalamove as Webhook["handler"], schema: schemaLalamove, corpo: corpoLalamove },
  { nome: "rodonaves-webhook", handler: rodonaves as Webhook["handler"], schema: schemaRodonaves, corpo: corpoRodonaves },
  { nome: "nexus-webhook-receiver", handler: nexus as Webhook["handler"], schema: schemaNexus, corpo: corpoNexus },
];

/** 60 casos por webhook x 2 propriedades: roda em segundos e cobre o formato inteiro. */
const CASOS = 60;

for (const webhook of WEBHOOKS) {
  Deno.test(`${webhook.nome}: nunca responde 500`, async () => {
    stubarFetch();
    try {
      await fc.assert(
        fc.asyncProperty(webhook.corpo, async (corpo) => {
          const res = await invoke(webhook.handler, {
            body: corpo === undefined ? "{}" : corpo,
            headers: { "x-test-mode": "1" },
          });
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
          const corpoJson = corpo === undefined ? null : corpo;
          const aceito = webhook.schema.safeParse(corpoJson).success;
          const res = await invoke(webhook.handler, {
            body: corpo === undefined ? "{}" : corpo,
            headers: { "x-test-mode": "1" },
          });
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
