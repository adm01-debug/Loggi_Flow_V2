/**
 * Fase 8 do plano Braspress (etapas 117 a 121): a fatura da transportadora
 * existe em `faturas_transportadora`/`itens_fatura` desde a migration
 * `20261207220000`, mas nunca teve tela nem regra de conferencia. Aqui mora a
 * regra pura — cotado x cobrado, vencimento e texto de contestacao — sem
 * Supabase, para rodar em vitest e ser reusada pela edge function no futuro.
 */

/**
 * Diferenca de ate um real e arredondamento de cotacao, nao divergencia. Acima
 * disso a operacao precisa olhar: e o unico sinal que justifica contestar.
 */
export const TOLERANCIA_DIVERGENCIA = 1;

/**
 * Ate um quilo a mais e arredondamento de balanca ou de faixa da tabela, nao
 * divergencia.
 */
export const TOLERANCIA_PESO_KG = 1;

export type StatusFatura =
  | "recebida"
  | "em_conferencia"
  | "conciliada"
  | "contestada"
  | "paga"
  | "cancelada";

export const STATUS_FATURA: StatusFatura[] = [
  "recebida",
  "em_conferencia",
  "conciliada",
  "contestada",
  "paga",
  "cancelada",
];

export const ROTULO_STATUS_FATURA: Record<StatusFatura, string> = {
  recebida: "Recebida",
  em_conferencia: "Em conferencia",
  conciliada: "Conciliada",
  contestada: "Contestada",
  paga: "Paga",
  cancelada: "Cancelada",
};

export type StatusItem =
  "pendente" | "conciliado" | "divergente" | "contestado" | "aceito";

export interface ItemConferencia {
  valor_cobrado: number;
  valor_cotado?: number | null;
  status?: StatusItem | string | null;
  peso_cobrado_kg?: number | null;
  peso_conhecido_kg?: number | null;
}

export interface ConferenciaDoItem {
  status: StatusItem;
  diferenca: number;
  motivo: string | null;
}

export interface ResumoConferencia {
  total: number;
  cotados: number;
  semCotacao: number;
  conciliados: number;
  divergentes: number;
  aceitos: number;
  contestados: number;
  /** CT-es com peso cobrado acima do conhecido, qualquer que seja o status. */
  pesoAcima: number;
  totalCobrado: number;
  totalCotado: number;
  diferencaTotal: number;
}

const numero = (valor: number | null | undefined) =>
  typeof valor === "number" && Number.isFinite(valor) ? valor : 0;

/**
 * A transportadora cobra o maior entre o peso real e o cubado, entao a
 * referencia da entrega e o maior dos dois. Sem nenhum, nao ha o que comparar.
 */
export function pesoConhecido(
  pesoKg?: number | null,
  pesoCubadoKg?: number | null,
): number | null {
  const maior = Math.max(numero(pesoKg), numero(pesoCubadoKg));
  return maior > 0 ? maior : null;
}

/** Quilos cobrados alem do conhecido, quando passam da tolerancia. */
export function excessoDePeso(
  item: Pick<ItemConferencia, "peso_cobrado_kg" | "peso_conhecido_kg">,
): number | null {
  const conhecido = item.peso_conhecido_kg;
  if (!conhecido) return null;
  // Arredonda no grama: 2,2 - 1,2 em ponto flutuante passa de 1.
  const excesso =
    Math.round((numero(item.peso_cobrado_kg) - conhecido) * 1000) / 1000;
  return excesso > TOLERANCIA_PESO_KG ? excesso : null;
}

const MOTIVO_PESO = "peso cobrado acima do conhecido";

/**
 * Status manual vence a regra: quem aceitou ou contestou um item nao quer que a
 * proxima conferencia o reclassifique sozinha.
 */
export function classificarItem(
  item: ItemConferencia,
  tolerancia: number = TOLERANCIA_DIVERGENCIA,
): ConferenciaDoItem {
  const cobrado = numero(item.valor_cobrado);
  const manual = item.status;

  if (manual === "aceito" || manual === "contestado") {
    const cotado = item.valor_cotado;
    return {
      status: manual,
      diferenca:
        typeof cotado === "number" && Number.isFinite(cotado)
          ? cobrado - cotado
          : 0,
      motivo: null,
    };
  }

  const pesoAcima = excessoDePeso(item) !== null;

  if (item.valor_cotado === null || item.valor_cotado === undefined) {
    return {
      status: pesoAcima ? "divergente" : "pendente",
      diferenca: 0,
      motivo: pesoAcima ? MOTIVO_PESO : "sem cotacao vinculada",
    };
  }

  const diferenca = cobrado - numero(item.valor_cotado);
  const motivos: string[] = [];
  if (Math.abs(diferenca) > tolerancia) {
    motivos.push(
      diferenca > 0 ? "cobrado acima do cotado" : "cobrado abaixo do cotado",
    );
  }
  if (pesoAcima) motivos.push(MOTIVO_PESO);

  if (motivos.length === 0) {
    return { status: "conciliado", diferenca, motivo: null };
  }
  return { status: "divergente", diferenca, motivo: motivos.join("; ") };
}

export function resumoDaConferencia(
  itens: ItemConferencia[],
): ResumoConferencia {
  const resumo: ResumoConferencia = {
    total: itens.length,
    cotados: 0,
    semCotacao: 0,
    conciliados: 0,
    divergentes: 0,
    aceitos: 0,
    contestados: 0,
    pesoAcima: 0,
    totalCobrado: 0,
    totalCotado: 0,
    diferencaTotal: 0,
  };

  for (const item of itens) {
    const conferido = classificarItem(item);
    resumo.totalCobrado += numero(item.valor_cobrado);
    resumo.totalCotado += numero(item.valor_cotado);
    resumo.diferencaTotal += conferido.diferenca;
    if (excessoDePeso(item) !== null) resumo.pesoAcima += 1;

    if (item.valor_cotado === null || item.valor_cotado === undefined) {
      resumo.semCotacao += 1;
    } else {
      resumo.cotados += 1;
    }

    switch (conferido.status) {
      case "conciliado":
        resumo.conciliados += 1;
        break;
      case "divergente":
        resumo.divergentes += 1;
        break;
      case "aceito":
        resumo.aceitos += 1;
        break;
      case "contestado":
        resumo.contestados += 1;
        break;
    }
  }

  return resumo;
}

export type NivelVencimento =
  | "encerrada"
  | "sem_vencimento"
  | "vencida"
  | "vence_hoje"
  | "proxima"
  | "futura";

export interface AlertaDeVencimento {
  nivel: NivelVencimento;
  /** Dias em atraso (positivo) ou para vencer (negativo). */
  dias: number;
}

const DIA_MS = 24 * 60 * 60 * 1000;

const diaDeHoje = (hoje?: Date | string): string => {
  if (typeof hoje === "string" && /^\d{4}-\d{2}-\d{2}/.test(hoje)) {
    return hoje.slice(0, 10);
  }
  const data = hoje instanceof Date ? hoje : new Date();
  // Data local: vencimento e cobrado no calendario da operacao, nao em UTC.
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
};

/**
 * Etapa 124: o alerta de vencimento e o que faz alguem agir antes do boleto
 * vencer. Fatura paga ou cancelada nao alerta nunca.
 */
export function alertaDeVencimento(
  fatura: { vencimento?: string | null; status?: string | null },
  hoje?: Date | string,
): AlertaDeVencimento {
  if (fatura.status === "paga" || fatura.status === "cancelada") {
    return { nivel: "encerrada", dias: 0 };
  }
  const vencimento = fatura.vencimento
    ? String(fatura.vencimento).slice(0, 10)
    : null;
  if (!vencimento || !/^\d{4}-\d{2}-\d{2}$/.test(vencimento)) {
    return { nivel: "sem_vencimento", dias: 0 };
  }

  const referencia = Date.parse(diaDeHoje(hoje) + "T00:00:00Z");
  const alvo = Date.parse(vencimento + "T00:00:00Z");
  const dias = Math.round((alvo - referencia) / DIA_MS);

  if (dias < 0) return { nivel: "vencida", dias: -dias };
  if (dias === 0) return { nivel: "vence_hoje", dias: 0 };
  if (dias <= 7) return { nivel: "proxima", dias };
  return { nivel: "futura", dias };
}

export interface ItemParaContestacao {
  numero_cte?: string | null;
  chave_cte?: string | null;
  chave_nfe?: string | null;
  valor_cobrado: number;
  valor_cotado?: number | null;
  motivo?: string | null;
  peso_cobrado_kg?: number | null;
  peso_conhecido_kg?: number | null;
}

export interface DadosContestacao {
  numero: string;
  transportadora: string;
  emissao?: string | null;
  vencimento?: string | null;
  itens: ItemParaContestacao[];
  remetente?: string;
  prazoRespostaDias?: number;
}

export interface EmailDeContestacao {
  assunto: string;
  corpo: string;
}

const reais = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const quilos = (valor: number) =>
  `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg`;

const dataBr = (iso?: string | null) => {
  if (!iso) return "-";
  const partes = String(iso).slice(0, 10).split("-");
  if (partes.length !== 3) return String(iso);
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
};

export const PRAZO_RESPOSTA_CONTESTACAO_DIAS = 5;

/**
 * Etapa 120: texto de contestacao pronto para o e-mail, com o CT-e, o cotado e
 * o cobrado lado a lado — a transportadora precisa desses tres para revisar.
 */
export function montarEmailDeContestacao(
  dados: DadosContestacao,
): EmailDeContestacao {
  const itens = dados.itens.filter(
    (item) => classificarItem(item).status === "divergente",
  );
  const diferenca = itens.reduce(
    (soma, item) => soma + classificarItem(item).diferenca,
    0,
  );
  const prazo = dados.prazoRespostaDias ?? PRAZO_RESPOSTA_CONTESTACAO_DIAS;

  const linhas = itens.map((item) => {
    const identificacao =
      item.numero_cte ||
      item.chave_cte ||
      item.chave_nfe ||
      "sem identificacao";
    const cotado =
      item.valor_cotado === null || item.valor_cotado === undefined
        ? "sem cotacao"
        : reais(item.valor_cotado);
    const motivo = item.motivo ? ` (${item.motivo})` : "";
    const peso =
      excessoDePeso(item) === null
        ? ""
        : ` | peso cobrado ${quilos(numero(item.peso_cobrado_kg))} | peso conhecido ${quilos(numero(item.peso_conhecido_kg))}`;
    return `- CT-e ${identificacao}: cobrado ${reais(item.valor_cobrado)} | cotado ${cotado} | diferenca ${reais(classificarItem(item).diferenca)}${peso}${motivo}`;
  });
  const oQueDiverge = itens.some((item) => excessoDePeso(item) !== null)
    ? "divergencia de valor ou de peso cobrado"
    : "valor cobrado diferente do frete cotado";

  const assunto =
    itens.length === 0
      ? `Fatura ${dados.numero} - conferencia de frete`
      : `Contestacao da fatura ${dados.numero} - ${itens.length} CT-e(s) divergente(s)`;

  const corpo = [
    `Para ${dados.transportadora},`,
    "",
    `Estamos conferindo a fatura ${dados.numero}` +
      (dados.emissao ? `, emitida em ${dataBr(dados.emissao)}` : "") +
      (dados.vencimento
        ? `, com vencimento em ${dataBr(dados.vencimento)}`
        : "") +
      ".",
    "",
    itens.length === 0
      ? "Nenhum CT-e desta fatura apresenta diferenca acima da tolerancia de conferencia."
      : `Identificamos ${itens.length} CT-e(s) com ${oQueDiverge}:`,
    ...(itens.length === 0
      ? []
      : ["", ...linhas, "", `Diferenca total: ${reais(diferenca)}.`]),
    "",
    `Pedimos a revisao dos itens acima e a resposta em ate ${prazo} dias uteis, com a fatura corrigida ou a justificativa do valor cobrado.`,
    "",
    "A fatura permanece em conferencia ate a resposta.",
    "",
    dados.remetente ? dados.remetente : "Setor de logistica",
  ].join("\n");

  return { assunto, corpo };
}

export * from "./planilhaImport";
