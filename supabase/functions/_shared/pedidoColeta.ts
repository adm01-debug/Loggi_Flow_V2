/**
 * Etapas 108, 110 e 112 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS:
 * pedido de coleta pronto, agrupamento do dia e deteccao de coleta nao feita.
 *
 * A Braspress nao tem API de coleta (etapa 107 pendente de resposta), entao o
 * pedido sai como texto pelo canal que o operador usar. Modulo puro: nada aqui
 * envia mensagem nem le banco.
 */
import { EMPRESA_PADRAO } from "./contatoSac.ts";

export interface DadosDoPedidoDeColeta {
  readonly numeroColeta: string;
  readonly transportadora?: string | null;
  readonly remetente?: string | null;
  readonly enderecoColeta: string;
  readonly contatoColeta?: string | null;
  readonly volumes?: number | null;
  readonly pesoKg?: number | null;
  readonly pesoCubadoKg?: number | null;
  readonly nfs?: readonly string[] | null;
  readonly dataPrevista?: string | null;
  readonly janela?: string | null;
  readonly observacoes?: string | null;
  readonly empresa?: string;
}

export interface PedidoDeColetaTexto {
  readonly assunto: string;
  readonly corpo: string;
}

export interface ColetaParaAgrupar {
  readonly numeroColeta: string;
  readonly transportadora?: string | null;
  readonly remetente?: string | null;
  readonly enderecoColeta: string;
  readonly contatoColeta?: string | null;
  readonly volumes?: number | null;
  readonly pesoKg?: number | null;
  readonly pesoCubadoKg?: number | null;
  readonly nfs?: readonly string[] | null;
  readonly dataPrevista?: string | null;
  readonly janela?: string | null;
}

export interface PedidoAgrupado {
  /** `AAAA-MM-DD|transportadora` — chave do agrupamento. */
  readonly chave: string;
  readonly data: string | null;
  readonly transportadora: string | null;
  readonly coletas: readonly string[];
  readonly volumes: number;
  readonly pesoKg: number;
  readonly nfs: readonly string[];
  readonly texto: PedidoDeColetaTexto;
}

function diaLocal(iso: string): string | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(ms),
  );
}

function dataBr(iso: string | null | undefined): string {
  if (!iso) return "a combinar";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "a combinar";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(ms));
}

function listaDeNfs(nfs: readonly string[] | null | undefined): string {
  const limpas = (nfs ?? []).map((n) => n.trim()).filter(Boolean);
  return limpas.length ? limpas.join(", ") : "-";
}

/** Etapa 108: pedido de coleta completo, sem o operador digitar nada. */
export function montarPedidoDeColeta(
  d: DadosDoPedidoDeColeta,
): PedidoDeColetaTexto {
  const empresa = d.empresa?.trim() || EMPRESA_PADRAO;
  const transportadora = d.transportadora?.trim() || "transportadora";
  const assunto = `Solicitação de coleta ${d.numeroColeta} - ${dataBr(d.dataPrevista)}`;
  const linhas = [
    `Olá, solicitamos coleta na ${transportadora}.`,
    "",
    `Coleta: ${d.numeroColeta}`,
    `Data desejada: ${dataBr(d.dataPrevista)}`,
    `Janela: ${d.janela?.trim() || "a combinar"}`,
    "",
    `Remetente: ${d.remetente?.trim() || empresa}`,
    `Endereço: ${d.enderecoColeta.trim()}`,
    `Contato no local: ${d.contatoColeta?.trim() || "-"}`,
    "",
    `Volumes: ${d.volumes ?? "-"}`,
    `Peso: ${d.pesoKg !== null && d.pesoKg !== undefined ? `${d.pesoKg.toLocaleString("pt-BR")} kg` : "-"}`,
    `Peso cubado: ${
      d.pesoCubadoKg !== null && d.pesoCubadoKg !== undefined
        ? `${d.pesoCubadoKg.toLocaleString("pt-BR")} kg`
        : "-"
    }`,
    `NF(s): ${listaDeNfs(d.nfs)}`,
  ];
  if (d.observacoes?.trim()) linhas.push("", `Observações: ${d.observacoes.trim()}`);
  linhas.push(
    "",
    "Pedimos a confirmação da coleta com o numero de protocolo e a previsao de chegada.",
    "",
    "Atenciosamente,",
    `Operação Logística - ${empresa}`,
  );
  return { assunto, corpo: linhas.join("\n") };
}

/**
 * Etapa 110: junta os pedidos do mesmo dia na mesma transportadora numa
 * solicitacao so. Coleta sem data fica em chave propria (`sem-data`), para nao
 * ser misturada com um dia fechado.
 */
export function agruparPedidosDoDia(
  pedidos: readonly ColetaParaAgrupar[],
): PedidoAgrupado[] {
  const grupos = new Map<string, ColetaParaAgrupar[]>();
  for (const p of pedidos) {
    const data = p.dataPrevista ? diaLocal(p.dataPrevista) : null;
    const chave = `${data ?? "sem-data"}|${(p.transportadora ?? "").trim().toLowerCase()}`;
    const atual = grupos.get(chave);
    if (atual) atual.push(p);
    else grupos.set(chave, [p]);
  }

  const saida: PedidoAgrupado[] = [];
  for (const [chave, coletas] of grupos) {
    const data = chave.startsWith("sem-data") ? null : chave.split("|")[0];
    const transportadora = coletas[0].transportadora ?? null;
    const volumes = coletas.reduce((s, c) => s + (c.volumes ?? 0), 0);
    const pesoKg = coletas.reduce((s, c) => s + (c.pesoKg ?? 0), 0);
    const pesoCubadoKg = coletas.reduce((s, c) => s + (c.pesoCubadoKg ?? 0), 0);
    const nfs = coletas.flatMap((c) => (c.nfs ?? []).map((n) => n.trim())).filter(Boolean);
    const enderecos = coletas.map((c) => c.enderecoColeta.trim()).filter(Boolean);
    const enderecoColeta = enderecos.join(" / ");
    const janelas = coletas.map((c) => c.janela?.trim() ?? "").filter(Boolean);
    const texto = montarPedidoDeColeta({
      numeroColeta: coletas.map((c) => c.numeroColeta).join(", "),
      transportadora,
      remetente: coletas[0].remetente ?? null,
      enderecoColeta,
      contatoColeta: coletas[0].contatoColeta ?? null,
      volumes,
      pesoKg,
      pesoCubadoKg: pesoCubadoKg || null,
      nfs,
      dataPrevista: data ? `${data}T12:00:00.000Z` : null,
      janela: janelas[0] ?? null,
    });
    saida.push({
      chave,
      data,
      transportadora,
      coletas: coletas.map((c) => c.numeroColeta),
      volumes,
      pesoKg,
      nfs,
      texto,
    });
  }
  return saida.sort((a, b) => (a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : 0));
}

const STATUS_COM_COLETA_CONFIRMADA = new Set([
  "chegou_expedicao",
  "conferencia_ok",
  "divergencia",
  "finalizada",
]);

/**
 * Etapa 112: sinaliza coleta que nao aconteceu ate o fim do dia previsto. A
 * comparacao e no fuso de Sao Paulo — o operador fecha o dia pelo relogio dele.
 */
export function coletaNaoFeita(entrada: {
  readonly status: string | null | undefined;
  readonly dataPrevista?: string | null;
  readonly agora?: Date;
}): { readonly alerta: boolean; readonly motivo: string } {
  const status = (entrada.status ?? "").trim().toLowerCase();
  if (STATUS_COM_COLETA_CONFIRMADA.has(status)) {
    return { alerta: false, motivo: "Coleta confirmada pela transportadora." };
  }
  if (!entrada.dataPrevista) {
    return { alerta: false, motivo: "Coleta sem data prevista." };
  }
  const ms = Date.parse(entrada.dataPrevista);
  if (!Number.isFinite(ms)) {
    return { alerta: false, motivo: "Data prevista inválida." };
  }
  const agora = entrada.agora ?? new Date();
  const formato = new Intl.DateTimeFormat("fr-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const diaPrevisto = formato.format(new Date(ms));
  const diaHoje = formato.format(agora);
  if (diaHoje <= diaPrevisto) {
    return { alerta: false, motivo: "Ainda dentro do dia previsto." };
  }
  return {
    alerta: true,
    motivo: `Nenhum evento de coleta registrado para ${dataBr(entrada.dataPrevista)}.`,
  };
}
