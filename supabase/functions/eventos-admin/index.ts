// `eventos-admin` — a ponte entre a tela `/admin/barramento-eventos` e as RPCs de
// operação do barramento de eventos.
//
// Por que existe: `eventos_reenfileirar`, `eventos_reenviar_janela` e
// `eventos_reprocessar_entrada` só têm EXECUTE para `service_role`
// (docs/contexto/supabase/functions.md). Do navegador, com o papel
// `authenticated`, qualquer uma delas devolve `permission denied`. Sem esta
// function a fila da outbox só era destravada por SQL manual — nenhuma tela do
// produto tocava no barramento.
//
// Autenticação: `requireRole(req, ["admin"])` — reenviar evento para um destino
// externo é ação de operação, não de usuário comum.
//
// A decisão de qual RPC chamar está em `_shared/eventosAdmin.ts`, com teste
// próprio. Aqui fica só o runtime.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import {
  decidirChamada,
  decidirLeitura,
  leituraAceita,
} from "../_shared/eventosAdmin.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";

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

export const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json({ success: false, error: "METHOD_NOT_ALLOWED" }, 405, req);
  }

  const auth = await requireRole(req, ["admin"]);
  if (!auth.ok) {
    return json(
      {
        success: false,
        error: auth.status === 403 ? "FORBIDDEN" : "UNAUTHORIZED",
      },
      auth.status,
      req,
    );
  }

  let corpo: Record<string, unknown>;
  try {
    corpo = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ success: false, error: "JSON_INVALIDO" }, 400, req);
  }

  // O schema de `contract.ts` e quem recusa agora, sobre o corpo cru e DEPOIS
  // do `requireRole` acima: quem nao prova papel admin recebe 401/403, nao um
  // 422 que confirmaria o formato esperado. Ate aqui a recusa saia so de
  // `decidirLeitura`/`decidirChamada`, em 400 com envelope proprio
  // (`{ success: false, error: "DESTINO_INVALIDO" }`); agora sai no envelope
  // unico de `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
  // As duas funcoes de decisao seguem no caminho porque sao elas que montam a
  // consulta e a chamada de RPC — o schema nao aperta nem afrouxa o conjunto que
  // elas aceitam.
  try {
    validarCom<unknown>(contratoDeEntrada, corpo);
  } catch (err) {
    const falha =
      err instanceof ContractFailure
        ? err
        : new ContractFailure("VALIDATION_FAILED", (err as Error).message);
    return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  // Leitura dos painéis: as cinco tabelas e a view do barramento só têm grant
  // para `service_role`, então nem a consulta mais simples passa pelo navegador.
  const painel = leituraAceita(corpo.acao);
  if (painel) {
    const decisaoLeitura = decidirLeitura(corpo);
    if (!decisaoLeitura.ok) {
      return json({ success: false, error: decisaoLeitura.erro }, 400, req);
    }
    const c = decisaoLeitura.consulta;
    let consulta = supabase.from(c.de).select(c.colunas);
    if (c.statusEm) consulta = consulta.in("status", c.statusEm);
    if (c.somenteNaoProcessado) {
      consulta = consulta.is("processado_em", null);
    }
    if (c.ordem) {
      consulta = consulta.order(c.ordem.coluna, {
        ascending: c.ordem.ascendente,
      });
    }
    const { data: linhas, error: erroLeitura } = await consulta.limit(c.limite);
    if (erroLeitura) {
      log.error("[eventos-admin] leitura falhou", {
        painel,
        erro: erroLeitura.message,
      });
      return json({ success: false, error: "LEITURA_FALHOU" }, 500, req);
    }
    return json(
      { success: true, data: { painel, linhas: linhas ?? [] } },
      200,
      req,
    );
  }

  const decisao = decidirChamada(corpo);
  if (!decisao.ok) {
    return json({ success: false, error: decisao.erro }, 400, req);
  }

  const { data, error } = await supabase.rpc(
    decisao.chamada.rpc,
    decisao.chamada.args,
  );

  if (error) {
    log.error("[eventos-admin] RPC falhou", {
      rpc: decisao.chamada.rpc,
      erro: error.message,
    });
    return json({ success: false, error: "RPC_FALHOU" }, 500, req);
  }

  log.info("[eventos-admin] RPC executada", {
    rpc: decisao.chamada.rpc,
    resultado: data,
  });

  return json(
    { success: true, data: { rpc: decisao.chamada.rpc, resultado: data } },
    200,
    req,
  );
};

if (import.meta.main) {
  Deno.serve(handler);
}
