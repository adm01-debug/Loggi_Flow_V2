/**
 * Idempotencia com liberacao (etapa 028).
 *
 * `claimIdempotencyKey` (o helper antigo, em `idempotency.ts`) sobe a linha e
 * esquece dela: se o processamento falha depois, a chave fica gravada e a
 * retentativa do provedor e descartada como duplicata — o evento se perde em
 * silencio. Aqui a linha tem estado:
 *
 * | Momento    | `status`     | O que acontece na retentativa                  |
 * | ---------- | ------------ | ---------------------------------------------- |
 * | apos claim | `processing` | claim devolve `emAndamento`, o chamador responde 202 |
 * | sucesso    | `completed`  | duplicata: 200 com `duplicate: true`           |
 * | falha      | *liberada*   | o chamador chama `release` e a retentativa processa |
 *
 * `processing` velho (padrao 15 min) e tratado como liberado: um isolate que
 * morreu no meio nao pode trancar o evento para sempre.
 *
 * `failOpen` e opcao explicita e **padrao fechado**: sem ela, indisponibilidade
 * do banco recusa o evento (o provedor retenta) em vez de arriscar processar
 * duas vezes um pagamento.
 */
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "./logger.ts";

const TABELA = "idempotency_keys";
export const PROCESSANDO_VELHO_MS = 15 * 60 * 1000;

export type EstadoDaChave = "nova" | "concluida" | "emAndamento";

export interface ResultadoDoClaim {
  estado: EstadoDaChave;
  key: string;
  /** `true` quando o banco nao respondeu e `failOpen` liberou o processamento. */
  failOpenAplicado: boolean;
}

export interface OpcoesDeIdempotencia {
  /** Sem cliente proprio, usa o de `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`. */
  supabase?: SupabaseClient;
  /** Instante de referencia do "processing velho". Injetavel para teste. */
  agoraMs?: number;
  /** Padrao `false`: banco fora = evento recusado, o provedor retenta. */
  failOpen?: boolean;
}

let cached: SupabaseClient | null = null;
function clientePadrao(): SupabaseClient {
  if (cached) return cached;
  cached = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  return cached;
}

function cliente(opcoes: OpcoesDeIdempotencia): SupabaseClient {
  return opcoes.supabase ?? clientePadrao();
}

function chaveDe(provider: string, eventId: string): string {
  return `${provider}:${eventId}`;
}

/**
 * Sobe a chave como `processing`. Se ja existe e esta concluida, devolve
 * `concluida`; se existe e esta processando ha menos de 15 min, `emAndamento`
 * (retentativa concorrente); se esta processando ha mais, assume que morreu e
 * retoma.
 */
export async function claimChave(
  provider: string,
  eventId: string,
  opcoes: OpcoesDeIdempotencia = {},
): Promise<ResultadoDoClaim> {
  const key = chaveDe(provider, eventId);
  const supabase = cliente(opcoes);
  const agora = opcoes.agoraMs ?? Date.now();

  try {
    const { error } = await supabase.from(TABELA).insert({
      provider,
      idempotency_key: key,
      status: "processing",
    });

    if (!error) return { estado: "nova", key, failOpenAplicado: false };

    const codigo = (error as { code?: string }).code;
    if (codigo !== "23505") {
      log.warn("idempotencia: insert falhou", {
        provider,
        eventId,
        error: error.message,
      });
      if (!opcoes.failOpen) throw new Error("idempotencia_indisponivel");
      return { estado: "nova", key, failOpenAplicado: true };
    }

    const { data: existente } = await supabase
      .from(TABELA)
      .select("status, processed_at")
      .eq("idempotency_key", key)
      .limit(1)
      .maybeSingle();

    if (existente?.status === "completed") {
      log.info("idempotencia: evento ja processado", { provider, eventId });
      return { estado: "concluida", key, failOpenAplicado: false };
    }

    const desde = existente?.processed_at
      ? Date.parse(existente.processed_at)
      : 0;
    if (Number.isFinite(desde) && agora - desde < PROCESSANDO_VELHO_MS) {
      log.warn("idempotencia: processamento em andamento", {
        provider,
        eventId,
      });
      return { estado: "emAndamento", key, failOpenAplicado: false };
    }

    // Registro velho (isolate morto): retoma a chave.
    const { error: erroRetomada } = await supabase
      .from(TABELA)
      .update({
        status: "processing",
        processed_at: new Date(agora).toISOString(),
      })
      .eq("idempotency_key", key);
    if (erroRetomada) {
      log.warn("idempotencia: retomada falhou", {
        provider,
        eventId,
        error: erroRetomada.message,
      });
      if (!opcoes.failOpen) throw new Error("idempotencia_indisponivel");
      return { estado: "nova", key, failOpenAplicado: true };
    }
    return { estado: "nova", key, failOpenAplicado: false };
  } catch (e) {
    if ((e as Error).message === "idempotencia_indisponivel") throw e;
    log.warn("idempotencia: excecao", {
      provider,
      eventId,
      error: (e as Error).message,
    });
    if (!opcoes.failOpen) throw new Error("idempotencia_indisponivel");
    return { estado: "nova", key, failOpenAplicado: true };
  }
}

/** Marca a chave como concluida. Falha aqui e logada, nao derruba a resposta. */
export async function concluirChave(
  key: string,
  opcoes: OpcoesDeIdempotencia = {},
): Promise<void> {
  try {
    const { error } = await cliente(opcoes)
      .from(TABELA)
      .update({ status: "completed", processed_at: new Date().toISOString() })
      .eq("idempotency_key", key);
    if (error)
      log.warn("idempotencia: concluir falhou", { key, error: error.message });
  } catch (e) {
    log.warn("idempotencia: concluir excecao", {
      key,
      error: (e as Error).message,
    });
  }
}

/** Apaga a chave para a retentativa do provedor processar de novo. */
export async function liberarChave(
  key: string,
  opcoes: OpcoesDeIdempotencia = {},
): Promise<void> {
  try {
    const { error } = await cliente(opcoes)
      .from(TABELA)
      .delete()
      .eq("idempotency_key", key);
    if (error)
      log.warn("idempotencia: liberar falhou", { key, error: error.message });
  } catch (e) {
    log.warn("idempotencia: liberar excecao", {
      key,
      error: (e as Error).message,
    });
  }
}
