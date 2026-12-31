// `braspress-sync` — Fase 5 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS
// (etapas 065 a 092).
//
// Medido antes desta function: a Fase 5 existia só como plano. O
// `braspressTracking.ts` sabia ler a resposta da Braspress, mas nenhum processo
// consultava a transportadora periodicamente, então a trilha do frete só
// aparecia quando alguém abria o painel — e o painel também não tinha de onde
// ler, porque ninguém gravava `eventos_rastreio` para a Braspress.
//
// Aqui fica só o que depende do runtime (banco, adapter, CORS). A decisão de
// quem consultar, quando parar e o que gravar está em
// `_shared/carrierRastreioSync.ts`, com teste próprio.
//
// Autenticação: `x-internal-secret` (cron) ou Bearer service_role, igual ao
// `db-health-snapshot`. A anon key é pública, então não autoriza nada aqui.
import { getCorsHeaders } from "../_shared/cors.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireInternalSecret, requireUser } from "../_shared/auth.ts";
import { checkRateLimit } from "../_shared/rateLimiter.ts";
import { log } from "../_shared/logger.ts";
import { braspressAdapter } from "../_shared/carrierRegistry.ts";
import { credenciaisDaTela } from "../_shared/carrierCredentialStore.ts";
import { normalizarTimelineBraspress } from "../_shared/braspressTracking.ts";
import type { EventoBraspressNormalizado } from "../_shared/braspressTracking.ts";
import type { FaseCanonica } from "../_shared/carrierStatusCanonico.ts";
import { registrarChamadaDeTransportadora } from "../_shared/carrierApiCalls.ts";
import {
  bloqueioDeOperacao,
  mensagemBloqueio,
  PREFIXO_FLAGS_CARRIER,
} from "../_shared/carrierFlags.ts";
import type { FeatureFlagRow } from "../_shared/featureFlags.ts";
import { planejarOcorrencias } from "../_shared/carrierOcorrenciasSync.ts";
import { UUID_ENVIO, v1 as contratoDeEntrada } from "./contract.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { validarCom } from "../_shared/contracts/parseBody.ts";
import { fail } from "../_shared/contracts/respond.ts";
import { requestIdDe } from "../_shared/requestId.ts";
import {
  chaveDoEvento,
  conhecimentosCrusDaResposta,
  conhecimentosDaResposta,
  consolidarResposta,
  documentoDoTomador,
  eventosNovos,
  faltaCnpjDoTomador,
  LOTE_PADRAO,
  selecionarLote,
  situacaoDoPrazo,
  type EnvioParaSync,
} from "../_shared/carrierRastreioSync.ts";

const SLUG = "braspress";
const OPERACAO = "track";
const FONTE = "braspress-sync";

interface LinhaDaFila {
  id: string;
  prazo_previsto: string | null;
  status_normalizado: string | null;
  ultimo_evento_em: string | null;
  cancelado_em: string | null;
  created_at: string | null;
  entrega: EntregaDaLinha | EntregaDaLinha[] | null;
}

/** Entrega embutida na fila. `valor_nf` alimenta a indenizacao (etapa 103). */
interface EntregaDaLinha {
  id: string;
  cliente_id: string | null;
  valor_nf: number | null;
  nf_remessa: string | null;
  numero_entrega: string | null;
  previsao_entrega: string | null;
  data_entrega_efetiva: string | null;
  /** Etapa 065: decide de quem e o CNPJ tomador (cif/cortesia = Promo). */
  tipo_frete: string | null;
  cliente: { cnpj: string | null } | { cnpj: string | null }[] | null;
}

function primeiro<T>(valor: T | T[] | null | undefined): T | null {
  if (Array.isArray(valor)) return valor.length > 0 ? valor[0] : null;
  return valor ?? null;
}

function paraEnvio(
  linha: LinhaDaFila,
  cnpjProprio: string | null,
): EnvioParaSync {
  const entrega = primeiro(linha.entrega);
  const cliente = primeiro(entrega?.cliente ?? null);
  return {
    id: linha.id,
    numeroNf: entrega?.nf_remessa ?? null,
    numeroPedido: entrega?.numero_entrega ?? null,
    // Etapa 065: CIF/cortesia = frete da Promo, entao o tomador e o CNPJ dela.
    documento: documentoDoTomador({
      tipoFrete: entrega?.tipo_frete ?? null,
      cnpjCliente: cliente?.cnpj ?? null,
      cnpjProprio,
    }),
    criadoEm: linha.created_at,
    prazoPrevisto: linha.prazo_previsto ?? entrega?.previsao_entrega ?? null,
    statusNormalizado: (linha.status_normalizado ??
      null) as FaseCanonica | null,
    ultimoEventoEm: linha.ultimo_evento_em,
    entregueEm: entrega?.data_entrega_efetiva ?? null,
    canceladoEm: linha.cancelado_em,
  };
}

function payloadDoTrack(
  documento: string,
  estrategia: string | null,
  parametro: string | null,
): Record<string, string> {
  const base = { cnpj: documento.replace(/\D/g, "") };
  return estrategia === "porPedido"
    ? { ...base, numeroPedido: parametro ?? "" }
    : { ...base, notaFiscal: parametro ?? "" };
}

/** A v3 devolve a previsão em nomes diferentes conforme a versão da conta. */
function previsaoDoConhecimento(bruto: unknown): string | null {
  if (bruto === null || typeof bruto !== "object" || Array.isArray(bruto))
    return null;
  const registro = bruto as Record<string, unknown>;
  for (const chave of [
    "previsaoEntrega",
    "dataPrevisaoEntrega",
    "previsaoDeEntrega",
  ]) {
    const valor = registro[chave];
    if (typeof valor === "string" && valor.trim() !== "") {
      const data = new Date(valor);
      if (!Number.isNaN(data.getTime())) return data.toISOString();
    }
  }
  return null;
}

function chaveGravada(
  envioId: string,
  evento: Pick<EventoBraspressNormalizado, "descricao" | "data">,
): string {
  return chaveDoEvento(envioId, evento);
}

async function carregarFlags(
  // deno-lint-ignore no-explicit-any
  supabase: any,
): Promise<FeatureFlagRow[]> {
  try {
    const { data, error } = await supabase
      .from("feature_flags")
      .select("key, is_enabled, metadata")
      .like("key", `${PREFIXO_FLAGS_CARRIER}%`);
    if (error) {
      log.warn("[braspress-sync] Flags carrier:* indisponíveis", {
        erro: error.message,
      });
      return [];
    }
    return (data ?? []) as FeatureFlagRow[];
  } catch (erro) {
    log.warn("[braspress-sync] Flags carrier:* indisponíveis", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return [];
  }
}

interface PlanoAplicado {
  abertas: number;
  fechadas: number;
  reversa: boolean;
}

/**
 * Fase 6 do plano Braspress (etapas 093, 094 e 102): depois de sincronizar, a
 * excecao que veio no evento vira ocorrencia na fila e, quando o frete volta a
 * andar, a ocorrencia antiga fecha sozinha.
 */
async function aplicarPlanoDeOcorrencias(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  entrada: {
    entregaId: string;
    clienteId: string | null;
    valorNf: number | null;
    fase: FaseCanonica | null;
    faseAnterior: FaseCanonica | null;
    descricaoDoEvento: string | null;
  },
): Promise<PlanoAplicado> {
  const vazio: PlanoAplicado = { abertas: 0, fechadas: 0, reversa: false };

  const { data: abertas, error: erroAbertas } = await supabase
    .from("ocorrencias")
    .select("id, tipo_ocorrencia, acao_tomada")
    .eq("entrega_id", entrada.entregaId)
    .eq("resolvida", false);
  if (erroAbertas) {
    log.warn("[braspress-sync] Falha ao ler ocorrencias abertas", {
      entregaId: entrada.entregaId,
      erro: erroAbertas.message,
    });
    return vazio;
  }

  const plano = planejarOcorrencias({
    entregaId: entrada.entregaId,
    clienteId: entrada.clienteId,
    fase: entrada.fase,
    faseAnterior: entrada.faseAnterior,
    descricaoDoEvento: entrada.descricaoDoEvento,
    transportadora: "Braspress",
    valorNf: entrada.valorNf,
    abertas: (abertas ?? []) as Array<{
      id: string;
      tipo_ocorrencia: string;
      acao_tomada: string | null;
    }>,
  });

  const aplicado: PlanoAplicado = { ...vazio };

  if (plano.abrir) {
    const { error: erroAbrir } = await supabase
      .from("ocorrencias")
      .insert(plano.abrir);
    if (erroAbrir) {
      log.warn("[braspress-sync] Falha ao abrir ocorrencia automatica", {
        entregaId: entrada.entregaId,
        erro: erroAbrir.message,
      });
    } else {
      aplicado.abertas += 1;
    }
  }

  for (const fechamento of plano.fechar) {
    const { error: erroFechar } = await supabase
      .from("ocorrencias")
      .update({
        resolvida: true,
        data_resolucao: new Date().toISOString(),
        acao_tomada: fechamento.acao_tomada,
      })
      .eq("id", fechamento.id);
    if (erroFechar) {
      log.warn("[braspress-sync] Falha ao fechar ocorrencia", {
        ocorrenciaId: fechamento.id,
        erro: erroFechar.message,
      });
    } else {
      aplicado.fechadas += 1;
    }
  }

  if (plano.reversa) {
    const { error: erroReversa } = await supabase
      .from("logistica_reversa")
      .insert(plano.reversa);
    if (erroReversa) {
      log.warn("[braspress-sync] Falha ao abrir logistica reversa", {
        entregaId: entrada.entregaId,
        erro: erroReversa.message,
      });
    } else {
      aplicado.reversa = true;
    }
  }

  log.info("[braspress-sync] Ocorrencias", {
    entregaId: entrada.entregaId,
    motivo: plano.motivo,
    ...aplicado,
  });

  return aplicado;
}

export const handler = async (req: Request): Promise<Response> => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const url = new URL(req.url);
  // Etapa 090: rastreio unitario sob demanda. Em lote a function continua so
  // para o cron (segredo interno ou service_role); com `envioId`, o operador
  // logado pode forcar a atualizacao de um envio — com limite por IP, porque
  // cada chamada vira uma consulta na API da Braspress.
  //
  // O `envioId` chega pela query (cron/curl) ou pelo corpo, porque o
  // `supabase.functions.invoke` do front manda JSON, nao query string.
  let corpoDoPost: unknown;
  if (req.method === "POST") {
    try {
      corpoDoPost = await req.clone().json();
    } catch {
      // Corpo vazio ou nao-JSON: o modo em lote nao manda corpo nenhum. Segue
      // aceito como antes — o schema so olha objeto JSON (ver abaixo).
    }
  }
  const valorDoCorpo = (corpoDoPost as { envioId?: unknown } | null | undefined)
    ?.envioId;
  const envioIdDoCorpo = typeof valorDoCorpo === "string" ? valorDoCorpo : null;
  const envioIdDaQuery = url.searchParams.get("envioId");
  const envioIdBruto = envioIdDaQuery ?? envioIdDoCorpo;
  const envioId =
    envioIdBruto !== null && UUID_ENVIO.test(envioIdBruto)
      ? envioIdBruto
      : null;
  // Este 400 ficou SO para o `envioId` da query: o do corpo passou a ser
  // recusado pelo schema, no envelope unico 422, depois da auth. A query nao
  // entra no schema (ele valida corpo), entao o ramo continua alcancavel — e e
  // o que `index_test.ts` mede com `?envioId=nao-e-uuid`.
  if (envioIdDaQuery !== null && envioId === null) {
    return new Response(
      JSON.stringify({ ok: false, error: "ENVIO_ID_INVALIDO" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      },
    );
  }

  if (!requireInternalSecret(req)) {
    const auth = await requireUser(req);
    const papelAceito =
      envioId !== null
        ? auth.ok
        : auth.ok && auth.claims.role === "service_role";
    if (!papelAceito) {
      return new Response(
        JSON.stringify({ ok: false, error: "Unauthorized" }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 401,
        },
      );
    }
    if (envioId !== null) {
      const limite = await checkRateLimit(req, "braspress-sync-unitario", {
        maxRequests: 10,
        windowMs: 60_000,
      });
      if (!limite.allowed) {
        return new Response(
          JSON.stringify({ ok: false, error: "rate_limited" }),
          {
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "Retry-After": String(limite.retryAfter ?? 60),
            },
            status: 429,
          },
        );
      }
    }
  }

  // Validacao do corpo DEPOIS da auth e do rate limit: quem nao prova
  // identidade recebe 401, nao um 422 que confirmaria o formato esperado.
  // So objeto JSON simples entra no schema — corpo vazio, nao-JSON, texto,
  // numero, array ou `null` nunca tiveram `envioId` lido (o handler faz
  // `corpo?.envioId`) e seguiam no modo em lote. Com `envioId` na query o corpo
  // tambem nao e validado, porque a query vence e o valor do corpo ja era
  // ignorado nesse caso. Medido em 2026-12-27 nos dois caminhos.
  const corpoEhObjeto =
    typeof corpoDoPost === "object" &&
    corpoDoPost !== null &&
    !Array.isArray(corpoDoPost);
  if (envioIdDaQuery === null && corpoEhObjeto) {
    let erroDeContrato: Error | undefined;
    try {
      validarCom<unknown>(contratoDeEntrada, corpoDoPost);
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
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return new Response(
      JSON.stringify({ ok: false, error: "SUPABASE_NAO_CONFIGURADO" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }

  const limiteBruto = Number(url.searchParams.get("limite") ?? LOTE_PADRAO);
  const limite =
    Number.isFinite(limiteBruto) && limiteBruto > 0
      ? Math.min(Math.round(limiteBruto), 200)
      : LOTE_PADRAO;
  const ensaio = url.searchParams.get("dryRun") === "true";

  try {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

    // Etapa 034 do plano de transportadoras: flag `carrier:braspress:track`
    // desliga a automação sem deploy. Flag ausente não bloqueia.
    const flags = await carregarFlags(supabase);
    const bloqueio = bloqueioDeOperacao(flags, SLUG, OPERACAO);
    if (bloqueio !== null) {
      return new Response(
        JSON.stringify({
          ok: true,
          bloqueado: bloqueio,
          motivo: mensagemBloqueio(bloqueio, SLUG, OPERACAO),
          processados: 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Etapa 020 do plano de transportadoras: a transportadora é resolvida pelo
    // código estável (`codigo_integracao`), nunca pelo nome fantasia.
    const { data: transportadoras, error: erroTransportadora } = await supabase
      .from("transportadoras")
      .select("id")
      .eq("codigo_integracao", SLUG);
    if (erroTransportadora) throw erroTransportadora;

    const ids = (transportadoras ?? []).map(
      (linha: { id: string }) => linha.id,
    );
    if (ids.length === 0) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "TRANSPORTADORA_NAO_CADASTRADA",
          motivo:
            "Nenhuma transportadora com codigo_integracao = braspress: rode a migration 20261207221000_transportadoras_cadastro_real.",
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 409,
        },
      );
    }

    let filaQuery = supabase
      .from("envios_transportadora")
      .select(
        "id, prazo_previsto, status_normalizado, ultimo_evento_em, cancelado_em, created_at, entrega:entregas!inner(id, cliente_id, valor_nf, nf_remessa, numero_entrega, previsao_entrega, data_entrega_efetiva, tipo_frete, cliente:clientes(cnpj))",
      )
      .in("transportadora_id", ids)
      .is("deleted_at", null);
    // Etapa 090: no modo unitario a fila e so o envio pedido — as mesmas regras
    // de `decidirConsulta` continuam valendo, entao envio cancelado, em fase
    // final ou fora da janela responde o motivo em vez de gastar chamada.
    if (envioId !== null) filaQuery = filaQuery.eq("id", envioId);
    const { data: fila, error: erroFila } = await filaQuery
      .order("ultimo_evento_em", { ascending: true, nullsFirst: true })
      .limit(limite * 4);
    if (erroFila) throw erroFila;

    const linhasDaFila = (fila ?? []) as unknown as LinhaDaFila[];
    // Etapa 065: o CNPJ tomador do frete CIF/cortesia e o da Promo, que mora no
    // secret. Sem o secret a consulta segue com o CNPJ do cliente (o que ja
    // valia), mas o aviso sai no log para o dono saber o que configurar.
    const cnpjProprio = Deno.env.get("BRASPRESS_CNPJ_TOMADOR") ?? null;
    const envios = linhasDaFila.map((linha) => paraEnvio(linha, cnpjProprio));
    const semCnpjProprio = linhasDaFila.filter((linha) =>
      faltaCnpjDoTomador({
        tipoFrete: primeiro(linha.entrega)?.tipo_frete ?? null,
        cnpjProprio,
      }),
    ).length;
    if (semCnpjProprio > 0) {
      log.warn("[braspress-sync] BRASPRESS_CNPJ_TOMADOR ausente", {
        enviosComFreteDaPromo: semCnpjProprio,
        efeito:
          "Consulta segue com o CNPJ do cliente; a Braspress pode nao achar o frete CIF.",
      });
    }
    const linhaPorEnvio = new Map<string, LinhaDaFila>(
      linhasDaFila.map((linha) => [linha.id, linha]),
    );
    const lote = selecionarLote(envios, new Date(), limite);

    const resultado = {
      ok: true,
      ensaio,
      consultados: 0,
      atualizados: 0,
      eventosNovos: 0,
      ocorrenciasAbertas: 0,
      ocorrenciasFechadas: 0,
      reversasAbertas: 0,
      erros: 0,
      parados: lote.parados.map((decisao) => ({
        envioId: decisao.envioId,
        motivo: decisao.motivoParada,
        detalhe: decisao.motivo,
      })),
      restantes: lote.restantes,
      falhas: [] as Array<{ envioId: string; erro: string }>,
    };

    // E107: usuario e senha salvos na tela vencem os do ambiente.
    const credenciais = ensaio ? {} : await credenciaisDaTela(supabase, SLUG);

    for (const decisao of lote.consultar) {
      const envio = envios.find((item) => item.id === decisao.envioId);
      if (!envio) continue;

      const documento = envio.documento ?? "";
      const payload = payloadDoTrack(
        documento,
        decisao.estrategia,
        decisao.parametro,
      );

      if (ensaio) {
        resultado.consultados += 1;
        continue;
      }

      const requestId = crypto.randomUUID();
      const inicio = Date.now();
      const envelope = await braspressAdapter.execute(OPERACAO, payload, {
        requestId,
        credenciais,
      });
      const latencia = Date.now() - inicio;

      await registrarChamadaDeTransportadora({
        carrier: SLUG,
        operation: OPERACAO,
        statusCode: envelope.error?.httpStatus ?? (envelope.ok ? 200 : 0),
        ok: envelope.ok,
        latencyMs: envelope.latency_ms ?? latencia,
        errorCode: envelope.error?.code,
        errorMessage: envelope.error?.message,
        requestId,
      });

      resultado.consultados += 1;

      if (!envelope.ok) {
        resultado.erros += 1;
        resultado.falhas.push({
          envioId: envio.id,
          erro: envelope.error?.code ?? "erro_desconhecido",
        });
        continue;
      }

      const crus = conhecimentosCrusDaResposta(envelope.raw);
      const metadados = conhecimentosDaResposta(envelope.raw);
      const conhecimentoCru = crus.length > 0 ? crus[0] : envelope.data;
      const timeline = normalizarTimelineBraspress(conhecimentoCru);
      const previsaoEntrega = previsaoDoConhecimento(conhecimentoCru);

      // Etapa 073: a mesma trilha consultada duas vezes não duplica linha.
      // `ocorrido_em` é NOT NULL e participa da partição, então evento sem data
      // não tem onde ser gravado — fica fora, contado em `semData`.
      const chaves = new Set<string>();
      if (timeline.eventos.length > 0) {
        const { data: gravados } = await supabase
          .from("eventos_rastreio")
          .select("ocorrido_em, codigo_original, descricao")
          .eq("envio_id", envio.id);
        for (const linha of (gravados ?? []) as Array<{
          ocorrido_em: string;
          codigo_original: string;
          descricao: string | null;
        }>) {
          chaves.add(
            chaveGravada(envio.id, {
              descricao: linha.descricao ?? linha.codigo_original,
              data: {
                isoLocal: linha.ocorrido_em,
                isoUtc: linha.ocorrido_em,
                diaLocal: linha.ocorrido_em.slice(0, 10),
              },
            }),
          );
        }
      }

      const novos = eventosNovos(envio.id, timeline.eventos, chaves).filter(
        (evento) => evento.data !== null,
      );

      if (novos.length > 0) {
        const linhas = novos.map((evento) => ({
          envio_id: envio.id,
          ocorrido_em: evento.data!.isoUtc,
          // A Braspress não devolve código de ocorrência: a descrição é o
          // identificador estável dentro da mesma data, e é ela que entra no
          // índice único (envio + data + descrição).
          codigo_original: evento.descricao.slice(0, 400),
          codigo_normalizado: evento.fase,
          fase: evento.fase,
          descricao: evento.descricao,
          fonte: FONTE,
          raw: evento,
        }));
        const { error: erroEventos } = await supabase
          .from("eventos_rastreio")
          .upsert(linhas, {
            onConflict: "envio_id,ocorrido_em,codigo_original",
            ignoreDuplicates: true,
          });
        if (erroEventos) {
          log.warn("[braspress-sync] Falha ao gravar eventos", {
            envioId: envio.id,
            erro: erroEventos.message,
          });
        } else {
          resultado.eventosNovos += linhas.length;
        }
      }

      const atualizacao = consolidarResposta(envio, timeline, previsaoEntrega);
      const situacao = situacaoDoPrazo(envio, new Date(), previsaoEntrega);
      const primeiroConhecimento = metadados.length > 0 ? metadados[0] : null;

      const patch: Record<string, unknown> = {
        status_normalizado: atualizacao.statusNormalizado,
        ultimo_evento_em: atualizacao.ultimoEventoEm,
        ultimo_evento_descricao: atualizacao.ultimoEventoDescricao,
        updated_at: new Date().toISOString(),
      };
      if (primeiroConhecimento?.numero) {
        patch.numero_cte = primeiroConhecimento.numero;
      }
      if (primeiroConhecimento?.serie) {
        patch.serie_cte = primeiroConhecimento.serie;
      }

      const { error: erroPatch } = await supabase
        .from("envios_transportadora")
        .update(patch)
        .eq("id", envio.id);
      if (erroPatch) {
        log.warn("[braspress-sync] Falha ao atualizar o envio", {
          envioId: envio.id,
          erro: erroPatch.message,
        });
      } else {
        resultado.atualizados += 1;
      }

      const entregaDaLinha = primeiro(
        linhaPorEnvio.get(envio.id)?.entrega ?? null,
      );
      if (entregaDaLinha) {
        const ocorrencias = await aplicarPlanoDeOcorrencias(supabase, {
          entregaId: entregaDaLinha.id,
          clienteId: entregaDaLinha.cliente_id,
          valorNf: entregaDaLinha.valor_nf,
          fase: atualizacao.statusNormalizado,
          faseAnterior: envio.statusNormalizado ?? null,
          descricaoDoEvento: atualizacao.ultimoEventoDescricao,
        });
        resultado.ocorrenciasAbertas += ocorrencias.abertas;
        resultado.ocorrenciasFechadas += ocorrencias.fechadas;
        if (ocorrencias.reversa) resultado.reversasAbertas += 1;
      }

      log.info("[braspress-sync] Envio sincronizado", {
        envioId: envio.id,
        fase: atualizacao.statusNormalizado,
        eventosNovos: novos.length,
        situacao,
        saiDaFila: atualizacao.saiDaFila,
      });
    }

    return new Response(JSON.stringify(resultado), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (erro) {
    log.error("[braspress-sync] falha inesperada", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return new Response(
      JSON.stringify({ ok: false, error: "INTERNAL_ERROR" }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      },
    );
  }
};

if (import.meta.main) {
  Deno.serve(handler);
}
