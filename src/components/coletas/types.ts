export type ColetaStatus =
  | "aguardando_liberacao"
  | "solicitada"
  | "em_transito"
  | "chegou_expedicao"
  | "conferencia_ok"
  | "divergencia"
  | "finalizada"
  | "cancelada";
export type ColetaTipo = "lalamove" | "transportadora";

export interface Coleta {
  id: string;
  numero_coleta: string;
  fornecedor_id: string | null;
  endereco_coleta: string;
  contato_coleta: string | null;
  tipo_coleta: ColetaTipo;
  transportadora_id: string | null;
  data_prevista_coleta: string | null;
  data_efetiva_coleta: string | null;
  data_recebimento?: string | null;
  qtd_volumes: number | null;
  qtd_recebida?: number | null;
  peso_estimado_kg: number | null;
  peso_efetivo?: number | null;
  /** Quem fechou a conferência de recebimento. Gravado por PickupConference. */
  responsavel_recebimento?: string | null;
  /** NF do fornecedor conferida no recebimento. Gravada por PickupConference. */
  nf_fornecedor?: string | null;
  /** URL assinada do arquivo da NF anexado na conferência. */
  nf_anexo_url?: string | null;
  /** URL assinada do comprovante da coleta. Gravada por PickupReceiptUpload. */
  comprovante_coleta_url?: string | null;
  /** Etapa 076: protocolo da cotacao que originou a coleta na RTE. */
  protocolo_cotacao?: string | null;
  /** Etapa 076: id da coleta no sistema da transportadora. */
  id_coleta_transportadora?: string | null;
  codigo_rastreamento: string | null;
  status: ColetaStatus;
  observacoes: string | null;
  is_reverse?: boolean;
  is_urgent?: boolean;
  custo_estimado?: number;
  custo_real?: number;
  created_at: string;
  /** Travamento otimista (ficha 01-05): a tela manda a versão que leu e o
   * update só casa se ninguém salvou no meio. Pode ser nulo em linha criada
   * antes da coluna existir — nesse caso o filtro é omitido. */
  version?: number | null;
  fornecedores?: {
    razao_social: string;
    nome_fantasia: string | null;
  } | null;
  transportadoras?: {
    nome_fantasia: string;
    whatsapp_operacional?: string | null;
  } | null;
}
