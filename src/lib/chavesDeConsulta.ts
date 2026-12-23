// Etapa 168: as chaves de consulta que estavam escritas como texto solto nos
// componentes e paginas passam a ter um lugar so. Duas telas que leem o mesmo
// dado com a mesma chave compartilham o cache; com a chave digitada a mao em
// cada lugar, uma virgula de diferenca criava duas consultas para o mesmo dado.
export const CHAVES_CONSULTA = {
  // Painel de SLA (entregas e coletas). O aviso de SLA usa a chave das entregas.
  SLA_ENTREGAS: "painel-sla-entregas",
  SLA_COLETAS: "painel-sla-coletas",
  // Pulso operacional da home.
  PULSO_ENTREGAS: "pulse-deliveries",
  PULSO_OCORRENCIAS: "pulse-occurrences",
  // Saude do sistema (heartbeat dos servicos).
  SAUDE_DO_SISTEMA: "system-heartbeat",
  // Auditoria de decisao de frete.
  DECISOES_DE_FRETE: "freight-decisions",
  // Telemetria de consultas do painel administrativo.
  TELEMETRIA_CONSULTAS: "query-telemetry",
} as const;

export type ChaveDeConsulta = (typeof CHAVES_CONSULTA)[keyof typeof CHAVES_CONSULTA];
