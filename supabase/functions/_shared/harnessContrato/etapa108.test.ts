/**
 * Etapa 108 — fuzzing real nos 4 webhooks de entrada.
 *
 * `fast-check` gera corpos a partir dos SCHEMAS de producao
 * (`carrier-webhook-receiver/contract.ts`, `lalamove-webhook/contract.ts`,
 * `rodonaves-webhook/contract.ts`, `nexus-webhook-receiver/contract.ts`) e o
 * handler exportado e chamado de verdade. Duas propriedades por webhook:
 *
 * 1. nunca 500 — com corpo valido, invalido ou lixo aleatorio, e com `fetch`
 *    devolvendo `{}`;
 * 2. corpo que fere um campo obrigatorio do contrato ⇒ 400 com `details` nao
 *    vazio (os webhooks devolvem `details: ["<campo>: <motivo>"]`; a etapa 108
 *    fala em 422/`fields`, o contrato real dos webhooks e 400/`details`).
 *
 * O contrato executavel de hoje e `validateContract` + `requireString` (os
 * handlers ainda nao chamam `v1.safeParse`; o schema `v1` descreve tipos e
 * limites). Por isso a propriedade 2 usa os campos OBRIGATORIOS de cada
 * schema — os mesmos que cada handler confere — e nao a diferenca de tipo em
 * campo opcional (ex.: `recebedor: false` passa no handler e o schema recusa;
 * `"   "` e aceito pelo `.min(1)` do schema e recusado pelo `trim` do
 * `requireString`). As duas divergencias sao achado do fuzz, registradas no
 * corpo da PR.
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
import { invoke } from "./invoke.ts";

/* ── ambiente (antes de carregar os handlers: o lalamove le o env no topo) ── */

Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
// Segredo de teste: a recusa por assinatura (401) aconteceria antes de qualquer
// validacao e mascararia a propriedade. Cada chamada assina o corpo cru com este
// segredo, como o provedor faz em producao. Nada de `x-test-mode`: o bypass e
// recusado no projeto de producao (etapa 011) e o `npm test` carrega o `.env`
// de producao.
const SEGREDOS = [
  "CARRIER_WEBHOOK_SECRET",
  "LALAMOVE_API_SECRET",
  "RODONAVES_WEBHOOK_SECRET",
  "NEXUS_WEBHOOK_SECRET",
];
for (const nome of SEGREDOS) Deno.env.set(nome, "segredo-de-teste");

const { handler: carrier } =
  await import("../../carrier-webhook-receiver/index.ts");
const { handler: lalamove } = await import("../../lalamove-webhook/index.ts");
const { handler: rodonaves } = await import("../../rodonaves-webhook/index.ts");
const { handler: nexus } =
  await import("../../nexus-webhook-receiver/index.ts");

const fetchOriginal = globalThis.fetch;
function stubarFetch(): void {
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    )) as typeof fetch;
}
function restaurarFetch(): void {
  globalThis.fetch = fetchOriginal;
}

/** `undefined` vira `{}`: o harness nao manda corpo nenhum e o handler leria string vazia. */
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

/** Chama o webhook como o provedor chama: corpo cru + assinatura no cabecalho do provedor. */
async function chamar(
  webhook: Webhook,
  corpo: unknown,
): Promise<{ status: number; json: unknown; texto: string }> {
  const raw = corpoCru(corpo);
  const res = await invoke(webhook.handler, {
    body: raw,
    headers: { [webhook.cabecalho]: await assinar(raw) },
  });
  return { status: res.status, json: res.json, texto: res.texto };
}

/* ── geradores ────────────────────────────────────────────────────────── */

/** Texto curto qualquer, inclusive vazio e so espacos (que o `requireString` recusa). */
const texto = fc.oneof(fc.string(), fc.constantFrom(" ", "  ", "a", "-"));
const valorLivre = fc.oneof(
  texto,
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
  fc.constant(undefined),
);
/** Objeto com chaves arbitrarias (o `passthrough` dos 4 contratos aceita sobras). */
const objetoLivre = fc.dictionary(fc.string(), valorLivre, { maxKeys: 3 });

/** Corpo de webhook: objeto estruturado OU lixo de qualquer tipo. */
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
      chave_nfe: valorLivre,
      status_code: valorLivre,
      status_descricao: valorLivre,
      data_evento: valorLivre,
      event_code: valorLivre,
      step_code: valorLivre,
      proceda_code: valorLivre,
      historic_id: valorLivre,
      recebedor: valorLivre,
      event_id: valorLivre,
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

/** Valor que fere uma string obrigatoria: ausente, vazia, so espacos, nao-texto. */
const quebraTexto = fc.constantFrom(
  undefined,
  "",
  "   ",
  0,
  1,
  -1,
  null,
  true,
  {},
  [],
);
/** Valor que fere um objeto obrigatorio: ausente ou falsy. */
const quebraObjeto = fc.constantFrom(undefined, null, false, 0, "");

/* ── propriedades ─────────────────────────────────────────────────────── */

interface Webhook {
  nome: string;
  /** Cabecalho de assinatura de cada provedor (`x-lalamove-signature` etc.). */
  cabecalho: string;
  handler: (req: Request) => Promise<Response>;
  /** Corpo aleatorio para a propriedade "nunca 500". */
  corpo: fc.Arbitrary<unknown>;
  /** Corpo que fere um campo obrigatorio do contrato, para a propriedade "invalido ⇒ 400". */
  invalido: fc.Arbitrary<unknown>;
}

const WEBHOOKS: Webhook[] = [
  {
    nome: "carrier-webhook-receiver",
    cabecalho: "x-webhook-signature",
    handler: carrier as Webhook["handler"],
    corpo: corpoCarrier,
    // carrier_id (>=2) e event_type (>=3) sao obrigatorios no schema e no handler.
    invalido: fc.oneof(
      fc.record({
        carrier_id: quebraTexto,
        event_type: fc.constant("ORDER_UPDATED"),
      }),
      fc.record({
        carrier_id: fc.constant("carrier-1"),
        event_type: quebraTexto,
      }),
    ),
  },
  {
    nome: "lalamove-webhook",
    cabecalho: "x-lalamove-signature",
    handler: lalamove as Webhook["handler"],
    corpo: corpoLalamove,
    // eventType e data sao obrigatorios no schema e no handler (`if (!p.data)`).
    invalido: fc.oneof(
      fc.record({ eventType: quebraTexto, data: fc.constant({}) }),
      fc.record({
        eventType: fc.constant("ORDER_STATUS_CHANGED"),
        data: quebraObjeto,
      }),
    ),
  },
  {
    nome: "rodonaves-webhook",
    cabecalho: "x-rodonaves-signature",
    handler: rodonaves as Webhook["handler"],
    corpo: corpoRodonaves,
    invalido: fc.oneof(
      // status_code obrigatorio.
      fc.record({ nf_numero: fc.constant("12345"), status_code: quebraTexto }),
      // nf_numero OU codigo_rastreamento obrigatorios (ambos ausentes/vazios).
      fc.record({
        nf_numero: fc.constantFrom(undefined, "", "  "),
        codigo_rastreamento: fc.constantFrom(undefined, "", "  "),
        status_code: fc.constant("1"),
      }),
    ),
  },
  {
    nome: "nexus-webhook-receiver",
    cabecalho: "x-webhook-signature",
    handler: nexus as Webhook["handler"],
    corpo: corpoNexus,
    // So passa quem e `messages.upsert` com `data` ou `source: "generic_api"` com carrier_id e text.
    invalido: fc.oneof(
      fc.record({ event: quebraTexto }),
      fc.record({ event: fc.constant("messages.upsert"), data: quebraObjeto }),
      fc.record({
        source: fc.constant("generic_api"),
        carrier_id: fc.constant("c1"),
        text: quebraTexto,
      }),
    ),
  },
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
          assert(
            res.status !== 500,
            webhook.nome +
              " respondeu 500 para " +
              JSON.stringify(corpo)?.slice(0, 200),
          );
        }),
        { numRuns: CASOS },
      );
    } finally {
      restaurarFetch();
    }
  });

  // Envelope unico (`_shared/contracts/respond.ts`): desde que o schema Zod de
  // cada `contract.ts` passou a recusar o corpo, a falha de validacao sai 422
  // com `code`/`message`/`fields[].path`, nao mais 400 com `details[]` de texto
  // solto. O que se mede continua sendo o mesmo: a recusa cita o campo.
  Deno.test(
    `${webhook.nome}: campo obrigatorio ferido ⇒ 422 com campo identificado`,
    async () => {
      stubarFetch();
      try {
        await fc.assert(
          fc.asyncProperty(webhook.invalido, async (corpo) => {
            const json = JSON.parse(corpoCru(corpo));
            const res = await chamar(webhook, corpo);
            assertEquals(
              res.status,
              422,
              webhook.nome +
                " devolveu " +
                res.status +
                " para corpo invalido " +
                JSON.stringify(json)?.slice(0, 200),
            );
            const body = res.json as {
              code?: unknown;
              message?: unknown;
              fields?: unknown;
            } | null;
            assertEquals(body?.code, "VALIDATION_FAILED");
            assert(
              typeof body?.message === "string" &&
                body.message.trim().length > 0,
              webhook.nome +
                " respondeu 422 sem mensagem: " +
                res.texto.slice(0, 200),
            );
            const fields =
              body && typeof body === "object" ? body.fields : undefined;
            assert(
              Array.isArray(fields) && fields.length > 0,
              webhook.nome +
                " respondeu 422 sem campo identificado: " +
                res.texto.slice(0, 200),
            );
            for (const item of fields) {
              const path = (item as { path?: unknown })?.path;
              assert(
                typeof path === "string" && path.trim().length > 0,
                webhook.nome +
                  " devolveu item sem path em fields: " +
                  JSON.stringify(item),
              );
            }
          }),
          { numRuns: CASOS },
        );
      } finally {
        restaurarFetch();
      }
    },
  );
}
