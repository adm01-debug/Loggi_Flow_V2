/**
 * Contrato v1 do `melhor-envio-api`.
 *
 * Congela o que o handler JA aceita hoje, medido lendo `index.ts` inteiro em
 * 2026-12-27. A funcao e um proxy com um `switch (action)`: o que ela le do
 * corpo e `action`, `params` e `useSandbox` — nada mais.
 *
 * O que o schema recusa, e por que cada recusa ja existia:
 *   - `action` fora da lista: o `switch` caia no `default:` e respondia 400
 *     "Unknown action" (`index.ts`). Agora sai 422 no envelope unico — muda o
 *     formato da recusa, nao o conjunto do que e recusado.
 *   - corpo que nao e objeto (`"texto"`, `42`, `[]`, `null`): o destructuring
 *     `const { action } = body ?? {}` deixava `action` indefinido e caia no
 *     mesmo 400.
 *   - `params` nulo/ausente nas acoes que o DESREFERENCIAM (`params.id`,
 *     `params.orders`, `params.company_id`, ...): isso lancava TypeError e
 *     vazava como 500 pelo `catch` do fim do arquivo. Vira 422 em `params`.
 *
 * O que o schema NAO aperta, de proposito:
 *   - `action` NAO leva `.trim()`. Ao contrario dos contratos que vieram de
 *     `requireEnum`, aqui ninguem aparava: o `switch` compara o valor cru, e
 *     `" ambiente"` nunca casou com nenhum `case` (ia para o 400). Aparar
 *     ACEITARIA um corpo hoje recusado, que e o inverso do pedido.
 *   - `params` nao tem forma nem teto. Para as acoes que so repassam
 *     (`JSON.stringify(params)`, `{ ...params, reverse: true }`) qualquer valor
 *     passa hoje, ausente inclusive. Para as que desreferenciam, um `params`
 *     texto ou numero tambem passa hoje: `("abc").id` e `undefined` e a URL sai
 *     com "undefined", ou seja a requisicao e ENCAMINHADA ao parceiro — exigir
 *     objeto recusaria o que hoje e aceito.
 *   - `calcularFrete` continua validado por `parse.ts`
 *     (`parseMelhorEnvioQuote`): CEP, dimensoes, peso, valor declarado e
 *     quantidade. Repetir esses limites aqui criaria duas verdades sobre o
 *     mesmo campo; o schema so garante que `params` chegou.
 *   - `useSandbox` fica sem tipo: o handler so o le em
 *     `typeof useSandbox === "boolean"` para registrar quem ainda o manda, e
 *     ignora qualquer outro valor sem recusar.
 *   - `.passthrough()`: chave extra nao derruba a requisicao, porque o handler
 *     nao le nenhuma outra.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/**
 * Toda acao que o handler reconhece: os 34 `case` do `switch` de `index.ts`
 * mais `ambiente`, que e atendida antes dele. Fonte unica — `index.ts` nao
 * repete esta lista.
 */
export const ACOES = [
  "ambiente",
  "calcularFrete",
  "inserirCarrinho",
  "inserirLogisticaReversa",
  "listarCarrinho",
  "exibirItemCarrinho",
  "removerItemCarrinho",
  "comprarFretes",
  "gerarEtiquetas",
  "imprimirEtiquetas",
  "imprimirEtiquetasArquivo",
  "preVisualizarEtiquetas",
  "pesquisarEtiqueta",
  "listarEtiquetas",
  "infoEtiqueta",
  "verificarCancelamento",
  "cancelarEtiquetas",
  "rastrearEnvios",
  "listarTransportadoras",
  "infoTransportadora",
  "listarServicos",
  "infoServico",
  "listarAgencias",
  "infoAgencia",
  "infoUsuario",
  "enderecosUsuario",
  "saldoUsuario",
  "inserirSaldo",
  "listarLojas",
  "cadastrarLoja",
  "visualizarLoja",
  "cadastrarEnderecoLoja",
  "listarEnderecosLoja",
  "cadastrarTelefonesLoja",
  "listarTelefonesLoja",
] as const;

/**
 * Acoes que leem uma propriedade de `params` (`params.id`, `params.orders`,
 * `params.company_id`, `params.status`, `params.company`, `params.address`,
 * `params.phones`) ou o passam a `parseMelhorEnvioQuote`. Com `params` nulo ou
 * ausente, as 22 que desreferenciam lancam TypeError e a funcao responde 500 —
 * medido em `index.ts` (`params.id`, `params.orders`, `params.company_id`).
 * `calcularFrete` e a excecao: `parseMelhorEnvioQuote(undefined)` ja lancava
 * `ValidationError` em `asRecord` (`parse.ts:20-24,103`) e o `catch` do fim do
 * `index.ts` ja respondia 422 — medido: `{"action":"calcularFrete"}` era 422 e
 * segue 422; para ela muda so o formato da recusa.
 *
 * As de fora desta lista ou nao tocam em `params` (`listarCarrinho`,
 * `infoUsuario`, `ambiente`, ...) ou so o repassam com spread/`JSON.stringify`,
 * que aceitam `undefined` e `null` sem lancar (`inserirCarrinho`,
 * `inserirLogisticaReversa`, `inserirSaldo`, `cadastrarLoja`).
 */
export const ACOES_QUE_LEEM_PARAMS: ReadonlySet<string> = new Set([
  "calcularFrete",
  "exibirItemCarrinho",
  "removerItemCarrinho",
  "comprarFretes",
  "gerarEtiquetas",
  "imprimirEtiquetas",
  "imprimirEtiquetasArquivo",
  "preVisualizarEtiquetas",
  "pesquisarEtiqueta",
  "listarEtiquetas",
  "infoEtiqueta",
  "verificarCancelamento",
  "cancelarEtiquetas",
  "rastrearEnvios",
  "infoTransportadora",
  "infoServico",
  "listarAgencias",
  "infoAgencia",
  "visualizarLoja",
  "cadastrarEnderecoLoja",
  "listarEnderecosLoja",
  "cadastrarTelefonesLoja",
  "listarTelefonesLoja",
]);

export const v1 = z
  .object({
    action: z.enum(ACOES),
    /** Sem forma: ver o cabecalho. O conteudo e validado por acao no handler. */
    params: z.unknown(),
    /** Aceito por compatibilidade e ignorado pelo handler, de qualquer tipo. */
    useSandbox: z.unknown(),
  })
  .passthrough()
  // `superRefine` com `return`, e nao `.refine` encadeado: o Zod roda todo
  // refinement mesmo com o corpo ja recusado, e dois objetos com o mesmo
  // `path` em `fields[]` fazem o formulario pedir duas correcoes do mesmo
  // campo.
  .superRefine((corpo, ctx) => {
    if (!ACOES_QUE_LEEM_PARAMS.has(corpo.action)) return;
    if (corpo.params === undefined || corpo.params === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["params"],
        message: `params e obrigatorio na acao ${corpo.action}`,
      });
    }
  });

export type Input = z.infer<typeof v1>;
