/**
 * Fase 6 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS:
 * 093 (ocorrencia automatica), 094 (fechar sozinho), 095 (acoes por tipo),
 * 102 (devolucao), 103 (indenizacao) e 105 (prazo de resposta do SAC).
 *
 * Antes deste modulo a fila de ocorrencias dependia de alguem abrir a tela e
 * digitar o que a transportadora ja havia contado por API: o evento de excecao
 * ficava so em `eventos_rastreio` e a operacao descobria o problema tarde. E
 * quando o frete voltava a andar, a ocorrencia antiga continuava "pendente"
 * para sempre, porque nada a fechava.
 *
 * Aqui fica a decisao pura (sem `Deno.*` e sem banco): classificar a excecao,
 * decidir abrir/fechar, montar o texto da ocorrencia e o pedido de reversa.
 * Quem grava e a edge `braspress-sync`.
 */
import type { FaseCanonica } from "./carrierStatusCanonico.ts";

/**
 * Os tipos canonicos de ocorrencia. Os seis primeiros sao os que a tela ja
 * oferecia no formulario manual; `devolucao` entra agora porque a etapa 102
 * precisa dela separada de `recusa` (a recusa gera devolucao, mas a devolucao
 * tambem acontece por outros motivos).
 */
export const TIPOS_DE_OCORRENCIA = [
  "atraso",
  "avaria",
  "extravio",
  "endereco_incorreto",
  "ausente",
  "recusa",
  "devolucao",
  "documentacao",
  "outros",
] as const;

export type TipoDeOcorrencia = (typeof TIPOS_DE_OCORRENCIA)[number];

/** Etapa 095: o proximo passo de cada tipo, em um clique. */
export type AcaoDaOcorrencia =
  | "reagendar_entrega"
  | "confirmar_endereco"
  | "abrir_devolucao"
  | "abrir_indenizacao"
  | "cobrar_transportadora"
  | "tratar_manual";

export interface PassoDaOcorrencia {
  readonly acao: AcaoDaOcorrencia;
  /** Texto do botao, no vocabulario do operador. */
  readonly rotulo: string;
  /** Por que esse e o proximo passo. */
  readonly motivo: string;
  /** Tela que executa a acao; `null` quando a acao e registro no proprio item. */
  readonly rota: string | null;
}

/** Etapa 095: o mapa tipo -> proximo passo, com o efeito de cada um. */
export const PASSO_POR_TIPO: Readonly<Record<TipoDeOcorrencia, PassoDaOcorrencia>> = {
  ausente: {
    acao: "reagendar_entrega",
    rotulo: "Reagendar entrega",
    motivo: "Destinatário ausente: a mesma carga volta a sair sem novo pedido.",
    rota: "/coletas",
  },
  endereco_incorreto: {
    acao: "confirmar_endereco",
    rotulo: "Confirmar endereço",
    motivo: "Endereço recusado pela transportadora: sem confirmação o frete não sai.",
    rota: "/clientes",
  },
  recusa: {
    acao: "abrir_devolucao",
    rotulo: "Abrir devolução",
    motivo: "Recusa de recebimento: a carga precisa voltar com rastreio próprio.",
    rota: "/logistica-reversa",
  },
  devolucao: {
    acao: "abrir_devolucao",
    rotulo: "Acompanhar devolução",
    motivo: "Carga em retorno: sem registro de reversa ninguém sabe onde ela está.",
    rota: "/logistica-reversa",
  },
  avaria: {
    acao: "abrir_indenizacao",
    rotulo: "Abrir indenização",
    motivo: "Dano na carga: o prazo da transportadora corre a partir de agora.",
    rota: "/ocorrencias",
  },
  extravio: {
    acao: "abrir_indenizacao",
    rotulo: "Abrir indenização",
    motivo: "Extravio: nenhum extravio pode ficar sem pedido de indenização.",
    rota: "/ocorrencias",
  },
  atraso: {
    acao: "cobrar_transportadora",
    rotulo: "Cobrar posição",
    motivo: "Frete fora do prazo cotado: a transportadora deve uma posição.",
    rota: "/rastreamento",
  },
  documentacao: {
    acao: "tratar_manual",
    rotulo: "Tratar documentação",
    motivo: "Pendência fiscal/documental: depende de conferência humana.",
    rota: "/entregas",
  },
  outros: {
    acao: "tratar_manual",
    rotulo: "Analisar ocorrência",
    motivo: "Exceção sem regra própria: precisa de leitura humana.",
    rota: "/ocorrencias",
  },
};

/** Tipo desconhecido (digitado a mao) tambem tem proximo passo. */
export function passoDaOcorrencia(tipo: string | null | undefined): PassoDaOcorrencia {
  const chave = (tipo ?? "").trim().toLowerCase() as TipoDeOcorrencia;
  return PASSO_POR_TIPO[chave] ?? PASSO_POR_TIPO.outros;
}

/** Tipos que nao podem esperar na fila (mesma marca que `criticidade.ts` le). */
export const TIPOS_CRITICOS: readonly TipoDeOcorrencia[] = [
  "extravio",
  "avaria",
  "devolucao",
];

export function ehTipoCritico(tipo: TipoDeOcorrencia): boolean {
  return TIPOS_CRITICOS.includes(tipo);
}

/**
 * Etapa 105: prazo de resposta do SAC por tipo, em horas. O relogio comeca na
 * abertura da ocorrencia (`created_at`, coluna que ja existe).
 */
export const PRAZO_RESPOSTA_HORAS: Readonly<Record<TipoDeOcorrencia, number>> = {
  atraso: 24,
  avaria: 48,
  extravio: 48,
  endereco_incorreto: 24,
  ausente: 24,
  recusa: 24,
  devolucao: 48,
  documentacao: 24,
  outros: 48,
};

export function prazoRespostaHoras(tipo: string | null | undefined): number {
  const chave = (tipo ?? "").trim().toLowerCase() as TipoDeOcorrencia;
  return PRAZO_RESPOSTA_HORAS[chave] ?? PRAZO_RESPOSTA_HORAS.outros;
}

/** Fases em que o frete esta com problema declarado. */
export const FASES_COM_EXCECAO: readonly FaseCanonica[] = [
  "ocorrencia",
  "extraviado",
  "devolvido",
];

export function ehFaseComExcecao(fase: FaseCanonica | null): boolean {
  return fase !== null && FASES_COM_EXCECAO.includes(fase);
}

function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Ordem importa: extravio antes de avaria (a descricao "avariado e extraviado"
 * e extravio), e devolucao depois de recusa (a recusa e a causa, a devolucao e
 * o destino da carga).
 */
const REGRAS_DE_CLASSIFICACAO: ReadonlyArray<{
  readonly tipo: TipoDeOcorrencia;
  readonly termos: readonly string[];
}> = [
  { tipo: "extravio", termos: ["extravi", "lost", "nao localiz", "nao encontrad"] },
  { tipo: "avaria", termos: ["avaria", "danific", "damaged", "quebrad", "violad"] },
  { tipo: "recusa", termos: ["recus", "refused", "nao aceitou", "rejeit"] },
  { tipo: "devolucao", termos: ["devolv", "return", "retorno", "estorno"] },
  { tipo: "ausente", termos: ["ausente", "closed", "fechad", "nao atendeu", "sem contato"] },
  {
    tipo: "endereco_incorreto",
    termos: ["endereco", "address", "cep", "numero nao existe", "insuficiente"],
  },
  { tipo: "documentacao", termos: ["document", "fiscal", "nota fiscal", "nf-e", "nfe", "declarac"] },
  { tipo: "atraso", termos: ["atras", "delay", "fora do prazo", "nao entregue no prazo"] },
];

export interface ExcecaoObservada {
  /** Fase canonica do evento que trouxe a excecao. */
  readonly fase: FaseCanonica | null;
  /** Texto que a transportadora mandou ("destinatario ausente", "avaria", ...). */
  readonly descricao: string | null;
  /** Codigo normalizado do evento, quando a transportadora tem um. */
  readonly codigoNormalizado?: string | null;
}

export interface ClassificacaoDaExcecao {
  readonly tipo: TipoDeOcorrencia;
  readonly critica: boolean;
  readonly fonte: "fase" | "descricao";
}

/**
 * Etapa 093: transforma o evento de excecao no tipo de ocorrencia da fila.
 * Devolve `null` quando o evento nao e excecao (frete andando normalmente).
 */
export function classificarExcecao(
  excecao: ExcecaoObservada,
): ClassificacaoDaExcecao | null {
  // A fase final de problema manda mais que a descricao: `extraviado` e
  // `devolvido` ja dizem o tipo, sem depender do texto do evento.
  if (excecao.fase === "extraviado") {
    return { tipo: "extravio", critica: true, fonte: "fase" };
  }
  if (excecao.fase === "devolvido") {
    return { tipo: "devolucao", critica: true, fonte: "fase" };
  }
  if (excecao.fase !== "ocorrencia") return null;

  const texto = semAcento(
    `${excecao.codigoNormalizado ?? ""} ${excecao.descricao ?? ""}`.trim(),
  );
  for (const regra of REGRAS_DE_CLASSIFICACAO) {
    if (regra.termos.some((termo) => texto.includes(termo))) {
      return { tipo: regra.tipo, critica: ehTipoCritico(regra.tipo), fonte: "descricao" };
    }
  }
  // Fase de ocorrencia sem palavra conhecida: entra na fila como `outros`, em
  // vez de virar evento invisivel.
  return { tipo: "outros", critica: false, fonte: "fase" };
}

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function dataLegivel(instante: Date): string {
  return FORMATO_DATA.format(instante);
}

function somarHoras(base: Date, horas: number): Date {
  return new Date(base.getTime() + horas * 60 * 60 * 1000);
}

/** Etapa 103: valor da NF em reais, no formato que o operador le. */
export function valorEmReais(valor: number | null | undefined): string | null {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) return null;
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export interface EntradaDaOcorrenciaAutomatica {
  readonly entregaId: string;
  readonly classificacao: ClassificacaoDaExcecao;
  readonly descricaoDoEvento: string | null;
  readonly fase: FaseCanonica | null;
  readonly transportadora: string;
  /** Valor declarado da NF, base do pedido de indenizacao (etapa 103). */
  readonly valorNf?: number | null;
  /** Momento da abertura; default = agora. */
  readonly agora?: Date;
}

export interface OcorrenciaParaGravar {
  readonly entrega_id: string;
  readonly tipo_ocorrencia: TipoDeOcorrencia;
  readonly descricao: string;
  readonly acao_tomada: string;
  readonly resolvida: false;
}

/**
 * Etapa 093: o registro que a fila passa a mostrar, com tipo, prazo e o
 * proximo passo escritos no texto (nao existe coluna de prazo sem DDL).
 */
export function montarOcorrenciaAutomatica(
  entrada: EntradaDaOcorrenciaAutomatica,
): OcorrenciaParaGravar {
  const agora = entrada.agora ?? new Date();
  const horas = prazoRespostaHoras(entrada.classificacao.tipo);
  const prazo = somarHoras(agora, horas);
  const passo = passoDaOcorrencia(entrada.classificacao.tipo);
  const relato =
    (entrada.descricaoDoEvento ?? "").trim() || "Sem descrição enviada pela transportadora";

  const descricao = [
    `${entrada.transportadora} informou exceção em ${dataLegivel(agora)}: "${relato}".`,
    `Prazo de resposta do SAC: ${horas}h (até ${dataLegivel(prazo)}).`,
  ].join(" ");

  const partes = [
    entrada.classificacao.critica ? "ALERTA CRÍTICO" : null,
    `Origem: automática (${entrada.fase ?? "evento"})`,
    `Próximo passo: ${passo.rotulo} - ${passo.motivo}`,
  ].filter((parte): parte is string => parte !== null);

  const indenizacao = montarProtocoloDeIndenizacao({
    tipo: entrada.classificacao.tipo,
    valorNf: entrada.valorNf ?? null,
    agora,
  });
  if (indenizacao) partes.push(indenizacao);

  return {
    entrega_id: entrada.entregaId,
    tipo_ocorrencia: entrada.classificacao.tipo,
    descricao,
    acao_tomada: partes.join(" | "),
    resolvida: false,
  };
}

/**
 * Etapa 103: nenhum extravio ou avaria fica sem pedido. O texto e o proprio
 * processo (protocolo, valor da NF e prazo de 30 dias), porque criar tabela de
 * indenizacao exige DDL e a fila de ocorrencias ja e o lugar onde a operacao
 * procura o que fazer.
 */
export const DIAS_PARA_INDENIZACAO = 30;

export function montarProtocoloDeIndenizacao(entrada: {
  readonly tipo: TipoDeOcorrencia;
  readonly valorNf: number | null;
  readonly agora?: Date;
}): string | null {
  if (entrada.tipo !== "extravio" && entrada.tipo !== "avaria") return null;
  const agora = entrada.agora ?? new Date();
  const prazo = new Date(agora.getTime() + DIAS_PARA_INDENIZACAO * 24 * 60 * 60 * 1000);
  const valor = valorEmReais(entrada.valorNf);
  const base = valor
    ? `Pedido de indenização aberto (valor da NF: ${valor})`
    : "Pedido de indenização aberto (valor da NF não informado - confirmar antes de protocolar)";
  return `${base} | Prazo da transportadora: ${DIAS_PARA_INDENIZACAO} dias (até ${dataLegivel(prazo)})`;
}

/** Etapa 094: o frete voltou a andar? */
export function deveFecharOcorrencias(fase: FaseCanonica | null): boolean {
  if (fase === null) return false;
  return !ehFaseComExcecao(fase);
}

/**
 * Etapa 094: texto gravado em `acao_tomada` quando a ocorrencia fecha sozinha.
 * O prefixo `FECHADA AUTOMATICAMENTE` e o que a tela usa para explicar por que
 * o item saiu da fila sem ninguem tocar nele.
 */
export const MARCA_FECHAMENTO = "FECHADA AUTOMATICAMENTE";

export function motivoDoFechamento(fase: FaseCanonica | null): string {
  return `${MARCA_FECHAMENTO}: o frete voltou a andar (${fase ?? "fase desconhecida"}).`;
}

export interface ReversaParaGravar {
  readonly entrega_id: string;
  readonly cliente_id: string | null;
  readonly motivo: string;
  readonly descricao_detalhada: string;
  readonly status: "pendente";
  readonly prioridade: "normal" | "alta";
}

/**
 * Etapa 102: recusa ou devolucao abrem `logistica_reversa` na hora. Sem isso a
 * carga voltava sem registro e a reversa dependia de alguem notar na trilha.
 */
export function montarPedidoDeReversa(entrada: {
  readonly entregaId: string;
  readonly clienteId?: string | null;
  readonly tipo: TipoDeOcorrencia;
  readonly descricaoDoEvento: string | null;
  readonly agora?: Date;
}): ReversaParaGravar | null {
  if (entrada.tipo !== "recusa" && entrada.tipo !== "devolucao") return null;
  const agora = entrada.agora ?? new Date();
  const relato =
    (entrada.descricaoDoEvento ?? "").trim() || "Recusa reportada pela transportadora";
  const motivo = entrada.tipo === "recusa" ? "recusa" : "devolucao";
  return {
    entrega_id: entrada.entregaId,
    cliente_id: entrada.clienteId ?? null,
    motivo,
    descricao_detalhada: [
      `Aberta automaticamente em ${dataLegivel(agora)}.`,
      `Relato da transportadora: "${relato}".`,
    ].join(" "),
    status: "pendente",
    prioridade: entrada.tipo === "recusa" ? "alta" : "normal",
  };
}

export type SituacaoDoSac =
  | "aberta_no_prazo"
  | "aberta_vencida"
  | "respondida_no_prazo"
  | "respondida_fora_do_prazo";

export interface PosicaoDoSac {
  readonly situacao: SituacaoDoSac;
  readonly horasAbertas: number;
  readonly prazoEm: string;
  readonly vencida: boolean;
}

/**
 * Etapa 105: cronometro do SAC por ocorrencia. Aceita qualquer tipo, inclusive
 * os digitados a mao, e nao depende de coluna nova: usa `created_at` e
 * `data_resolucao`, que existem desde a primeira versao da tabela.
 */
export function posicaoDoSac(entrada: {
  readonly tipo: string | null | undefined;
  readonly criadaEm: string;
  readonly resolvidaEm?: string | null;
  readonly agora?: Date;
}): PosicaoDoSac | null {
  const criadaMs = Date.parse(entrada.criadaEm);
  if (!Number.isFinite(criadaMs)) return null;
  const agora = entrada.agora ?? new Date();
  const resolvidaMs = entrada.resolvidaEm ? Date.parse(entrada.resolvidaEm) : Number.NaN;
  const horas = prazoRespostaHoras(entrada.tipo);
  const prazoMs = criadaMs + horas * 60 * 60 * 1000;
  const fimMs = Number.isFinite(resolvidaMs) ? resolvidaMs : agora.getTime();
  const horasAbertas = (fimMs - criadaMs) / (60 * 60 * 1000);

  if (Number.isFinite(resolvidaMs)) {
    return {
      situacao: fimMs <= prazoMs ? "respondida_no_prazo" : "respondida_fora_do_prazo",
      horasAbertas,
      prazoEm: new Date(prazoMs).toISOString(),
      vencida: fimMs > prazoMs,
    };
  }

  const vencida = agora.getTime() > prazoMs;
  return {
    situacao: vencida ? "aberta_vencida" : "aberta_no_prazo",
    horasAbertas,
    prazoEm: new Date(prazoMs).toISOString(),
    vencida,
  };
}
