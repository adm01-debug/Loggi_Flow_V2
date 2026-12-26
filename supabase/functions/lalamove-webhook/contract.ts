/**
 * Contrato v1 do `lalamove-webhook` (etapa 039).
 *
 * Congela o shape que o handler consome hoje (`:180`): `eventType` mais um
 * objeto `data`. Cada evento tem um `data` diferente, e o `discriminatedUnion`
 * deixa o erro apontar o CAMPO errado (`data.status`) em vez do evento inteiro.
 *
 * `eventType` fora da lista cai no ramo generico (`data` livre): o handler
 * responde 202 e registra alerta de evento nao tratado — recusar aqui mudaria
 * esse comportamento, e o Lalamove passaria a reenviar para sempre.
 *
 * `eventId` e opcional: sem ele a chave de idempotencia vem de
 * `orderId-status-timestamp` (`:116-120`) ou do hash do corpo. Nao vira
 * obrigatorio nesta versao; a obrigatoriedade e a etapa 118 (v2).
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Campos acessorios sao `.nullish()`, nao `.optional()`: parceiro que serializa
 * ausencia como `null` tinha o evento processado antes de o schema ser ligado ao
 * handler, e recusa-lo agora seria perder evento legitimo. Os obrigatorios de
 * cada ramo seguem estritos.
 */

const DATA_MAX_BYTES = 64 * 1024;
/**
 * Paridade com o `requireString` que fazia a recusa ate o schema ser ligado ao
 * handler: ele usava `val.trim().length === 0`, enquanto `min(n)` do Zod aceita
 * "   ". Sem isto um campo so com espaco passava a seguir para o handler.
 */
const soEspacos = (valor: string) => valor.trim().length > 0;
const RECUSA_SO_ESPACOS = { message: "nao pode ser so espaco em branco" };

const textoCurto = z.string().min(1).max(128);
/** Epoch em ms (numero) ou ISO-8601 — o handler aceita os dois. */
const quando = z.union([z.string().max(40), z.number()]).nullish();

const coordenada = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .passthrough();

const motorista = z
  .object({
    driverId: textoCurto.nullish(),
    name: z.string().max(160).nullish(),
    phone: z.string().max(32).nullish(),
    plateNumber: z.string().max(16).nullish(),
    location: coordenada.nullish(),
  })
  .passthrough();

const alteracaoDeStatus = z
  .object({
    orderId: textoCurto,
    status: z.string().min(1).max(64),
    timestamp: quando,
    location: coordenada.nullish(),
  })
  .passthrough();

const posicaoDoMotorista = z
  .object({
    orderId: textoCurto,
    driverId: textoCurto.nullish(),
    location: coordenada,
    timestamp: quando,
  })
  .passthrough();

const motoristaAlocado = z
  .object({
    orderId: textoCurto,
    driver: motorista,
  })
  .passthrough();

const pedidoEncerrado = z
  .object({
    orderId: textoCurto,
    reason: z.string().max(500).nullish(),
  })
  .passthrough();

const eventId = z.string().min(1).max(128).nullish();

/** `data` livre, so para o ramo generico: no evento tratado o shape e fechado. */
const dataLivre = z
  .record(z.unknown())
  .refine(
    (d) => JSON.stringify(d ?? {}).length <= DATA_MAX_BYTES,
    `data passa de ${DATA_MAX_BYTES} bytes`,
  )
  .nullish();

/** Eventos que o handler trata, cada um com o `data` que ele le. */
const tratados = z.discriminatedUnion("eventType", [
  z
    .object({
      eventType: z.literal("ORDER_STATUS_CHANGED"),
      data: alteracaoDeStatus,
      eventId,
    })
    .passthrough(),
  z
    .object({
      eventType: z.literal("DRIVER_LOCATION_UPDATED"),
      data: posicaoDoMotorista,
      eventId,
    })
    .passthrough(),
  z
    .object({
      eventType: z.literal("DRIVER_ASSIGNED"),
      data: motoristaAlocado,
      eventId,
    })
    .passthrough(),
  z
    .object({
      eventType: z.literal("ORDER_CANCELED"),
      data: pedidoEncerrado,
      eventId,
    })
    .passthrough(),
  z
    .object({
      eventType: z.literal("ORDER_EXPIRED"),
      data: pedidoEncerrado,
      eventId,
    })
    .passthrough(),
]);

/** Nomes que o handler trata: sem eles no ramo generico, o erro aponta o campo. */
const EVENTOS_TRATADOS = [
  "ORDER_STATUS_CHANGED",
  "DRIVER_LOCATION_UPDATED",
  "DRIVER_ASSIGNED",
  "ORDER_CANCELED",
  "ORDER_EXPIRED",
] as const;

/** Evento fora da lista: `data` livre, o handler responde 202 com alerta. */
const naoTratado = z
  .object({
    eventType: z
      .string()
      .min(1)
      .max(64)
      .refine(soEspacos, RECUSA_SO_ESPACOS)
      .refine(
        (e) => !(EVENTOS_TRATADOS as readonly string[]).includes(e),
        "evento tratado com data invalido",
      ),
    eventId,
    data: dataLivre,
  })
  .passthrough();

/**
 * `z.union` esconde o erro dos ramos (so sobra `invalid_union` sem caminho),
 * entao decidimos o ramo ANTES: evento conhecido vai para a discriminada, que
 * devolve `data.orderId`/`data.status`; o resto cai no generico.
 */ export const v1 = z
  .object({ eventType: z.unknown() })
  .passthrough()
  .superRefine((corpo, ctx) => {
    if (JSON.stringify(corpo.data ?? {}).length > DATA_MAX_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["data"],
        message: `data passa de ${DATA_MAX_BYTES} bytes`,
      });
      return;
    }
    const conhecido =
      typeof corpo.eventType === "string" &&
      (EVENTOS_TRATADOS as readonly string[]).includes(corpo.eventType);
    const escolhido = conhecido ? tratados : naoTratado;
    const r = escolhido.safeParse(corpo);
    if (!r.success) {
      for (const issue of r.error.issues) {
        ctx.addIssue({ ...issue, path: issue.path });
      }
    }
  })
  .transform((corpo) => corpo as Input);

export type Input = z.infer<typeof tratados> | z.infer<typeof naoTratado>;

/**
 * Schema do corpo para o OpenAPI (`scripts/contracts/gen-openapi.mjs`): os dois
 * ramos que o `superRefine` de `v1` escolhe. O `v1` e um objeto frouxo com
 * `transform`, que `z.toJSONSchema` nao consegue descrever.
 */
export const v1OpenAPI = z.union([tratados, naoTratado]);
