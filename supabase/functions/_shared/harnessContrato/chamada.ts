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
import { restaurarFetch, stubarFetch } from "./stubFetch.ts";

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

  // Sem o stub, cada caso levava ~14s: o postgrest-js retenta erro de
  // transporte 8 vezes com backoff enquanto o log de contrato tenta alcancar o
  // host falso de `envDeTeste.ts` — medido com `fetch` instrumentado.
  stubarFetch();
  if (contrato.respostasDeRede?.length) {
    const padrao = globalThis.fetch;
    globalThis.fetch = ((entrada: RequestInfo | URL, init?: RequestInit) => {
      const url =
        typeof entrada === "string"
          ? entrada
          : entrada instanceof URL
            ? entrada.href
            : entrada.url;
      const casada = contrato.respostasDeRede?.find((r) =>
        url.includes(r.quando),
      );
      if (!casada) return padrao(entrada, init);
      return Promise.resolve(
        new Response(JSON.stringify(casada.corpo), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    }) as typeof fetch;
  }
  try {
    return await invoke(contrato.handler, {
      body: texto,
      headers,
      query: extras.query,
    });
  } finally {
    restaurarFetch();
  }
}
