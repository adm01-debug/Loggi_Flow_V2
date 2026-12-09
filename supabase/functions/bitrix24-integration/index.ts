import { safeFetch } from "../_shared/safeFetch.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { log } from "../_shared/logger.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import { isSecretConfigured } from "../_shared/secretConfig.ts";
import { requireUser } from "../_shared/auth.ts";
import {
  assinaturaBitrix,
  assinaturaConfere,
  lerConfigOperacional,
  parseFormUrlEncoded,
  type BitrixConfigOperacional,
} from "./webhookSeguranca.ts";

interface BitrixRequest {
  action:
    | "test-connection"
    | "sync_deals"
    | "update_deal"
    | "get_deals"
    | "create_deal"
    | "webhook"
    | "notify_alert"
    | "process_pending_alerts";
  /** Quantos alertas da fila `PENDING_ALERT` consumir (1..100, padrão 20). */
  limit?: number;
  deal_id?: string;
  deal_data?: Record<string, unknown>;
  spa_id?: number;
  filters?: Record<string, unknown>;
  webhook_data?: Record<string, unknown>;
  /** Corpo form-urlencoded do Bitrix (chega como texto em `payload`). */
  payload?: string;
  /** Cabeçalho x-bitrix-signature do Bitrix. */
  signature?: string;
}

/**
 * Ficha 05-01 itens 2 e 4. O Bitrix manda o webhook de entrada como
 * `application/x-www-form-urlencoded` (não JSON), assinado com HMAC-SHA256 sobre
 * o corpo cru usando o application_token. E os IDs de usuário do CRM (dono do
 * card, responsável pela atividade) são da conta do cliente, não podem ser 1.
 */
serve(async (req) => {
  const headers = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers });
  }

  // Autenticacao obrigatoria. Chamadores reais: o front (usuario autenticado) e
  // outras edge functions por invokeFunction, que manda Bearer do service_role —
  // requireUser aceita os dois e recusa a anon key, que e publica (esta funcao
  // nao esta em supabase/config.toml, logo o verify_jwt da plataforma aceitaria).
  const auth = await requireUser(req);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // ENV tem precedência; sem ela, usa o webhook_url salvo pela tela de
    // configuração em bitrix_sync_config.
    let bitrixWebhookUrl = Deno.env.get("BITRIX24_WEBHOOK_URL");
    // field_mapping guarda os dados que são da conta do cliente (ficha 05-01):
    // application_token do webhook de entrada e os IDs de usuário do CRM.
    let configOperacional: BitrixConfigOperacional = {};
    {
      const { data: cfg } = await supabase
        .from("bitrix_sync_config")
        .select("webhook_url, field_mapping")
        .eq("is_active", true)
        .maybeSingle();
      if (!isSecretConfigured(bitrixWebhookUrl) && cfg?.webhook_url) {
        bitrixWebhookUrl = cfg.webhook_url;
      }
      configOperacional = lerConfigOperacional(cfg?.field_mapping);
    }

    if (!isSecretConfigured(bitrixWebhookUrl)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "BITRIX24_WEBHOOK_URL not configured",
        }),
        {
          status: 500,
          headers: { ...headers, "Content-Type": "application/json" },
        },
      );
    }

    // IDs das SPAs vem da tela de regras do negocio (business_rules_config); o
    // literal e o ultimo recurso, para a integracao nao parar se a tabela falhar.
    const SPA_IDS_PADRAO = { coletas: 1186, entregas: 1234, ocorrencias: 1050 };
    const spaIds = { ...SPA_IDS_PADRAO };
    try {
      const { data: regras } = await supabase
        .from("business_rules_config")
        .select("key, value")
        .in("key", [
          "bitrix_spa_coletas_id",
          "bitrix_spa_entregas_id",
          "bitrix_spa_ocorrencias_id",
        ]);
      for (const r of regras ?? []) {
        const id = Number(r.value);
        if (!Number.isInteger(id) || id <= 0) continue;
        if (r.key === "bitrix_spa_coletas_id") spaIds.coletas = id;
        else if (r.key === "bitrix_spa_entregas_id") spaIds.entregas = id;
        else if (r.key === "bitrix_spa_ocorrencias_id") spaIds.ocorrencias = id;
      }
    } catch (e) {
      log.warn("bitrix24-integration: business_rules_config indisponivel", {
        error: String(e),
        padrao: SPA_IDS_PADRAO,
      });
    }

    const body: BitrixRequest = await req.json();

    switch (body.action) {
      case "test-connection": {
        // Safe, side-effect-free reachability check used by the integrations panel.
        // A mensagem de erro nunca ecoa a URL: o webhook carrega o token no caminho.
        let response: Response;
        try {
          response = await safeFetch(`${bitrixWebhookUrl}/crm.item.list`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityTypeId: body.spa_id || spaIds.coletas,
              filter: { ">=updatedTime": getLastSyncTime() },
              select: ["id"],
              start: -1, // Bitrix returns only count, no items, for limit -1
            }),
          });
        } catch (e) {
          log.error("bitrix24-integration: webhook inalcancavel", {
            error: String(e),
          });
          return new Response(
            JSON.stringify({
              success: false,
              error:
                "webhook do Bitrix inalcancavel (URL invalida, host bloqueado ou sem resposta)",
            }),
            {
              status: 502,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const texto = await response.text();
        let data: {
          error?: string;
          error_description?: string;
          total?: number;
        };
        try {
          data = JSON.parse(texto);
        } catch {
          log.error("bitrix24-integration: webhook respondeu corpo nao-JSON", {
            status: response.status,
          });
          return new Response(
            JSON.stringify({
              success: false,
              error: `webhook do Bitrix respondeu HTML/texto (HTTP ${response.status}): confira se a URL salva termina com /rest/1/<token>/`,
            }),
            {
              status: 502,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        if (!response.ok && !data.error) {
          return new Response(
            JSON.stringify({
              success: false,
              error: `webhook do Bitrix respondeu HTTP ${response.status} sem detalhe`,
            }),
            {
              status: 502,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        if (data.error) {
          return new Response(
            JSON.stringify({
              success: false,
              error: data.error_description || data.error,
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        return new Response(
          JSON.stringify({ success: true, connected: true, total: data.total }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      case "get_deals": {
        const spaId = body.spa_id || spaIds.coletas; // Default: Gestão Compras
        const response = await safeFetch(`${bitrixWebhookUrl}/crm.item.list`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityTypeId: spaId,
            filter: body.filters || {},
            select: [
              "id",
              "title",
              "stageId",
              "assignedById",
              "createdTime",
              "updatedTime",
              "ufCrm*",
            ],
          }),
        });

        const data = await response.json();
        if (data.error) {
          return new Response(
            JSON.stringify({
              success: false,
              error: data.error_description || data.error,
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        return new Response(
          JSON.stringify({
            success: true,
            deals: data.result?.items || [],
            total: data.total,
          }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      case "update_deal": {
        if (!body.deal_id || !body.deal_data) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "deal_id and deal_data are required",
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const spaId = body.spa_id || spaIds.coletas;
        const response = await safeFetch(
          `${bitrixWebhookUrl}/crm.item.update`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityTypeId: spaId,
              id: body.deal_id,
              fields: body.deal_data,
            }),
          },
        );

        const data = await response.json();
        if (data.error) {
          return new Response(
            JSON.stringify({
              success: false,
              error: data.error_description || data.error,
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        return new Response(JSON.stringify({ success: true, updated: true }), {
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }

      case "create_deal": {
        if (!body.deal_data) {
          return new Response(
            JSON.stringify({ success: false, error: "deal_data is required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const spaId = body.spa_id || spaIds.entregas; // Default: Entregas Log
        const response = await safeFetch(`${bitrixWebhookUrl}/crm.item.add`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entityTypeId: spaId,
            fields: body.deal_data,
          }),
        });

        const data = await response.json();
        if (data.error) {
          return new Response(
            JSON.stringify({
              success: false,
              error: data.error_description || data.error,
            }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        return new Response(
          JSON.stringify({ success: true, deal_id: data.result?.item?.id }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      case "sync_deals": {
        // Sync coletas (SPA de Compras de business_rules_config)
        const coletasResponse = await safeFetch(
          `${bitrixWebhookUrl}/crm.item.list`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityTypeId: spaIds.coletas,
              filter: { ">=updatedTime": getLastSyncTime() },
              select: [
                "id",
                "title",
                "stageId",
                "assignedById",
                "createdTime",
                "updatedTime",
                "ufCrm*",
              ],
            }),
          },
        );
        const coletasData = await coletasResponse.json();

        // Sync entregas (SPA de Entregas de business_rules_config)
        const entregasResponse = await safeFetch(
          `${bitrixWebhookUrl}/crm.item.list`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityTypeId: spaIds.entregas,
              filter: { ">=updatedTime": getLastSyncTime() },
              select: [
                "id",
                "title",
                "stageId",
                "assignedById",
                "createdTime",
                "updatedTime",
                "ufCrm*",
              ],
            }),
          },
        );
        const entregasData = await entregasResponse.json();

        // Sync ocorrencias (SPA de Ocorrencias de business_rules_config)
        const ocorrenciasResponse = await safeFetch(
          `${bitrixWebhookUrl}/crm.item.list`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              entityTypeId: spaIds.ocorrencias,
              filter: { ">=updatedTime": getLastSyncTime() },
              select: [
                "id",
                "title",
                "stageId",
                "assignedById",
                "createdTime",
                "updatedTime",
                "ufCrm*",
              ],
            }),
          },
        );
        const ocorrenciasData = await ocorrenciasResponse.json();

        // Guarda os IDs trazidos, nao so a contagem: antes os itens das 3 SPAs
        // eram buscados e DESCARTADOS — o `sync_deals` contava e devolvia o
        // numero, e nenhuma linha ia para lugar nenhum. Com os ids gravados, a
        // ingestao em entregas/coletas (ficha 05-12) tem de onde partir, e o
        // operador ve na tela o que veio.
        type ItemSpa = { id?: unknown; title?: unknown };
        const itensDe = (data: { result?: { items?: ItemSpa[] } }): ItemSpa[] =>
          (data.result?.items ?? []).filter(
            (item) => item?.id !== undefined && item?.id !== null,
          );
        const idsDe = (data: { result?: { items?: ItemSpa[] } }) =>
          itensDe(data).map((item) => String(item.id));

        const coletasIds = idsDe(coletasData);
        const entregasIds = idsDe(entregasData);
        const ocorrenciasIds = idsDe(ocorrenciasData);

        // Ficha 05-01 item 1: ingestão real. Cada card da SPA de entregas vira
        // (ou atualiza) uma linha em `entregas`, usando o ID do card como
        // `codigo_rastreamento` — é a chave estável entre Bitrix e sistema, e a
        // mesma que o webhook de entrada usa para achar a entrega.
        // O título do card é o número da entrega. Card sem título só ficava de
        // fora por entregas.numero_entrega ser NOT NULL sem DEFAULT; a migration
        // #634 (20261205140000) deu DEFAULT proximo_numero_entrega() à coluna,
        // então o card sem título agora é inserido (numero_entrega sai do
        // DEFAULT), e só entra em ignorados se o insert falhar de fato.
        let entregasInseridas = 0;
        let entregasAtualizadas = 0;
        const entregasIgnoradas: string[] = [];
        for (const item of itensDe(entregasData)) {
          const codigo = String(item.id);
          const numero = String(item.title ?? "").trim();
          const { data: existente } = await supabase
            .from("entregas")
            .select("id")
            .eq("codigo_rastreamento", codigo)
            .maybeSingle();
          if (existente?.id) {
            if (!numero) continue;
            const { error } = await supabase
              .from("entregas")
              .update({ numero_entrega: numero })
              .eq("id", existente.id);
            if (error) {
              entregasIgnoradas.push(codigo);
            } else {
              entregasAtualizadas++;
            }
          } else {
            const { error } = await supabase.from("entregas").insert({
              ...(numero ? { numero_entrega: numero } : {}),
              codigo_rastreamento: codigo,
              endereco_entrega: "Importado do Bitrix24",
              status: "aguardando_producao",
              observacoes: numero
                ? "Ingerido pelo sync_deals (Bitrix24)"
                : "Ingerido pelo sync_deals (Bitrix24) — card sem título, número gerado pelo sistema",
            });
            if (error) {
              entregasIgnoradas.push(codigo);
            } else {
              entregasInseridas++;
            }
          }
        }

        // Ficha 05-12: coletas tinham o mesmo trabalho pela metade que as
        // entregas — a SPA era lida e os ids guardados, mas nenhum card virava
        // linha em `coletas`. Mesmo padrão das entregas: ID do card como
        // `codigo_rastreamento` (chave estável), título como `numero_coleta`
        // e endereço literal honesto, já que o mapa de `ufCrm_*` ainda depende
        // da credencial do Bitrix (ver ficha). Card sem título também deixou de
        // ser descartado: a migration #634 deu DEFAULT proximo_numero_coleta()
        // a numero_coleta, então o insert sai do DEFAULT em vez de pular o card.
        let coletasInseridas = 0;
        let coletasAtualizadas = 0;
        const coletasIgnoradas: string[] = [];
        for (const item of itensDe(coletasData)) {
          const codigo = String(item.id);
          const numero = String(item.title ?? "").trim();
          const { data: existente } = await supabase
            .from("coletas")
            .select("id")
            .eq("codigo_rastreamento", codigo)
            .maybeSingle();
          if (existente?.id) {
            if (!numero) continue;
            const { error } = await supabase
              .from("coletas")
              .update({ numero_coleta: numero })
              .eq("id", existente.id);
            if (error) {
              coletasIgnoradas.push(codigo);
            } else {
              coletasAtualizadas++;
            }
          } else {
            const { error } = await supabase.from("coletas").insert({
              ...(numero ? { numero_coleta: numero } : {}),
              endereco_coleta: "Importado do Bitrix24",
              codigo_rastreamento: codigo,
              status: "aguardando_liberacao",
              observacoes: numero
                ? "Ingerido pelo sync_deals (Bitrix24)"
                : "Ingerido pelo sync_deals (Bitrix24) — card sem título, número gerado pelo sistema",
            });
            if (error) {
              coletasIgnoradas.push(codigo);
            } else {
              coletasInseridas++;
            }
          }
        }

        // Ficha 05-01 item 3: contatos do CRM -> `clientes`.
        // A doc prometia "Deals e Contatos" e o código nunca leu `crm.contact`;
        // `clientes` existia vazia (0 linhas). Chave estável é o ID do contato,
        // gravado em `observacoes`, igual ao que já é feito com entregas.
        let clientesInseridos = 0;
        let clientesAtualizados = 0;
        let clientesIgnorados = 0;
        const contatosResponse = await safeFetch(
          `${bitrixWebhookUrl}/crm.contact.list`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filter: { ">=DATE_MODIFY": getLastSyncTime() },
              select: [
                "ID",
                "NAME",
                "LAST_NAME",
                "COMPANY_TITLE",
                "PHONE",
                "EMAIL",
                "ADDRESS_CITY",
              ],
            }),
          },
        );
        const contatosData = await contatosResponse.json();
        const contatos: Record<string, unknown>[] = Array.isArray(
          contatosData?.result,
        )
          ? contatosData.result
          : [];
        const primeiroValor = (campo: unknown): string | undefined => {
          const lista = Array.isArray(campo) ? campo : [];
          const valor = (lista[0] as { VALUE?: unknown } | undefined)?.VALUE;
          return typeof valor === "string" && valor.trim()
            ? valor.trim()
            : undefined;
        };
        for (const contato of contatos) {
          const idContato = String(contato.ID ?? "").trim();
          const razao = String(
            contato.COMPANY_TITLE ||
              `${contato.NAME ?? ""} ${contato.LAST_NAME ?? ""}`,
          ).trim();
          const endereco = String(contato.ADDRESS_CITY ?? "").trim();
          // `razao_social` e `endereco_completo` sao NOT NULL: sem eles o contato
          // nao e representavel como cliente e entra em ignorados (nao se inventa
          // dado do cliente).
          if (!idContato || !razao || !endereco) {
            clientesIgnorados++;
            continue;
          }
          const campos = {
            nome_fantasia: String(contato.COMPANY_TITLE ?? "").trim() || null,
            endereco_completo: endereco,
            cidade: endereco,
            estado: null as string | null,
            contato_nome:
              `${contato.NAME ?? ""} ${contato.LAST_NAME ?? ""}`.trim() || null,
            contato_telefone: primeiroValor(contato.PHONE) ?? null,
            contato_email: primeiroValor(contato.EMAIL) ?? null,
          };
          // `clientes` nao tem coluna para o ID do Bitrix: a chave de
          // casamento e a razao social. Atualiza, nunca duplica.
          const { data: existente } = await supabase
            .from("clientes")
            .select("id")
            .eq("razao_social", razao)
            .is("deleted_at", null)
            .maybeSingle();
          if (existente?.id) {
            const { error } = await supabase
              .from("clientes")
              .update(campos)
              .eq("id", existente.id);
            if (error) clientesIgnorados++;
            else clientesAtualizados++;
          } else {
            const { error } = await supabase
              .from("clientes")
              .insert({ ...campos, razao_social: razao });
            if (error) clientesIgnorados++;
            else clientesInseridos++;
          }
        }

        const syncResults = {
          coletas_synced: coletasIds.length,
          coletas_inseridas: coletasInseridas,
          coletas_atualizadas: coletasAtualizadas,
          coletas_ignoradas: coletasIgnoradas.length,
          entregas_synced: entregasIds.length,
          ocorrencias_synced: ocorrenciasIds.length,
          entregas_inseridas: entregasInseridas,
          entregas_atualizadas: entregasAtualizadas,
          entregas_ignoradas: entregasIgnoradas.length,
          contatos_synced: contatos.length,
          clientes_inseridos: clientesInseridos,
          clientes_atualizados: clientesAtualizados,
          clientes_ignorados: clientesIgnorados,
          synced_at: new Date().toISOString(),
        };

        const totalItens =
          coletasIds.length + entregasIds.length + ocorrenciasIds.length;

        // `bitrix_sync_logs` e a tabela propria para isto, e a tela
        // IntegracaoBitrix.tsx:96 ja a le. Antes o registro ia para `audit_logs`,
        // que ninguem consulta para sync, entao a tela mostrava vazio.
        const { error: erroLog } = await supabase
          .from("bitrix_sync_logs")
          .insert({
            status: "success",
            synced_items_count: totalItens,
            details: {
              ...syncResults,
              spa_ids: spaIds,
              // Ids brutos, por entidade: e o que permite ligar o item do Bitrix
              // ao registro do sistema quando o mapeamento de campos for definido.
              coletas_ids: coletasIds,
              entregas_ids: entregasIds,
              ocorrencias_ids: ocorrenciasIds,
              entregas_ignoradas: entregasIgnoradas,
              coletas_ignoradas: coletasIgnoradas,
              // Entregas e coletas sao ingeridas (fichas 05-01 e 05-12).
              // Ocorrencias seguem so leitura: falta o mapa de campos do Bitrix
              // (ficha 05-12), que so existe na conta do dono.
              ingestao: "entregas,coletas",
            },
          });

        if (erroLog) {
          log.warn("sync_deals: falha ao gravar bitrix_sync_logs", {
            error: erroLog.message,
          });
        }

        return new Response(JSON.stringify({ success: true, ...syncResults }), {
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }

      case "webhook": {
        // Ficha 05-01 item 2. O Bitrix entrega form-urlencoded assinado, não
        // JSON: aceitamos os dois para não recusar nenhum dos formatos.
        const cru = body.payload ?? "";
        const webhookData = body.webhook_data ?? parseFormUrlEncoded(cru);
        if (!webhookData) {
          return new Response(
            JSON.stringify({ success: false, error: "webhook_data required" }),
            {
              status: 400,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // Token de segurança do Bitrix. Sem token cadastrado a função não pode
        // validar nada — recusa, em vez de fingir que processou.
        const tokenConfig = configOperacional.applicationToken;
        if (!tokenConfig) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "application_token_not_configured",
            }),
            {
              status: 503,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const corpoWebhook = webhookData as Record<string, unknown>;
        const authWebhook = corpoWebhook.auth as
          Record<string, unknown> | undefined;
        const tokenRecebido = String(
          authWebhook?.application_token ??
            corpoWebhook.application_token ??
            "",
        );
        const assinaturaRecebida = req.headers.get("x-bitrix-signature") ?? "";
        const assinaturaCalculada = cru
          ? await assinaturaBitrix(cru, tokenConfig)
          : "";
        const tokenConfere = assinaturaConfere(tokenRecebido, tokenConfig);
        const assinaturaOk =
          !cru || assinaturaConfere(assinaturaRecebida, assinaturaCalculada);

        if (!tokenConfere || !assinaturaOk) {
          log.warn("bitrix webhook: token ou assinatura invalidos", {
            tem_token: Boolean(tokenRecebido),
            tem_assinatura: Boolean(assinaturaRecebida),
          });
          return new Response(
            JSON.stringify({ success: false, error: "invalid_signature" }),
            {
              status: 401,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // Aplica o evento de verdade: deal da SPA de entregas tem o status
        // trocado no nosso lado quando o card muda de etapa no CRM.
        const event = String(
          (webhookData as Record<string, unknown>).event ?? "",
        );
        const dadosEvento =
          (webhookData.data as Record<string, unknown> | undefined) ??
          (webhookData as Record<string, unknown>);
        const dealId = dadosEvento?.FIELDS
          ? (dadosEvento.FIELDS as Record<string, unknown>).ID
          : dadosEvento.ID;
        const stageId = dadosEvento?.FIELDS
          ? (dadosEvento.FIELDS as Record<string, unknown>).STAGE_ID
          : undefined;

        let aplicado: Record<string, unknown> = {
          evento: event || "(sem evento)",
          aplicado: "registrado",
        };
        const mapaEtapa: Record<string, string> = {
          entregue: "entregue",
          final: "finalizado",
          despacho: "despachado",
          transito: "em_transito",
        };
        const etapaTexto = String(stageId ?? "").toLowerCase();
        const statusAlvo = Object.entries(mapaEtapa).find(([chave]) =>
          etapaTexto.includes(chave),
        )?.[1];
        if (dealId && statusAlvo) {
          const { data: atualizados, error: erroUpdate } = await supabase
            .from("entregas")
            .update({ status: statusAlvo })
            .eq("codigo_rastreamento", String(dealId))
            .select("id");
          aplicado = {
            ...aplicado,
            deal_id: String(dealId),
            status: statusAlvo,
            entregas_atualizadas: atualizados?.length ?? 0,
            erro: erroUpdate?.message,
          };
        }

        // O log do webhook é o que a tela consulta; audit_logs continua recebendo
        // para rastro de segurança.
        await supabase.from("audit_logs").insert({
          table_name: "bitrix24_webhook",
          record_id: String(dealId ?? "unknown"),
          action: "WEBHOOK",
          new_data: { evento: event, webhookData, aplicado },
        });

        return new Response(
          JSON.stringify({ success: true, processed: true, ...aplicado }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      case "notify_alert": {
        const { message, severity, vehicle_id, driver_id } =
          body.deal_data || {};

        // Atividade no CRM precisa de dono/responsável da conta do cliente.
        // Antes ia fixo para o usuário 1 — na conta do cliente isso é uma pessoa
        // aleatória, ou ninguém. Sem configuração, devolve erro claro.
        if (!configOperacional.ownerId) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "bitrix_owner_id_not_configured",
            }),
            {
              status: 503,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // In Bitrix24, we can create a "Timeline Item" or a "Notification"
        // Here we'll create a CRM activity/task for the assigned user of a default deal or unit
        const response = await safeFetch(
          `${bitrixWebhookUrl}/crm.activity.add`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              fields: {
                OWNER_TYPE_ID: 2, // Deal
                // Ficha 05-01 item 4: IDs de usuário são da conta do cliente,
                // configurados em bitrix_sync_config.field_mapping. Sem eles a
                // atividade não faz sentido, então recusa em vez de usar 1.
                OWNER_ID: configOperacional.ownerId,
                TYPE_ID: 2, // Call/Meeting/Task
                SUBJECT: `BIO_SYNC ALERT: ${
                  severity === "crit" ? "CRITICAL" : "WARNING"
                }`,
                COMPLETED: "N",
                PRIORITY: severity === "crit" ? 2 : 1,
                DESCRIPTION: `${message}\nVehicle: ${vehicle_id}\nDriver: ${driver_id}\nTime: ${new Date().toLocaleString()}`,
                RESPONSIBLE_ID:
                  configOperacional.responsibleId ?? configOperacional.ownerId,
              },
            }),
          },
        );

        const data = await response.json();
        return new Response(
          JSON.stringify({ success: !data.error, result: data.result }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      // Ficha 05-01 item 5. O trigger `on_critical_alert_bitrix_sync` enfileira
      // alertas criticos em `bitrix_sync_logs` com status 'PENDING_ALERT' e
      // ninguem consumia: alerta critico de producao morria na fila. Esta acao
      // e o consumidor. Nao precisa de DDL — so da fila ao mesmo caminho que
      // `notify_alert` ja usa (atividade no CRM).
      case "process_pending_alerts": {
        if (!bitrixWebhookUrl) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "BITRIX24_WEBHOOK_URL not configured",
            }),
            {
              status: 503,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        const limite = Math.min(Math.max(Number(body.limit ?? 20), 1), 100);
        const { data: pendentes, error: erroFila } = await supabase
          .from("bitrix_sync_logs")
          .select("id, error_message, created_at")
          .eq("status", "PENDING_ALERT")
          .order("created_at", { ascending: true })
          .limit(limite);

        if (erroFila) {
          return new Response(
            JSON.stringify({ success: false, error: "fila_indisponivel" }),
            {
              status: 500,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        // Sem dono configurado nao ha onde criar a atividade; os alertas ficam na
        // fila (nao somem) e a resposta diz por que. Marcar como enviado sem
        // enviar seria perder o alerta em silencio.
        if (!configOperacional.ownerId) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "bitrix_owner_id_not_configured",
              pendentes: pendentes?.length ?? 0,
            }),
            {
              status: 503,
              headers: { ...headers, "Content-Type": "application/json" },
            },
          );
        }

        let enviados = 0;
        const falhas: string[] = [];

        for (const alerta of pendentes ?? []) {
          // Vem sempre do proprio trigger: 'Critical Alert: <mensagem>'.
          const mensagem = String(alerta.error_message ?? "").replace(
            /^Critical Alert:\s*/,
            "",
          );
          const resposta = await safeFetch(
            `${bitrixWebhookUrl}/crm.activity.add`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                fields: {
                  OWNER_TYPE_ID: 2,
                  OWNER_ID: configOperacional.ownerId,
                  TYPE_ID: 2,
                  SUBJECT: "BIO_SYNC ALERT: CRITICAL",
                  COMPLETED: "N",
                  PRIORITY: 2,
                  DESCRIPTION: `${mensagem}\nOrigem: nexus_tactical_logs\nFila: ${alerta.created_at}`,
                  RESPONSIBLE_ID:
                    configOperacional.responsibleId ??
                    configOperacional.ownerId,
                },
              }),
            },
          );

          let corpo: { error?: string; result?: unknown } = {};
          try {
            corpo = await resposta.json();
          } catch {
            corpo = { error: `http_${resposta.status}` };
          }

          if (corpo.error) {
            falhas.push(alerta.id);
            continue;
          }

          // Sai da fila so depois de o CRM confirmar.
          const { error: erroStatus } = await supabase
            .from("bitrix_sync_logs")
            .update({ status: "ALERT_ENVIADO", details: corpo.result ?? null })
            .eq("id", alerta.id);
          if (erroStatus) {
            falhas.push(alerta.id);
            continue;
          }
          enviados++;
        }

        return new Response(
          JSON.stringify({
            success: falhas.length === 0,
            pendentes: pendentes?.length ?? 0,
            enviados,
            falhas,
          }),
          { headers: { ...headers, "Content-Type": "application/json" } },
        );
      }

      default:
        return new Response(
          JSON.stringify({
            success: false,
            error: `Unknown action: ${body.action}`,
          }),
          {
            status: 400,
            headers: { ...headers, "Content-Type": "application/json" },
          },
        );
    }
  } catch (error) {
    log.error("Bitrix24 integration error:", {
      erro: error instanceof Error ? error.message : String(error),
    });
    return new Response(
      JSON.stringify({ success: false, error: "INTERNAL_ERROR" }),
      {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" },
      },
    );
  }
});

function getLastSyncTime(): string {
  // Default: last 24 hours
  const date = new Date();
  date.setHours(date.getHours() - 24);
  return date.toISOString();
}
