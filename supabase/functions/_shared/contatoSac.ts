/**
 * Etapas 096, 097 e 104 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS:
 * texto pronto de e-mail para o SAC (NF, CT-e e pedido), pedido de comprovante
 * de entrega e mensagem de WhatsApp operacional.
 *
 * Tudo aqui e puro (sem rede): a tela monta o texto e o operador envia pelo
 * canal dele. Nenhum contato fica chumbado no codigo — a etapa 012 (guardar
 * contatos em `transportadoras`) ainda nao tem coluna, entao o destinatario e
 * informado na hora do envio.
 */
import { passoDaOcorrencia, prazoRespostaHoras } from "./ocorrenciasAutomaticas.ts";

export const EMPRESA_PADRAO = "Promo Brindes";

export interface DadosDeContato {
  readonly tipoOcorrencia: string;
  readonly descricao?: string | null;
  readonly abertaEm: string;
  readonly numeroEntrega?: string | null;
  readonly nfRemessa?: string | null;
  readonly chaveNfe?: string | null;
  readonly codigoRastreamento?: string | null;
  readonly enderecoEntrega?: string | null;
  readonly volumes?: number | null;
  readonly pesoKg?: number | null;
  readonly valorNf?: number | null;
  readonly empresa?: string;
  readonly agora?: Date;
}

export interface TextoParaEnvio {
  readonly assunto: string;
  readonly corpo: string;
}

function dataHora(iso: string, agora: Date): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "-";
  void agora;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(ms));
}

function moeda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return "-";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function identificacaoDoFrete(d: DadosDeContato): string[] {
  const linhas: string[] = [];
  linhas.push(`Pedido/entrega: ${d.numeroEntrega?.trim() || "-"}`);
  linhas.push(`NF: ${d.nfRemessa?.trim() || "-"}`);
  if (d.chaveNfe?.trim()) linhas.push(`Chave NF-e: ${d.chaveNfe.trim()}`);
  linhas.push(`CT-e/rastreio: ${d.codigoRastreamento?.trim() || "-"}`);
  if (d.enderecoEntrega?.trim()) linhas.push(`Endereço de entrega: ${d.enderecoEntrega.trim()}`);
  if (d.volumes) linhas.push(`Volumes: ${d.volumes}`);
  if (d.pesoKg) linhas.push(`Peso: ${d.pesoKg.toLocaleString("pt-BR")} kg`);
  if (d.valorNf !== null && d.valorNf !== undefined) linhas.push(`Valor da NF: ${moeda(d.valorNf)}`);
  return linhas;
}

function relatoDaOcorrencia(d: DadosDeContato): string[] {
  const passo = passoDaOcorrencia(d.tipoOcorrencia);
  const linhas = [
    `Ocorrência: ${d.tipoOcorrencia.replace(/_/g, " ")}`,
    `Aberta em: ${dataHora(d.abertaEm, d.agora ?? new Date())}`,
  ];
  if (d.descricao?.trim()) linhas.push(`Descrição registrada: ${d.descricao.trim()}`);
  linhas.push(`Ação esperada: ${passo.rotulo} (${passo.motivo})`);
  linhas.push(
    `Prazo de resposta solicitado: ${prazoRespostaHoras(d.tipoOcorrencia)}h a contar da abertura`,
  );
  return linhas;
}

/** Etapa 096: e-mail de abertura de chamado no SAC, com NF, CT-e e pedido. */
export function montarEmailSac(d: DadosDeContato): TextoParaEnvio {
  const empresa = d.empresa?.trim() || EMPRESA_PADRAO;
  const assunto = `Ocorrência ${d.tipoOcorrencia.replace(/_/g, " ")} - pedido ${d.numeroEntrega?.trim() || "sem número"}`;
  const corpo = [
    "Prezados, bom dia.",
    "",
    "Solicitamos tratamento da ocorrência abaixo, referente a um envio em nosso nome.",
    "",
    ...identificacaoDoFrete(d),
    "",
    ...relatoDaOcorrencia(d),
    "",
    "Pedimos a confirmação de recebimento deste chamado com o numero de protocolo.",
    "",
    "Atenciosamente,",
    `Operação Logística - ${empresa}`,
  ].join("\n");
  return { assunto, corpo };
}

/** Etapa 097: pedido de comprovante de entrega ao SAC (a API nao devolve). */
export function montarPedidoDeComprovante(d: DadosDeContato): TextoParaEnvio {
  const empresa = d.empresa?.trim() || EMPRESA_PADRAO;
  const assunto = `Pedido de comprovante de entrega - ${d.numeroEntrega?.trim() || "sem número"}`;
  const corpo = [
    "Prezados, bom dia.",
    "",
    "Precisamos do comprovante de entrega (canhoto assinado ou foto do recebedor) do envio abaixo.",
    "",
    ...identificacaoDoFrete(d),
    "",
    "Se a entrega não foi concluída, por favor informar a ocorrência registrada e a previsão.",
    "",
    "Atenciosamente,",
    `Operação Logística - ${empresa}`,
  ].join("\n");
  return { assunto, corpo };
}

/** Etapa 104: mensagem curta para o WhatsApp operacional da transportadora. */
export function montarMensagemWhatsapp(d: DadosDeContato): string {
  const empresa = d.empresa?.trim() || EMPRESA_PADRAO;
  const passo = passoDaOcorrencia(d.tipoOcorrencia);
  const partes = [
    `*${empresa} - ocorrência de transporte*`,
    `Pedido: ${d.numeroEntrega?.trim() || "-"}`,
    `NF: ${d.nfRemessa?.trim() || "-"}`,
    `CT-e/rastreio: ${d.codigoRastreamento?.trim() || "-"}`,
    `Ocorrência: ${d.tipoOcorrencia.replace(/_/g, " ")}`,
  ];
  if (d.enderecoEntrega?.trim()) partes.push(`Endereço: ${d.enderecoEntrega.trim()}`);
  partes.push(`Precisamos de: ${passo.rotulo}`);
  partes.push(`Retorno em até ${prazoRespostaHoras(d.tipoOcorrencia)}h, por favor.`);
  return partes.join("\n");
}

/** Link `mailto:` sem destinatario fixo — o operador escolhe o contato atual. */
export function linkMailto(texto: TextoParaEnvio, destinatario?: string | null): string {
  const para = destinatario?.trim() ?? "";
  return `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(texto.assunto)}&body=${encodeURIComponent(texto.corpo)}`;
}

/** Link `wa.me` — sem telefone abre o WhatsApp para escolher a conversa. */
export function linkWhatsapp(mensagem: string, telefone?: string | null): string {
  const numero = (telefone ?? "").replace(/\D/g, "");
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}` : `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
}
