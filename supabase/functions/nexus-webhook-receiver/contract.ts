/**
 * Contrato v1 do `nexus-webhook-receiver` (etapa 043).
 *
 * Duas origens entram na mesma porta, e cada uma exige um conjunto diferente:
 *
 * - `messages.upsert` — payload da Evolution API. O handler so precisa de
 *   `data.key.remoteJid` (de onde tira o telefone do contato) e de
 *   `data.key.id` (chave de idempotencia). O resto do envelope da Evolution
 *   muda de versao para versao, entao fica passthrough.
 * - `generic_api` — `carrier_id` e `text` obrigatorios; `cotacao_id` opcional.
 *
 * O `event` NAO vira obrigatorio no ramo Evolution porque a Evolution nao
 * manda esse campo em `connection.update`; quem chega sem `event` e sem
 * `source` ja era recusado antes e continua sendo (`:198`).
 *
 * `phone` no formato E.164 e conferido no ramo generic: o handler aceita
 * `carrier_id` uuid ou codigo livre, mas telefone sempre com DDD.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const BODY_MAX_BYTES = 128 * 1024;

/** `5511999999999@s.whatsapp.net` — a Evolution manda com sufixo de servidor. */
const remoteJid = z.string().min(5).max(64).refine(
  (j) => /^\+?\d{6,20}(@\S+)?$/.test(j),
  "remoteJid deve comecar com o telefone",
);

const chaveDaMensagem = z.object({
  remoteJid,
  id: z.string().min(1).max(128).optional(),
  fromMe: z.boolean().optional(),
}).passthrough();

const eventoEvolution = z.object({
  event: z.literal("messages.upsert"),
  data: z.object({ key: chaveDaMensagem }).passthrough(),
  event_id: z.string().min(1).max(128).optional(),
}).passthrough();

const eventoGenerico = z.object({
  source: z.literal("generic_api"),
  /** uuid da transportadora ou codigo livre do gateway. */
  carrier_id: z.string().min(1).max(64),
  /** Texto cru que o `normalize-freight-response` interpreta. */
  text: z.string().min(1).max(64 * 1024),
  cotacao_id: z.string().uuid().optional(),
  event_id: z.string().min(1).max(128).optional(),
}).passthrough();

const EVENTOS_CONHECIDOS = ["messages.upsert"] as const;

export type EvolutionInput = z.infer<typeof eventoEvolution>;
export type GenericoInput = z.infer<typeof eventoGenerico>;
export type Input = EvolutionInput | GenericoInput;

/**
 * Schema do corpo para o OpenAPI (`scripts/contracts/gen-openapi.mjs`): os dois
 * ramos que o `superRefine` de `v1` escolhe. O `v1` e um objeto frouxo com
 * `transform`, que `z.toJSONSchema` nao consegue descrever.
 */
export const v1OpenAPI = z.union([eventoEvolution, eventoGenerico]);

/**
 * Escolhe o ramo antes de validar: `z.union` engoliria o caminho do erro e
 * devolveria so `invalid_union`.
 */
export const v1 = z
  .object({
    event: z.unknown(),
    source: z.unknown(),
    data: z.unknown(),
  })
  .passthrough()
  .superRefine((corpo, ctx) => {
    if (JSON.stringify(corpo).length > BODY_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [],
        message: `body passa de ${BODY_MAX_BYTES} bytes`,
      });
      return;
    }
    const escolhido = (EVENTOS_CONHECIDOS as readonly unknown[]).includes(
        corpo.event,
      )
      ? eventoEvolution
      : corpo.source === "generic_api"
      ? eventoGenerico
      : null;

    if (!escolhido) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["event"],
        message: "evento nao suportado: esperava messages.upsert ou generic_api",
      });
      return;
    }
    const r = escolhido.safeParse(corpo);
    if (!r.success) {
      for (const issue of r.error.issues) ctx.addIssue(issue);
    }
  })
  .transform((corpo) => corpo as Input);