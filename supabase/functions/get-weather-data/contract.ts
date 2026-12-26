/**
 * Contrato v1 do `get-weather-data`.
 *
 * Congela o que o handler JA consome hoje: so `lat` e `lon`, e os dois
 * continuam opcionais porque `lerCoordenadas` cai no padrao de Sao Paulo
 * quando nenhum dos dois vem (`index.ts`, constante `PADRAO`). Por isso o
 * menor corpo aceito e `{}`.
 *
 * A faixa (|lat| <= 90, |lon| <= 180) fica AQUI, e os limites sao exportados
 * para `lerCoordenadas` aplicar a mesma regra em `?lat=&lon=`, que nunca passa
 * por este schema: uma definicao so, dois pontos de uso. Antes a faixa existia
 * apenas no handler e respondia fora do envelope unico — medido: `{"lat":95,
 * "lon":0}` voltava 422 `{"error":"VALIDATION_FAILED"}`, sem `code` nem
 * `fields[].path`, enquanto `{"lat":"abc","lon":0}` voltava o envelope
 * completo. Duas recusas da mesma coordenada, dois formatos.
 */
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

/** Limites que `lerCoordenadas` ja aplicava antes do schema (index.ts). */
export const LIMITE_LAT = 90;
export const LIMITE_LON = 180;

/**
 * Paridade com `lerCoordenadas`, que converte com `Number(valor)` e so recusa
 * o que nao e finito ou sai da faixa. Seguem aceitos numero, texto numerico
 * ("-23.55", como a query manda), booleano (`Number(true)` e 1) e array:
 * medido chamando o handler antes do schema, `{"lat":[12],"lon":[34]}`
 * respondia 200 com lat 12/lon 34, `{"lat":["12"],"lon":["34"]}` idem e
 * `{"lat":[],"lon":[]}` respondia 200 em 0,0 (`Number([])` e 0). Recusar
 * qualquer um deles trocaria um 200 por um 422.
 */
export function dentroDaFaixa(valor: unknown, limite: number): boolean {
  const numero = Number(valor);
  return Number.isFinite(numero) && Math.abs(numero) <= limite;
}

/** Uma regra so por campo: nao numerico e fora de faixa dao o mesmo erro. */
const coordenada = (limite: number) =>
  z
    .union([z.number(), z.string(), z.boolean(), z.array(z.unknown())])
    .refine((valor) => dentroDaFaixa(valor, limite), {
      message: `coordenada nao e numerica ou passa de ${limite}`,
    });

/**
 * `.nullish()`, nao `.optional()`: cliente que serializa ausencia como `null`
 * tinha a requisicao aceita (o handler testa `== null` e cai no padrao) e nao
 * pode passar a ser recusado.
 *
 * `.passthrough()` porque chave extra era ignorada: o handler le apenas `lat`
 * e `lon` do corpo, e o smoke test (`index_test.ts`) manda `{ __fuzz__: true }`
 * esperando que a requisicao siga.
 *
 * `.nullable()` na raiz porque corpo JSON `null` (cliente que faz
 * `JSON.stringify(coords)` com `coords` nulo) tambem era aceito: `corpo` vinha
 * falsy, `lerCoordenadas` caia no padrao e respondia 200 — medido antes de
 * ligar o schema.
 */
export const v1 = z
  .object({
    lat: coordenada(LIMITE_LAT).nullish(),
    lon: coordenada(LIMITE_LON).nullish(),
  })
  .passthrough()
  .nullable();

export type Input = z.infer<typeof v1>;
