// Etapa 032 do PLANO_TRANSPORTADORAS_200_ETAPAS: registra a chamada do gateway
// em `public.carrier_api_calls`, que e o que permite responder "por que essa
// cotacao falhou ontem" sem depender do log da edge.
//
// Best-effort de proposito: o registro nunca derruba nem atrasa a resposta da
// transportadora. Sem `SUPABASE_URL`/service_role (teste, runtime sem env) a
// funcao devolve `false` e a chamada segue normalmente.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "./logger.ts";

const TABELA = "carrier_api_calls";

/** Campo de texto livre do Postgres nao tem tamanho: trunca o que vem da API. */
const LIMITE_ERRO = 500;

export interface RegistroChamada {
  carrier: string;
  operation: string;
  statusCode: number;
  ok: boolean;
  latencyMs: number;
  errorCode?: string | undefined;
  errorMessage?: string | undefined;
  userId?: string | undefined;
  requestId?: string | undefined;
}

type Cliente = {
  from: (tabela: string) => {
    insert: (linha: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }>;
  };
};

let cliente: Cliente | null | undefined;

function obterCliente(): Cliente | null {
  if (cliente !== undefined) return cliente;
  const url = Deno.env.get("SUPABASE_URL");
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  cliente = url && chave ? (createClient(url, chave, { auth: { autoRefreshToken: false, persistSession: false } }) as unknown as Cliente) : null;
  return cliente;
}

function recorte(valor: string | undefined): string | null {
  if (typeof valor !== "string") return null;
  const limpo = valor.trim();
  if (!limpo) return null;
  return limpo.length > LIMITE_ERRO ? `${limpo.slice(0, LIMITE_ERRO)}...` : limpo;
}

/** Grava o registro. `false` = nada foi escrito (sem env ou falha do banco). */
export async function registrarChamadaDeTransportadora(
  registro: RegistroChamada,
): Promise<boolean> {
  const supabase = obterCliente();
  if (!supabase) return false;
  try {
    const { error } = await supabase.from(TABELA).insert({
      carrier: registro.carrier,
      operation: registro.operation,
      status_code: registro.statusCode,
      ok: registro.ok,
      latency_ms: Math.max(0, Math.round(registro.latencyMs)),
      error_code: registro.errorCode ?? null,
      error_message: recorte(registro.errorMessage),
      user_id: registro.userId ?? null,
      request_id: registro.requestId ?? null,
    });
    if (error) {
      log.warn("[carrier-api-calls] Falha ao gravar a chamada", {
        carrier: registro.carrier,
        operation: registro.operation,
        erro: error.message,
      });
      return false;
    }
    return true;
  } catch (erro) {
    log.warn("[carrier-api-calls] Registro indisponivel", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return false;
  }
}