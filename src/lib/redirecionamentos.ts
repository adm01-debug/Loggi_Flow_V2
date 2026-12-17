/**
 * Enderecos descontinuados -> rota atual (etapa 183 do plano de UX).
 *
 * Link antigo (e-mail de notificacao, favorito, documento) caia em 404. O mapa
 * abaixo e aplicado no roteador (`src/App.tsx`), com `replace` para nao sujar o
 * historico. `para` pode ter `:param`, que a rota antiga repassa para a nova
 * (`/envio/123` -> `/envios/123`).
 */
export interface RedirecionamentoAntigo {
  de: string;
  para: string;
}

export const REDIRECIONAMENTOS_ANTIGOS: RedirecionamentoAntigo[] = [
  { de: "/dashboard", para: "/" },
  { de: "/visao-geral", para: "/" },
  { de: "/home", para: "/" },
  { de: "/tracking", para: "/central-rastreamento" },
  { de: "/rastreio", para: "/central-rastreamento" },
  { de: "/cotacoes", para: "/dashboard-cotacoes" },
  { de: "/audit-trail", para: "/auditoria" },
  { de: "/admin/db-health", para: "/admin/saude-banco" },
  { de: "/admin/quality-gate", para: "/admin/portao-qualidade" },
  { de: "/api-docs", para: "/documentacao-api" },
  { de: "/rate-limit", para: "/limite-requisicoes" },
  { de: "/usuarios", para: "/gerenciamento-usuarios" },
  { de: "/relatorios-pdf", para: "/relatorio-pdf" },
  { de: "/envio/:id", para: "/envios/:id" },
  { de: "/coleta/:id", para: "/coletas/:id" },
  { de: "/ocorrencia/:id", para: "/ocorrencias/:id" },
  { de: "/entrega/:id", para: "/entregas/:id" },
];
