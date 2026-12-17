// Etapa 172 — resumo diario da expedicao.
//
// A expedicao comeca o dia sem uma lista: entrega de hoje, atrasada, parada,
// com ocorrencia e coleta agendada ficam espalhadas em telas e so aparecem
// quando alguem pergunta. Este modulo monta o recorte a partir das linhas ja
// lidas (nenhuma consulta aqui) para que tanto o cron quanto a tela usem a
// mesma definicao do que e "atrasado" e do que e "parado".

/** Uma linha de `entregas` reduzida ao que o resumo precisa. */
export interface EntregaDoResumo {
  id: string;
  numero_entrega?: string | null;
  status?: string | null;
  previsao_entrega?: string | null;
  data_entrega_efetiva?: string | null;
  cliente?: { nome_fantasia?: string | null } | null;
  transportadora?: { nome_fantasia?: string | null } | null;
}

/** Uma linha de `coletas` reduzida ao que o resumo precisa. */
export interface ColetaDoResumo {
  id: string;
  status?: string | null;
  data_prevista_coleta?: string | null;
  transportadora?: { nome_fantasia?: string | null } | null;
  fornecedor?: { nome_fantasia?: string | null } | null;
}

/**
 * Dias sem nenhum evento para a entrega deixam de ser "em transito" e viram
 * "parada". Tres dias e o prazo que a operacao usa na mao; abaixo disso o
 * rastreio da transportadora ainda tem folga para atualizar.
 */
export const DIAS_PARA_CONSIDERAR_PARADA = 3;

const TERMINAIS = new Set(["entregue", "finalizado", "cancelado"]);

/**
 * `YYYY-MM-DD` no fuso de Sao Paulo — comparar datas por string evita o dia
 * "pular" em UTC.
 *
 * Offset fixo (-03:00) em vez de `toLocaleDateString` com `timeZone`: o runtime
 * de edge sobe com ICU reduzido, onde `timeZone` e ignorado e o "dia" sai em
 * UTC. O Brasil nao tem mais horario de verao desde 2019, entao o offset e
 * constante.
 */
const OFFSET_SAO_PAULO_MS = -3 * 60 * 60 * 1000;

export function diaBrasilia(instante: Date): string {
  return new Date(instante.getTime() + OFFSET_SAO_PAULO_MS).toISOString().slice(0, 10);
}

function mesmoDia(iso: string | null | undefined, dia: string): boolean {
  if (!iso) return false;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return false;
  return diaBrasilia(data) === dia;
}

function diasDesde(iso: string | null | undefined, agora: Date): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return Number.POSITIVE_INFINITY;
  return Math.floor((agora.getTime() - data.getTime()) / 86_400_000);
}

export interface ResumoExpedicao {
  dia: string;
  /** Previsao para hoje e ainda em aberto. */
  hoje: EntregaDoResumo[];
  /** Previsao vencida e ainda em aberto. */
  atrasadas: EntregaDoResumo[];
  /** Sem evento recente (`ultimo_evento_em`/previsao alem do limite). */
  paradas: EntregaDoResumo[];
  /** Status `ocorrencia` — alguem precisa agir. */
  excecoes: EntregaDoResumo[];
  /** Coletas com `data_prevista_coleta` no dia. */
  coletasDoDia: ColetaDoResumo[];
  resumo: {
    hoje: number;
    atrasadas: number;
    paradas: number;
    excecoes: number;
    coletasDoDia: number;
  };
}

/**
 * Separa as entregas abertas nas quatro listas do resumo. Uma entrega pode
 * aparecer em mais de uma (atrasada *e* excecao): sao perguntas diferentes da
 * expedicao, e esconder a segunda faria o time priorizar a errada.
 *
 * `ultimoEventoPorEntrega` vem do rastreio; entrega sem evento nenhum conta
 * como parada, porque nao ha sinal nenhum de que ela saiu do lugar.
 */
export function montarResumoExpedicao(
  entregas: EntregaDoResumo[],
  coletas: ColetaDoResumo[],
  agora: Date,
  ultimoEventoPorEntrega: Record<string, string | null> = {},
): ResumoExpedicao {
  const dia = diaBrasilia(agora);
  const hoje: EntregaDoResumo[] = [];
  const atrasadas: EntregaDoResumo[] = [];
  const paradas: EntregaDoResumo[] = [];
  const excecoes: EntregaDoResumo[] = [];

  for (const entrega of entregas) {
    const status = String(entrega.status ?? "");
    if (TERMINAIS.has(status)) continue;

    const previsao = entrega.previsao_entrega ? new Date(entrega.previsao_entrega) : null;
    const previsaoValida = previsao !== null && !Number.isNaN(previsao.getTime());

    if (previsaoValida) {
      if (mesmoDia(entrega.previsao_entrega, dia)) {
        hoje.push(entrega);
      } else if (previsao.getTime() < agora.getTime()) {
        atrasadas.push(entrega);
      }
    }

    const referencia = ultimoEventoPorEntrega[entrega.id] ?? entrega.previsao_entrega ?? null;
    if (diasDesde(referencia, agora) >= DIAS_PARA_CONSIDERAR_PARADA) {
      paradas.push(entrega);
    }

    if (status === "ocorrencia") {
      excecoes.push(entrega);
    }
  }

  const coletasDoDia = coletas.filter((coleta) => {
    if (coleta.status === "cancelada") return false;
    return mesmoDia(coleta.data_prevista_coleta, dia);
  });

  return {
    dia,
    hoje,
    atrasadas,
    paradas,
    excecoes,
    coletasDoDia,
    resumo: {
      hoje: hoje.length,
      atrasadas: atrasadas.length,
      paradas: paradas.length,
      excecoes: excecoes.length,
      coletasDoDia: coletasDoDia.length,
    },
  };
}

function nomeCliente(entrega: EntregaDoResumo): string {
  return entrega.cliente?.nome_fantasia || entrega.numero_entrega || entrega.id;
}

/** Linhas da mensagem (WhatsApp e corpo do e-mail) — vazio quando nao ha nada. */
export function linhasDaSecao(
  titulo: string,
  itens: EntregaDoResumo[],
  limite = 10,
): string[] {
  if (itens.length === 0) return [];
  const linhas = [`*${titulo}* (${itens.length})`];
  for (const item of itens.slice(0, limite)) {
    const transportadora = item.transportadora?.nome_fantasia
      ? ` · ${item.transportadora.nome_fantasia}`
      : "";
    linhas.push(`- ${nomeCliente(item)}${transportadora}`);
  }
  if (itens.length > limite) {
    linhas.push(`- ... e mais ${itens.length - limite}`);
  }
  return linhas;
}

/**
 * Texto pronto para WhatsApp. Devolve `null` quando o dia nao tem nada: uma
 * mensagem diaria dizendo "nenhum envio" so ensina a equipe a ignorar o aviso.
 */
export function mensagemDoResumo(resumo: ResumoExpedicao): string | null {
  const { hoje, atrasadas, paradas, excecoes, coletasDoDia } = resumo;
  if (
    hoje.length === 0 &&
    atrasadas.length === 0 &&
    paradas.length === 0 &&
    excecoes.length === 0 &&
    coletasDoDia.length === 0
  ) {
    return null;
  }

  const linhas: string[] = [`*Expedicao — ${resumo.dia}*`];
  if (hoje.length) linhas.push(`Entregas previstas para hoje: ${hoje.length}`);
  if (atrasadas.length) linhas.push(`Atrasadas: ${atrasadas.length}`);
  if (paradas.length) linhas.push(`Paradas (sem evento ha ${DIAS_PARA_CONSIDERAR_PARADA}+ dias): ${paradas.length}`);
  if (excecoes.length) linhas.push(`Com ocorrencia: ${excecoes.length}`);
  if (coletasDoDia.length) linhas.push(`Coletas do dia: ${coletasDoDia.length}`);

  linhas.push("");
  linhas.push(...linhasDaSecao("Atrasadas", atrasadas));
  if (atrasadas.length) linhas.push("");
  linhas.push(...linhasDaSecao("Com ocorrencia", excecoes));
  if (excecoes.length) linhas.push("");
  linhas.push(...linhasDaSecao("Paradas", paradas));
  if (paradas.length) linhas.push("");
  linhas.push(...linhasDaSecao("Hoje", hoje));

  return linhas.join("\n").trim();
}
