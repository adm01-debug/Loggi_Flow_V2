/**
 * Chamada de webhook com assinatura valida para ESTE corpo.
 *
 * Fica fora do arquivo de teste porque dois testes precisam dela
 * (`contratoDeEntrada.test.ts` e `versaoNoHandler.test.ts`) e a assinatura HMAC
 * muda a cada corpo: reaproveitar uma assinatura fixa faria todo caso parar em
 * 401, sem tocar no schema.
 */
import "./envDeTeste.ts";
import { assinarCorpo } from "./assinatura.ts";
import type { ContratoDeEntrada } from "./contratoDeEntrada.ts";
import { invoke, type Resposta } from "./invoke.ts";

export interface ExtrasDaChamada {
  /** Cabecalhos extras (negociacao de versao, por exemplo). */
  headers?: Record<string, string>;
  /** Query string extra (`?v=2`). */
  query?: Record<string, string>;
}

export async function chamarWebhook(
  contrato: ContratoDeEntrada,
  corpo: Record<string, unknown>,
  extras: ExtrasDaChamada = {},
): Promise<Resposta> {
  for (const [nome, valor] of Object.entries(contrato.env ?? {})) {
    Deno.env.set(nome, valor);
  }
  const texto = JSON.stringify(corpo);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(contrato.cabecalhos ?? {}),
    ...(extras.headers ?? {}),
  };
  if (contrato.cabecalhoAssinatura && contrato.segredoEnvVar) {
    const segredo = Deno.env.get(contrato.segredoEnvVar) ?? "";
    headers[contrato.cabecalhoAssinatura] = await assinarCorpo(texto, segredo);
  }

  const fetchOriginal = globalThis.fetch;
  // Resposta 400 pronta, nao `Promise.reject`: o postgrest-js do supabase-js
  // retenta erro de transporte 8 vezes com backoff (1s, 2s, 4s...), e cada caso
  // levava 14s so esperando o retry do log de contrato — medido com `fetch`
  // instrumentado. Um 4xx ele nao retenta, entao a chamada volta na hora e o
  // teste mede o contrato, nao a rede.
  globalThis.fetch = () =>
    Promise.resolve(
      new Response('{"message":"rede desligada no teste de contrato"}', {
        status: 400,
        headers: { "content-type": "application/json" },
      }),
    );
  try {
    return await invoke(contrato.handler, {
      body: texto,
      headers,
      query: extras.query,
    });
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}
