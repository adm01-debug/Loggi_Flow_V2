// `frete-final-apurar` — a ponte entre o diálogo da expedição e a RPC
// `public.loggi_apurar_frete_final`.
//
// Por que existe: medido no snapshot do banco ao vivo em 2026-12-17, a RPC tem
// EXECUTE só para `service_role`. Do navegador, com o papel `authenticated`, ela
// devolve `permission denied`. Antes desta function a RPC não tinha chamador
// nenhum e `entregas.valor_frete` nunca era escrito pelo app — todo relatório de
// custo lia coluna vazia.
//
// Autenticação: `requireRole(req, ["admin"])`. Apurar frete final muda o custo
// gravado da entrega e publica `frete_final.apurado` para o Champions (pelo
// trigger `eventos_loggi_frete_final`), então não é ação de usuário comum.
//
// A recusa de corpo inválido está no schema Zod de `contract.ts`, ligado ao
// handler abaixo; `_shared/freteFinal.ts` segue montando os argumentos da RPC.
// Aqui fica só o runtime.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireRole } from "../_shared/auth.ts";
import { log } from "../_shared/logger.ts";
import { decidirApuracao } from "../_shared/freteFinal.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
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

  // Contrato de entrada v1: a recusa de corpo invalido sai no envelope unico
  // (422 `VALIDATION_FAILED` com `fields[].path`), e nao mais num 400 de texto
  // livre como `ENTREGA_ID_INVALIDO`. O schema de `contract.ts` congela o mesmo
  // conjunto que `decidirApuracao` ja recusava — muda a forma, nao o conjunto.
  //
  // Depois do `requireRole` acima e sobre o corpo CRU: quem nao prova papel de
  // admin recebe 401/403, nao um 422 que confirmaria o formato esperado.
  let erroDeContrato: Error | undefined;
  try {
    corpo = validarCom(contratoDeEntrada, corpo) as Record<string, unknown>;
  } catch (err) {
    erroDeContrato = err as Error;
  }
  if (erroDeContrato) {
    const falha =
      erroDeContrato instanceof ContractFailure
        ? erroDeContrato
        : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
    return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
  }

  // `decidirApuracao` continua: ela ainda arredonda os centavos e monta os
  // argumentos (`p_entrega_id`, `p_frete_real`, `p_frete_estimado`) da RPC.
  // O ramo `!decisao.ok` ficou INALCANCAVEL (o schema recusa antes exatamente o
  // mesmo conjunto), mas continua necessario: `DecisaoApuracao` e uma uniao e a
  // tipagem so libera `decisao.chamada` depois dessa guarda. O codigo de
  // validacao dela nao sai daqui porque vive em `_shared/freteFinal.ts`, fora
  // desta pasta, e tem teste proprio.
  const decisao = decidirApuracao(corpo);
  if (!decisao.ok) {
    return json({ success: false, error: decisao.erro }, 400, req);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data, error } = await supabase.rpc(
    decisao.chamada.rpc,
    decisao.chamada.args,
  );

  if (error) {
    log.error("[frete-final-apurar] RPC falhou", {
      entrega_id: decisao.chamada.args.p_entrega_id,
      erro: error.message,
    });
    return json({ success: false, error: "RPC_FALHOU" }, 500, req);
  }

  log.info("[frete-final-apurar] frete apurado", {
    entrega_id: decisao.chamada.args.p_entrega_id,
    resultado: data,
  });

  return json({ success: true, data: { resultado: data } }, 200, req);
};

if (import.meta.main) {
  Deno.serve(handler);
}
