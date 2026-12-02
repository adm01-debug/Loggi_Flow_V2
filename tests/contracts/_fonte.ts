/**
 * Comparação de fonte que não depende de formatação.
 *
 * O `lint-staged` roda prettier em todo arquivo que entra num commit, e o
 * prettier troca aspas simples por duplas e reparte chamadas longas em várias
 * linhas. Contrato que compara a fonte caractere a caractere fica vermelho por
 * reformatação — sem nenhuma mudança de comportamento. Estes contratos são
 * sobre o que o código faz, não sobre como está formatado.
 */
export const normaliza = (texto: string): string =>
  texto.replace(/['"`]/g, '"').replace(/\s+/g, " ");

/** Como `normaliza`, mas sem espaço nenhum: para conferir a forma de uma
 * chamada que o prettier pode repartir em várias linhas. */
export const semEspaco = (texto: string): string =>
  texto.replace(/['"`]/g, '"').replace(/\s+/g, "");

/** Um literal delimitado por `aspa`, com escape `\x` reconhecido. */
const literal = (aspa: string) => `${aspa}(?:[^${aspa}\\\\]|\\\\.)*${aspa}`;

/** String, template e os dois tipos de comentario. O literal vem primeiro e e
 * capturado: `//` dentro de string e string, nao comentario. Regex literal NAO
 * e modelado — os dois consumidores de `blocoDe` (vite.config.ts e o types.ts
 * gerado pelo Supabase) nao tem nenhum. */
const LITERAIS = ['"', "'", "`"].map(literal).join("|");
const LITERAL_OU_COMENTARIO = new RegExp(
  `(${LITERAIS})|//[^\\n]*|/\\*[\\s\\S]*?\\*/`,
  "g",
);

/** So os literais, para mascarar o conteudo deles sem mudar o tamanho do texto. */
const SO_LITERAL = new RegExp(LITERAIS, "g");

/**
 * Remove comentario de linha (`//`) e de bloco de uma fonte TS/JS, preservando
 * o conteudo de string e de template.
 *
 * Contrato que casa texto na fonte precisa disto ANTES de qualquer asseracao:
 * linha comentada continua sendo texto. Medido em 2026-12-02, com `vite build`
 * de verdade nos dois arranjos: `dist/sw.js` sai com 1 ocorrencia de
 * `importScripts("/push-sw.js")` com a opcao DENTRO de `workbox` e com ZERO com
 * ela ao lado de `workbox`. Logo mover a opcao para fora e deixar a linha
 * antiga comentada dentro do bloco mata o push em producao — e, sem remover
 * comentario, o gate ficava verde nesse arranjo. Comentario tambem desequilibra
 * a contagem de chaves de `blocoDe`: bloco inteiro comentado linha a linha
 * mantinha `workbox: {` no texto e as chaves balanceadas.
 */
export const semComentarios = (texto: string): string =>
  // Espaco no lugar do comentario: `Enums: /* x */ {` nao pode virar `Enums:{`
  // colado nem perder o separador.
  texto.replace(LITERAL_OU_COMENTARIO, (_todo, literal) => literal ?? " ");

/**
 * Corpo do bloco `<chave>: { ... }` de uma fonte TS, casando as chaves.
 *
 * Serve para ancorar contrato no ANINHAMENTO, e nao so na presenca do texto:
 * `importScripts` dentro de `workbox` e `importScripts` ao lado de `workbox`
 * sao a mesma linha para um regex solto, e so a primeira faz efeito.
 *
 * Devolve "" — e o teste reprova com isso — quando a chave nao existe OU
 * quando aparece mais de uma vez. Ambiguidade tem de falhar alto: antes a
 * funcao pegava a PRIMEIRA ocorrencia literal e, se a ancora mudasse de forma,
 * caia em silencio na ocorrencia seguinte (medido: com o `Enums: {` da uniao de
 * tipos em outro formato, o gate passava a ler o `Enums: {` de dentro de
 * `Constants` e virava uma comparacao de `Constants` com ele mesmo, sempre
 * verde).
 *
 * Comentario sai antes de tudo e chave dentro de string literal nao conta:
 * nenhum dos dois e codigo.
 */
export const blocoDe = (texto: string, chave: string): string => {
  const limpo = semComentarios(texto);
  // `\s*` entre a chave e o `{`: indentacao, `chave:{` e o espaco que sobra de
  // um comentario removido casam igual. A ancora tem de ser unica.
  const achados = [
    ...limpo.matchAll(new RegExp(`(^|[^\\w$])${chave}\\s*:\\s*\\{`, "g")),
  ];
  if (achados.length !== 1) return "";
  // O ultimo caractere do casamento e o proprio `{` da chave.
  const abre = achados[0].index + achados[0][0].length - 1;
  const mapa = limpo.replace(SO_LITERAL, (lit) => " ".repeat(lit.length));
  let nivel = 0;
  for (let i = abre; i < mapa.length; i += 1) {
    if (mapa[i] === "{") nivel += 1;
    else if (mapa[i] === "}") {
      nivel -= 1;
      if (nivel === 0) return limpo.slice(abre + 1, i);
    }
  }
  return "";
};
