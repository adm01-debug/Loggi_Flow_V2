/**
 * Contrato v1 do `eventos-admin`.
 *
 * Congela EXATAMENTE o corpo que o handler ja aceita hoje. A decisao de verdade
 * vive em `_shared/eventosAdmin.ts` (`decidirLeitura` para os seis paineis,
 * `decidirChamada` para as cinco acoes) e continua la; este schema so adianta a
 * mesma recusa para o envelope unico 422, sem apertar nada.
 *
 * O que foi MEDIDO no handler antes de escrever o schema
 * (`_shared/eventosAdmin.ts`, lido inteiro em 2026-12-27):
 *
 *  - `acao` decide o ramo, e o handler NAO apara: `acaoAceita` (`:51-56`) e
 *    `leituraAceita` (`:206-211`) comparam a string crua com a lista. Por isso
 *    `z.literal` sem `.trim()` e sem `.pipe()`: " fila " nunca foi aceito, e um
 *    `.trim()` aqui passaria a aceitar — mudaria o CONJUNTO, nao so o formato.
 *    A leitura e testada ANTES da acao em `index.ts:96`, entao os onze literais
 *    convivem num `discriminatedUnion` so.
 *  - `evento_id` e `destino` sao recusados por `typeof !== "string"` ou regex
 *    (`:75-80`, `:92-94`, `:112-114`, `:126-128`). Nenhum teto de tamanho alem
 *    do proprio regex: nao se inventa `.max()`.
 *  - `de`/`ate` passam por `instante()` (`:58-62`): string com 10 caracteres ou
 *    mais e `Date.parse` que nao devolve NaN. A ORDEM (`de < ate`) fica fora
 *    deste schema de proposito — `JANELA_INVERTIDA` (`:98-100`) segue sendo a
 *    recusa do handler, porque e regra entre dois campos e nao formato de um.
 *  - `limite` NAO e numero: o handler faz `Number(bruto)` (`:141` nas acoes,
 *    `:214` nas leituras). Medido em 2026-12-27: `Number("200")`=200,
 *    `Number([200])`=200, `Number(" 5 ")`=5 e `Number(true)`=1 sao todos
 *    ACEITOS hoje; um `z.number()` seco recusaria os quatro. `null` nao vira
 *    `.nullish()`: `Number(null)`=0 e o handler ja recusa (0 < 1).
 *  - `status` so existe no painel `entregas` (`:240-249`): lista nao vazia de
 *    strings do cadastro.
 *  - `fila`, `destinos` e `rotas` nao leem campo nenhum alem de `acao`
 *    (`:224-237`, `:299-327`), entao `limite` mandado junto deles continua
 *    sendo ignorado em vez de recusado.
 *
 * `.passthrough()` em todos os ramos: o handler le so as chaves acima e ignora
 * o resto do corpo (`index.ts:96,128`), logo chave extra nunca derrubou a
 * requisicao — `recusaCampoExtra: false` no registro do harness.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { DESTINO, STATUS_VALIDOS, UUID } from "../_shared/eventosAdmin.ts";

/**
 * Faixa do `limite`. A autoridade continua sendo `_shared/eventosAdmin.ts:142`
 * (acoes) e `:215` (leituras), onde os numeros estao inline nas duas funcoes de
 * decisao; aqui eles espelham o que foi medido la. Mover um lado sem o outro
 * faria o schema recusar o que o handler aceitaria.
 */
const LIMITE_MIN = 1;
const LIMITE_MAX = 500;

/** Minimo que `instante()` exige antes de chamar `Date.parse` (`:59`). */
const MIN_INSTANTE = 10;

/** `limite` com a mesma coercao do handler: `Number()` e depois inteiro na faixa. */
const limiteCoagido = z
  .unknown()
  .superRefine((valor, ctx) => {
    // Ausente: `decidirChamada`/`decidirLeitura` aplicam o padrao delas (100/200).
    if (valor === undefined) return;
    const n = Number(valor);
    if (!Number.isInteger(n) || n < LIMITE_MIN || n > LIMITE_MAX) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `limite precisa virar inteiro entre ${LIMITE_MIN} e ${LIMITE_MAX}`,
      });
    }
    // `.optional()` nao muda o que e aceito — o `superRefine` acima ja volta em
    // `undefined`, e `{ acao: "entradas" }` sem `limite` passa com ou sem ele
    // (medido em 2026-12-27 pelos testes de menor corpo valido). Ele existe pelo
    // DOCUMENTO: sem `.optional()`, o `z.toJSONSchema` do gerador do
    // `docs/api/openapi.yaml` lista `limite` em `required`, publicando como
    // obrigatorio um campo que a function aceita ausente.
  })
  .optional();

/** `status` do painel `entregas`: lista nao vazia dos status do cadastro. */
const statusDeEntrega = z
  .unknown()
  .superRefine((valor, ctx) => {
    if (valor === undefined) return;
    if (
      !Array.isArray(valor) ||
      valor.length === 0 ||
      !valor.every((s) => typeof s === "string" && STATUS_VALIDOS.includes(s))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `status precisa ser lista nao vazia de ${STATUS_VALIDOS.join(
          ", ",
        )}`,
      });
    }
    // `.optional()` pelo mesmo motivo do `limite`: `{ acao: "entregas" }` sem
    // `status` e aceito hoje, e sem isso o OpenAPI gerado diria `required`.
  })
  .optional();

/**
 * `de`/`ate`. `superRefine` com `return` e nao dois `.refine` encadeados: o Zod
 * roda todo refinement mesmo com o valor ja recusado, e dois objetos em
 * `fields[]` com o mesmo `path` confundem quem monta a mensagem por campo.
 */
const instante = z.string().superRefine((valor, ctx) => {
  if (valor.length < MIN_INSTANTE) {
    ctx.addIssue({
      code: z.ZodIssueCode.too_small,
      minimum: MIN_INSTANTE,
      type: "string",
      inclusive: true,
      message: `instante com ao menos ${MIN_INSTANTE} caracteres`,
    });
    return;
  }
  if (Number.isNaN(Date.parse(valor))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "instante que o Date.parse nao reconhece",
    });
  }
});

const eventoId = z.string().regex(UUID, "evento_id fora do formato UUID");
const destino = z.string().regex(DESTINO, "destino fora do padrao do cadastro");

export const v1 = z.discriminatedUnion("acao", [
  // --- paineis (`decidirLeitura`) ---
  z.object({ acao: z.literal("fila") }).passthrough(),
  z
    .object({
      acao: z.literal("entregas"),
      status: statusDeEntrega,
      limite: limiteCoagido,
    })
    .passthrough(),
  z
    .object({ acao: z.literal("entradas"), limite: limiteCoagido })
    .passthrough(),
  z.object({ acao: z.literal("falhas"), limite: limiteCoagido }).passthrough(),
  z.object({ acao: z.literal("destinos") }).passthrough(),
  z.object({ acao: z.literal("rotas") }).passthrough(),

  // --- acoes (`decidirChamada`) ---
  z
    .object({
      acao: z.literal("reenfileirar"),
      evento_id: eventoId,
      destino,
    })
    .passthrough(),
  z
    .object({
      acao: z.literal("reenviar_janela"),
      destino,
      de: instante,
      ate: instante,
    })
    .passthrough(),
  z
    .object({ acao: z.literal("reprocessar_entrada"), evento_id: eventoId })
    .passthrough(),
  z
    .object({ acao: z.literal("reprocessar_inbox"), limite: limiteCoagido })
    .passthrough(),
  z.object({ acao: z.literal("testar_rota"), destino }).passthrough(),
]);

export type Input = z.infer<typeof v1>;
