import type { ZodType } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { checkRateLimit } from "../rateLimiter.ts";
import { verifyWebhookHmac } from "../webhookSignature.ts";
import {
  carimboDentroDaJanela,
  verifyWebhookHmacWithTimestamp,
  type OpcoesDeAssinatura,
} from "../webhookSignatureTimestamp.ts";
import {
  claimChave,
  concluirChave,
  liberarChave,
  type OpcoesDeIdempotencia,
} from "../idempotencyState.ts";
import { ContractFailure } from "./errors.ts";
import { comoJson, lerCorpoCru, validarCom } from "./parseBody.ts";

export interface ConfigDaGuarda<T> {
  /** Nome do endpoint para o rate limit (slug cru da function). */
  endpoint: string;
  /** Variavel de ambiente com o segredo da assinatura. */
  secretEnvVar: string;
  schema: ZodType<T>;
  /** Provedor da chave de idempotencia (`lalamove`, `rodonaves`, ...). */
  provider?: string;
  maxBytes?: number;
  /** `false` quando o provedor nao manda assinatura (rate limit + schema apenas). */
  exigirAssinatura?: boolean;
  /** Nome do cabecalho da assinatura; padrao `x-signature`. */
  cabecalhoAssinatura?: string;
  /** Nome do cabecalho do carimbo; ausente = sem conferir janela. */
  cabecalhoTimestamp?: string;
  limiteDeTaxa?: Parameters<typeof checkRateLimit>[2];
  assinatura?: OpcoesDeAssinatura;
}

export interface ContextoDaGuarda<T> {
  payload: T;
  raw: string;
  /** Chave de idempotencia em `processing`; `null` quando o provedor nao deu id. */
  chave: string | null;
  /** Marca a chave como concluida. Obrigatorio depois do processamento. */
  concluir: () => Promise<void>;
  /** Apaga a chave para a retentativa processar. Chamar no `catch`. */
  liberar: () => Promise<void>;
}

/** Lanca `ContractFailure` na primeira etapa que recusa. */
export async function guardarWebhook<T>(
  req: Request,
  config: ConfigDaGuarda<T>,
  opcoes: { idempotencia?: OpcoesDeIdempotencia } = {},
): Promise<ContextoDaGuarda<T>> {
  const raw = await lerCorpoCru(req, { maxBytes: config.maxBytes });

  if (config.exigirAssinatura !== false) {
    const assinatura =
      req.headers.get(config.cabecalhoAssinatura ?? "x-signature") ?? "";
    const carimbo = config.cabecalhoTimestamp
      ? req.headers.get(config.cabecalhoTimestamp)
      : null;
    const ok = config.cabecalhoTimestamp
      ? await verifyWebhookHmacWithTimestamp(
          raw,
          assinatura,
          carimbo,
          config.secretEnvVar,
          config.assinatura,
        )
      : await verifyWebhookHmac(raw, assinatura, config.secretEnvVar);
    if (!ok) {
      throw new ContractFailure(
        "INVALID_SIGNATURE",
        "Assinatura ausente, invalida ou fora da janela de tempo.",
      );
    }
  }

  const limite = await checkRateLimit(
    req,
    config.endpoint,
    config.limiteDeTaxa,
  );
  if (!limite.allowed) {
    throw new ContractFailure(
      "RATE_LIMITED",
      limite.message ?? "Muitas requisicoes. Tente em instantes.",
      [],
      limite.retryAfter,
    );
  }

  const payload = validarCom(config.schema, comoJson(raw));

  let chave: string | null = null;
  const idDoEvento = payload as { event_id?: unknown; eventId?: unknown };
  const eventId = idDoEvento.event_id ?? idDoEvento.eventId;
  if (config.provider && typeof eventId === "string" && eventId) {
    const claim = await claimChave(
      config.provider,
      eventId,
      opcoes.idempotencia,
    );
    if (claim.estado === "concluida") {
      throw new ContractFailure("DUPLICATE_EVENT", "Evento ja processado.");
    }
    if (claim.estado === "emAndamento") {
      throw new ContractFailure(
        "DUPLICATE_EVENT",
        "Evento em processamento. Aguarde antes de reenviar.",
      );
    }
    chave = claim.key;
  }

  return {
    payload,
    raw,
    chave,
    concluir: () =>
      chave ? concluirChave(chave, opcoes.idempotencia) : Promise.resolve(),
    liberar: () =>
      chave ? liberarChave(chave, opcoes.idempotencia) : Promise.resolve(),
  };
}

/** Carimbo aceito pela janela? Exportado para o teste de replay da etapa 027. */
export { carimboDentroDaJanela };
