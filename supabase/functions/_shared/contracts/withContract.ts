/**
 * Wrapper de handler (etapa 032).
 *
 * Uma edge function escrita com `withContract` nao tem como esquecer um dos
 * casos: `OPTIONS` devolve o preflight do CORS unico, metodo fora da lista vira
 * `405`, versao desconhecida vira `400`, e excecao inesperada vira
 * `INTERNAL_ERROR` **sem** vazar stack para o cliente (a mensagem e logada com
 * o `requestId`).
 *
 * ```ts
 * export const handler = withContract(
 *   { name: "carrier-webhook-receiver", methods: ["POST"] },
 *   async ({ req, version, requestId }) => ok({ recebido: true }, req, { version, requestId }),
 * );
 * if (import.meta.main) Deno.serve(handler);
 * ```
 */
import { corsResponse } from "../cors.ts";
import { log } from "../logger.ts";
import { registrarRequestId } from "../requestId.ts";
import { ContractFailure } from "./errors.ts";
import { fail } from "./respond.ts";
import { negociarVersao, VERSAO_PADRAO } from "./version.ts";

export interface Contrato {
  name: string;
  versions?: readonly string[];
  methods?: readonly string[];
  depreciadas?: Parameters<typeof negociarVersao>[2];
}

export interface ContextoDoHandler {
  req: Request;
  version: string;
  requestId: string | null;
  /** Cabecalhos de versao (Deprecation/Sunset) a repetir na resposta. */
  versionHeaders: Record<string, string>;
}

export type HandlerDeContrato = (ctx: ContextoDoHandler) => Promise<Response>;

export function withContract(
  contrato: Contrato,
  handler: HandlerDeContrato,
): (req: Request) => Promise<Response> {
  const versoes = contrato.versions ?? [VERSAO_PADRAO];
  const metodos = (contrato.methods ?? ["POST"]).map((m) => m.toUpperCase());

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return corsResponse(req);

    const requestId = registrarRequestId(req);
    const negociacao = negociarVersao(req, versoes, contrato.depreciadas);
    const ctx = { version: negociacao.version, requestId };

    if (!negociacao.aceita) {
      return fail(
        new ContractFailure(
          "UNSUPPORTED_VERSION",
          `Versao ${negociacao.version} nao existe. Aceitas: ${versoes.join(", ")}.`,
        ),
        req,
        ctx,
      );
    }

    if (!metodos.includes(req.method.toUpperCase())) {
      const resposta = fail(
        new ContractFailure(
          "METHOD_NOT_ALLOWED",
          `Metodo ${req.method} nao permitido. Aceitos: ${metodos.join(", ")}.`,
        ),
        req,
        ctx,
      );
      resposta.headers.set("Allow", metodos.join(", "));
      return resposta;
    }

    try {
      const resposta = await handler({
        req,
        version: negociacao.version,
        requestId,
        versionHeaders: negociacao.headers,
      });
      for (const [nome, valor] of Object.entries(negociacao.headers)) {
        resposta.headers.set(nome, valor);
      }
      return resposta;
    } catch (e) {
      if (e instanceof ContractFailure) {
        return fail(e, req, ctx);
      }
      log.error(`[${contrato.name}] erro inesperado`, {
        requestId,
        error: (e as Error).message,
        stack: (e as Error).stack,
      });
      return fail(
        new ContractFailure(
          "INTERNAL_ERROR",
          "Erro interno. Tente de novo em instantes.",
        ),
        req,
        ctx,
      );
    }
  };
}
