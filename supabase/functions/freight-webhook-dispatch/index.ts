// `freight-webhook-dispatch` — entrega os eventos de frete aos endpoints que o
// operador cadastrou na aba "Webhooks" do formulário de transportadora.
//
// Medido antes desta function: `freight_webhooks` só tinha escrita. A tabela
// guardava `endpoint_url`, `event_type`, `secret_key` e `last_called_at`, e
// nenhuma function lia nada disso — o cadastro não tinha efeito nenhum.
//
// A decisão (URL segura, assinatura, resultado por endpoint) está em
// `_shared/freightWebhookDispatch.ts`, com teste próprio. Aqui fica só o
// runtime: autenticação, banco, CORS e gravação de `last_called_at`.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireUser } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import {
  despacharEvento,
  destinosElegiveis,
  eventoAceito,
  type WebhookDestino,
} from "../_shared/freightWebhookDispatch.ts";

const json = (corpo: unknown, status: number, req: Request) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
      // RFC 9110: 405 precisa dizer quais metodos existem, senao o cliente
      // (e o preflight do navegador) nao sabe o que tentar.
      ...(status === 405 ? { Allow: "POST, OPTIONS" } : {}),
    },
  });

interface CorpoPedido {
  event_type?: unknown;
  transportadora_id?: unknown;
  payload?: unknown;
}

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json({ success: false, error: "METHOD_NOT_ALLOWED" }, 405, req);
  }

  const auth = await requireUser(req);
  if (!auth.ok) {
    return json({ success: false, error: "UNAUTHORIZED" }, 401, req);
  }

  // E106: disparar webhook manda dado de cliente e evento de frete para fora.
  // Qualquer conta logada podia fazer isso; agora exige alcada financeira —
  // mesma regra da policy de escrita de `freight_webhooks`.
  if (auth.claims.role !== "service_role") {
    const userId = auth.claims.sub;
    if (!userId) {
      return json({ success: false, error: "UNAUTHORIZED" }, 401, req);
    }
    const { data: temAlcada, error: erroAlcada } = await createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    ).rpc("tem_alcada_financeira", { _user_id: userId });

    // Fail-closed: se nao deu para conferir, nao dispara.
    if (erroAlcada || temAlcada !== true) {
      return json({ success: false, error: "SEM_ALCADA" }, 403, req);
    }
  }

  let corpo: CorpoPedido;
  try {
    corpo = (await req.json()) as CorpoPedido;
  } catch {
    return json({ success: false, error: "JSON_INVALIDO" }, 400, req);
  }

  // O schema Zod de `contract.ts` e quem recusa o corpo malformado, sobre o
  // corpo CRU e DEPOIS da guarda de autenticacao: quem nao prova identidade
  // continua recebendo 401, nao um 422 que confirmaria o formato esperado.
  // Ate aqui o arquivo validava com tres `if` soltos que respondiam 400 em
  // envelope proprio (`EVENTO_DESCONHECIDO`, `PAYLOAD_INVALIDO`); a recusa de
  // formato agora sai no envelope unico de `_shared/contracts` (422
  // `VALIDATION_FAILED` com `fields[].path`), o mesmo que o front le.
  // `version` fixo em "v1": esta funcao nao e webhook de parceiro e nao tem
  // entrada em `_shared/contracts/registry.ts`, entao nao ha versao a negociar.
  let erroDeContrato: Error | undefined;
  try {
    validarCom<unknown>(contratoDeEntrada, corpo);
  } catch (err) {
    erroDeContrato = err as Error;
  }
  if (erroDeContrato) {
    const falha =
      erroDeContrato instanceof ContractFailure
        ? erroDeContrato
        : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
    return fail(falha, req, {
      version: "v1",
      requestId: requestIdDe(req),
    });
  }

  const eventType = eventoAceito(corpo.event_type);
  if (!eventType) {
    return json({ success: false, error: "EVENTO_DESCONHECIDO" }, 400, req);
  }

  const transportadoraId =
    typeof corpo.transportadora_id === "string" && corpo.transportadora_id
      ? corpo.transportadora_id
      : null;

  if (
    !corpo.payload ||
    typeof corpo.payload !== "object" ||
    Array.isArray(corpo.payload)
  ) {
    return json({ success: false, error: "PAYLOAD_INVALIDO" }, 400, req);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data: cadastrados, error: erroConsulta } = await supabase
    .from("freight_webhooks")
    .select("id, endpoint_url, event_type, secret_key, transportadora_id")
    .eq("event_type", eventType)
    .eq("is_active", true)
    .limit(50);

  if (erroConsulta) {
    log.error("[freight-webhook-dispatch] Falha ao ler os webhooks", {
      erro: erroConsulta.message,
    });
    return json({ success: false, error: "FALHA_CONSULTA" }, 500, req);
  }

  const destinos = destinosElegiveis((cadastrados ?? []) as WebhookDestino[], {
    event_type: eventType,
    transportadora_id: transportadoraId,
    payload: corpo.payload as Record<string, unknown>,
  });

  if (destinos.length === 0) {
    return json(
      { success: true, data: { enviados: 0, falhas: 0, detalhes: [] } },
      200,
      req,
    );
  }

  const resumo = await despacharEvento(destinos, {
    event_type: eventType,
    transportadora_id: transportadoraId,
    payload: corpo.payload as Record<string, unknown>,
  });

  const entregues = resumo.detalhes
    .filter((detalhe) => detalhe.ok)
    .map((detalhe) => detalhe.id);
  if (entregues.length > 0) {
    const { error: erroPatch } = await supabase
      .from("freight_webhooks")
      .update({ last_called_at: new Date().toISOString() })
      .in("id", entregues);
    if (erroPatch) {
      log.warn("[freight-webhook-dispatch] Falha ao gravar last_called_at", {
        erro: erroPatch.message,
      });
    }
  }

  if (resumo.falhas > 0) {
    log.warn("[freight-webhook-dispatch] Endpoints com falha", {
      eventType,
      detalhes: resumo.detalhes.filter((detalhe) => !detalhe.ok),
    });
  }

  return json({ success: true, data: resumo }, 200, req);
};

if (import.meta.main) {
  Deno.serve(handler);
}
