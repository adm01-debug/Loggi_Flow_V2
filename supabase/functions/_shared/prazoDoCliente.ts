/**
 * Etapa 19 (coordenacao) — situacao de prazo do frete para cliente e operacao.
 *
 * O rastreio ja sabia comparar previsao com prazo cotado (`situacaoDoPrazo`),
 * mas o resultado nao saia do modulo: nem o cliente nem a operacao eram
 * avisados, e o atraso so aparecia quando alguem abria o painel. Aqui a
 * comparacao vira um contrato fechado de tres estados — `normal`, `em_risco` e
 * `atrasado` — que `rodonaves-api` usa no sync para avisar cliente e
 * colaboradores pela porta do Zapp.
 *
 * Regras fechadas de proposito:
 *   * frete encerrado (entregue, devolvido, extraviado, cancelado) nao tem
 *     prazo a cobrar: devolve `null`. Os marcos de entrega ja avisam o cliente;
 *   * `atrasado` = a previsao passou do dia em dia util (mesmo criterio do
 *     `diasUteis.ts`, o mesmo que o motor de previsao usa);
 *   * `em_risco` = a previsao vence hoje/amanha, ou o frete esta parado ha
 *     `DIAS_UTEIS_PARA_PARADO` dias uteis sem evento;
 *   * aviso piora, nunca volta e nunca repete: `normal` -> `em_risco` ->
 *     `atrasado`. Reavaliar o mesmo envio a cada 30 min nao gera mensagem nova.
 */
import { ehFaseFinal, type FaseCanonica } from "./carrierStatusCanonico.ts";
import { atrasoEmDiasUteis, diasUteisEntre } from "./diasUteis.ts";
import { DIAS_UTEIS_PARA_PARADO } from "./carrierRastreioSync.ts";

export type SituacaoPrazoCliente = "normal" | "em_risco" | "atrasado";

export interface EnvioParaPrazo {
  readonly statusNormalizado?: string | null;
  readonly ultimoEventoEm?: string | null;
  readonly entregueEm?: string | null;
  readonly canceladoEm?: string | null;
}

export interface DadosDoPrazo {
  readonly numeroEntrega?: string | null;
  readonly previsaoEntrega?: string | null;
  readonly transportadora?: string | null;
  readonly codigoRastreamento?: string | null;
}

const GRAU: Readonly<Record<SituacaoPrazoCliente, number>> = {
  normal: 0,
  em_risco: 1,
  atrasado: 2,
};

/** Peso da situacao, para comparar piora sem depender da ordem do texto. */
export function grauDaSituacao(situacao: SituacaoPrazoCliente): number {
  return GRAU[situacao];
}

/**
 * Decide se a situacao nova merece aviso. Primeira avaliacao de um envio sem
 * historico (`anterior = null`) so avisa quando ja ha problema: frete normal
 * nunca gera mensagem.
 */
export function deveEscalarPrazo(
  nova: SituacaoPrazoCliente,
  anterior: SituacaoPrazoCliente | null,
): boolean {
  if (nova === "normal") return false;
  return anterior === null || GRAU[nova] > GRAU[anterior];
}

function dataDe(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : data;
}

function hojeUtc(referencia: Date): Date {
  return new Date(
    Date.UTC(
      referencia.getUTCFullYear(),
      referencia.getUTCMonth(),
      referencia.getUTCDate(),
    ),
  );
}

/** Vence hoje ou no proximo dia util (fim de semana conta como o ultimo util). */
function venceHojeOuAmanha(previsao: string, agora: Date): boolean {
  const alvo = dataDe(previsao);
  if (!alvo) return false;
  return diasUteisEntre(hojeUtc(agora), hojeUtc(alvo)) <= 1;
}

export function situacaoDoPrazoCliente(
  envio: EnvioParaPrazo,
  previsaoEntrega: string | null | undefined,
  agora: Date | string = new Date(),
): SituacaoPrazoCliente | null {
  const fase = (envio.statusNormalizado ?? null) as FaseCanonica | null;
  if (ehFaseFinal(fase) || envio.entregueEm || envio.canceladoEm) return null;

  const referencia = typeof agora === "string" ? dataDe(agora) : agora;
  if (!referencia) return null;

  if (atrasoEmDiasUteis(previsaoEntrega, referencia) > 0) return "atrasado";

  const ultimo = dataDe(envio.ultimoEventoEm);
  if (ultimo && diasUteisEntre(ultimo, referencia) >= DIAS_UTEIS_PARA_PARADO) {
    return "em_risco";
  }

  if (previsaoEntrega && venceHojeOuAmanha(previsaoEntrega, referencia)) {
    return "em_risco";
  }

  return "normal";
}

/** Gatilho do aviso na trilha (`notificacoes_envio`). Um por estado. */
export function gatilhoDoPrazo(situacao: SituacaoPrazoCliente): string {
  return `prazo-${situacao.replace("_", "-")}`;
}

function dataCurta(iso: string | null | undefined): string {
  const data = dataDe(iso ?? null);
  if (!data) return "";
  return data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Domínio oficial de produção. O host antigo `loggi-flow-v2.vercel.app`
// aponta para um projeto Vercel que não existe mais e responde 503 — todo
// link enviado ao cliente caía em erro. Fonte: docs/agentes/deploy.md.
const URL_PUBLICA = "https://loggi.gift.app.br";

function linkDoRastreio(dados: DadosDoPrazo): string {
  const codigo = dados.codigoRastreamento?.trim();
  return codigo
    ? `${URL_PUBLICA}/rastrear?code=${encodeURIComponent(codigo)}`
    : `${URL_PUBLICA}/rastrear`;
}

/**
 * Mensagem ao cliente final. `em_risco` devolve `null` de proposito: avisar o
 * cliente de um risco que ainda pode nao virar atraso e alarme sem acao — ele
 * recebe o aviso quando o prazo realmente vence.
 */
export function mensagemDePrazoAoCliente(
  situacao: SituacaoPrazoCliente,
  dados: DadosDoPrazo,
): string | null {
  if (situacao !== "atrasado") return null;

  const numero = dados.numeroEntrega?.trim() || "seu pedido";
  const previsao = dataCurta(dados.previsaoEntrega);
  const linhas = [
    `📦 *Loggi Flow* — Aviso de atraso`,
    ``,
    `A entrega *${numero}* nao chegou na data prevista${previsao ? ` (${previsao})` : ""}.`,
  ];
  if (dados.transportadora?.trim()) {
    linhas.push(`A transportadora responsavel e *${dados.transportadora.trim()}*.`);
  }
  linhas.push(
    `Estamos acompanhando e avisamos assim que houver uma nova previsao.`,
    `Acompanhe: ${linkDoRastreio(dados)}`,
  );
  return linhas.join("\n");
}

/**
 * Mensagem aos colaboradores (canal interno, operado pelo WhatsApp da empresa
 * via Zapp Web V2). `em_risco` entra aqui porque a operacao pode agir antes de
 * o prazo vencer; o cliente nao.
 */
export function mensagemDePrazoAoInterno(
  situacao: SituacaoPrazoCliente,
  dados: DadosDoPrazo,
): string {
  const numero = dados.numeroEntrega?.trim() || "sem numero";
  const previsao = dataCurta(dados.previsaoEntrega);
  const titulo = situacao === "atrasado"
    ? "🚨 *Loggi Flow - Entrega atrasada*"
    : "⚠️ *Loggi Flow - Entrega em risco*";
  const linhas = [
    titulo,
    ``,
    `Entrega: *${numero}*`,
    `Previsao: *${previsao || "nao informada"}*`,
  ];
  if (dados.transportadora?.trim()) {
    linhas.push(`Transportadora: *${dados.transportadora.trim()}*`);
  }
  linhas.push(
    situacao === "atrasado"
      ? `O prazo venceu. Cliente avisado pelo WhatsApp; acionar a transportadora.`
      : `Prazo vence hoje/amanha ou o frete esta parado. Conferir com a transportadora.`,
    linkDoRastreio(dados),
  );
  return linhas.join("\n");
}
