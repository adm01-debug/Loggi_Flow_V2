import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";
import { registrarContratoLog } from "../_shared/registrarContratoLog.ts";
import {
  ValidationError,
  validationErrorResponse,
} from "../_shared/validate.ts";
import { parseReceiptRequest } from "./parse.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";

export const handler = async (req: Request): Promise<Response> => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  // Ficha 07-06: sem isto, a chave publica (anon) bastava para gastar OCR.
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const body = await req.json();

    // Contract Validation: quem recusa agora e o schema Zod de `contract.ts`,
    // rodando sobre o corpo CRU logo apos o parse do JSON e DEPOIS da auth
    // (ficha 07-06) — quem nao prova identidade continua recebendo 401, nao um
    // 422 que confirmaria o formato esperado. O conjunto recusado e o mesmo de
    // antes (o schema congela `requireString` campo a campo, `parse.ts`); muda
    // so o envelope: era 400 `{"error":"Invalid Contract","details":[...]}`,
    // com o motivo em texto livre e sem nome de campo, e passa a ser o unico de
    // `_shared/contracts` (422 `VALIDATION_FAILED` com `fields[].path`).
    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, body);
    } catch (err) {
      erroDeContrato = err as Error;
    }
    await registrarContratoLog(
      supabaseAdmin,
      "ocr-receipt-processor",
      body,
      erroDeContrato,
    );

    if (erroDeContrato) {
      const falha =
        erroDeContrato instanceof ContractFailure
          ? erroDeContrato
          : new ContractFailure("VALIDATION_FAILED", erroDeContrato.message);
      return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });
    }

    // Valores validados: o corpo bruto não é usado em `download` nem nos
    // filtros. `parse.ts` segue no caminho porque e ele quem entrega os valores
    // ja aparados, e manter o teto e os formatos num arquivo so impede que o
    // schema e o `requireString` divirjam.
    const { storagePath, deliveryId } = parseReceiptRequest(body);

    // Get file from storage
    const { error: downloadError } = await supabaseAdmin.storage
      .from("documents")
      .download(storagePath);

    if (downloadError) throw downloadError;

    // OCR real ainda não foi implementado nesta function. Antes, este bloco
    // fabricava um resultado (confidence/receiver_name fixos) e aplicava dois
    // efeitos reais a partir dele: marcava a entrega como 'entregue' e o
    // registro de auditoria como 'processed' — ambos falsos. Corrige a causa
    // raiz: não fabricar dado nem aplicar efeito colateral sem extração real.
    log.info(
      `OCR não implementado para entrega ${deliveryId}; upload fica para revisão manual.`,
    );

    const extractedData = {
      extraction_date: new Date().toISOString(),
      implemented: false,
      note: "OCR automático não implementado nesta function — revisão manual necessária.",
    };

    // Update audit record apenas — não altera o status da entrega a partir
    // de um resultado de OCR que não existe.
    await supabaseAdmin
      .from("delivery_receipt_audit")
      .update({
        ocr_status: "not_implemented",
        error_message: "OCR automático não implementado nesta function.",
      })
      .eq("delivery_id", deliveryId)
      .eq("storage_path", storagePath);

    return new Response(
      JSON.stringify({ success: true, data: extractedData }),
      {
        headers: { ...headers, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error: any) {
    // Rede de seguranca, nao caminho normal: com o schema ligado, todo corpo
    // que `parseReceiptRequest` recusaria ja saiu como 422 acima. Fica porque
    // uma divergencia futura entre `contract.ts` e `parse.ts` viraria 500 no
    // ramo de baixo em vez de 422 — e por ela o campo ainda sai nomeado.
    if (error instanceof ValidationError) {
      return validationErrorResponse(error, headers);
    }
    log.error("OCR processing failed:", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      headers: { ...headers, "Content-Type": "application/json" },
      status: 400,
    });
  }
};

if (import.meta.main) Deno.serve(handler);
