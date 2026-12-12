/**
 * Etapas 045/047/048 do plano de UX: a secao de cada rota vem do menu da
 * sidebar (AppSidebar), sem href falso — o crumb de secao e texto, porque a
 * secao nao e uma pagina. Antes o breadcrumb inventava pai apontando para uma
 * pagina irma (Operacoes -> /envios, Gamificacao -> /ranking) e divergia da
 * sidebar (ex.: /central-rastreamento em "Operacoes" aqui e "Rede Logistica" la).
 */
export const routeSections: Record<string, string> = {
  "/": "Visão Geral",
  "/analytics": "Visão Geral",
  "/dashboard-executivo": "Visão Geral",
  "/sla-dashboard": "Visão Geral",
  "/painel-otif": "Visão Geral",
  "/painel-sla": "Visão Geral",
  "/exportacao": "Visão Geral",
  "/calendario": "Visão Geral",
  "/custos": "Financeiro",
  "/inteligencia-frete": "Financeiro",
  "/conciliacao": "Financeiro",
  "/dossie-renegociacao": "Financeiro",
  "/alertas-custo": "Financeiro",
  "/coletas": "Operações",
  "/despachos": "Operações",
  "/envios": "Operações",
  "/kanban-entregas": "Operações",
  "/fretes-internos": "Operações",
  "/gestao-box": "Operações",
  "/ocorrencias": "Operações",
  "/logistica-reversa": "Operações",
  "/transportadoras": "Rede Logística",
  "/rotas-transportadoras": "Rede Logística",
  "/cotacao-frete": "Rede Logística",
  "/cotacao-multicanal": "Rede Logística",
  "/dashboard-cotacoes": "Rede Logística",
  "/mapa-rotas": "Rede Logística",
  "/central-rastreamento": "Rede Logística",
  "/rastreamento-motorista": "Rede Logística",
  "/gestao-rodonaves": "Rede Logística",
  "/melhor-envio": "Rede Logística",
  "/bitrix24": "Rede Logística",
  "/config-frete": "Rede Logística",
  "/integracoes-transportadoras": "Rede Logística",
  "/fornecedores": "Cadastros",
  "/clientes": "Cadastros",
  "/relatorios": "Cadastros",
  "/relatorio-pdf": "Cadastros",
  "/conciliacao-automatica": "Cadastros",
  "/importacao-massa": "Cadastros",
  "/automacao-regras": "Cadastros",
  "/ranking": "Gamificação",
  "/conquistas": "Gamificação",
  "/loja": "Gamificação",
  "/notificacoes": "Gamificação",
  "/pendencias": "Gamificação",
  "/gerenciamento-usuarios": "Administração",
  "/seguranca": "Administração",
  "/webhooks": "Administração",
  "/aprovacao-reset-senha": "Administração",
  "/auditoria": "Administração",
  "/lixeira": "Administração",
  "/admin/saude-banco": "Administração",
  "/documentacao-api": "Administração",
  "/admin/telemetria": "Administração",
  "/limite-requisicoes": "Administração",
  "/admin/adr": "Administração",
  "/admin/portao-qualidade": "Administração",
};

/** Etapa 045: a secao do breadcrumb, quando a rota pertence a uma secao do menu. */
export function getRouteSection(pathname: string): string | undefined {
  return routeSections[pathname];
}
