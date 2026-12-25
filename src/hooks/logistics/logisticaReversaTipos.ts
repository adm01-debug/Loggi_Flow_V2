// Tipo de dominio do registro de logistica reversa. Fica fora do hook para o
// formulario nao importar o modulo do hook (ciclo que o madge acusa).

export interface LogisticaReversa {
  id: string;
  entrega_id: string | null;
  cliente_id: string | null;
  motivo: string;
  descricao_detalhada: string | null;
  status: 'pendente' | 'aprovado' | 'em_transito' | 'recebido' | 'cancelado';
  prioridade: string;
  codigo_rastreio_reverso: string | null;
  valor_estorno: number | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  clientes?: { razao_social: string };
  entregas?: {
    id: string;
    codigo_rastreamento: string | null;
    numero_entrega: string;
    endereco_entrega: string;
    contato_cliente: string | null;
  };
}
