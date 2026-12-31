/**
 * Etapas 001, 005, 006 e 007 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Uma entrada por rota do `App.tsx`, com o que cada superficie de navegacao
 * precisa saber: rotulo, secao do menu, permissao, pai declarado e, quando for
 * endereco descontinuado, o destino do redirecionamento.
 *
 * Antes existiam tres mapas divergentes — `routeLabels` (39 entradas, dentro de
 * `useNavigationHistory`), `routeSections` (58) e `routeParents` (11) — e quem
 * nascia fora deles aparecia como slug cru no breadcrumb, no titulo da aba e na
 * busca (`/painel-sla` virava "PAINEL-SLA"). Aqui a fonte e uma so: os tres
 * modulos antigos passaram a derivar os seus mapas deste arquivo.
 */

export type SecaoDoMenu =
  | "Visão Geral"
  | "Financeiro"
  | "Operações"
  | "Rede Logística"
  | "Cadastros"
  | "Gamificação"
  | "Administração";

export interface RotaDoApp {
  /** Padrao de rota como aparece no `App.tsx` (`/envios/:id`). */
  path: string;
  /** Nome que aparece no breadcrumb, no titulo da aba e no historico. */
  label: string;
  /** Secao do menu a que a rota pertence; ausente quando nao esta no menu. */
  section?: SecaoDoMenu;
  /** Rota que exige papel de administrador (`ProtectedRoute requiredRole`). */
  requiresAdmin?: boolean;
  /** Pai declarado para o Voltar sem historico (etapa 032). */
  parent?: string;
  /** Rota fora do shell autenticado (login, rastreio publico, reset). */
  publica?: boolean;
  /** Endereco descontinuado: o destino para onde ele redireciona. */
  redirecionaPara?: string;
}

// Uma rota por linha: formatada pelo prettier, a tabela passa de 400 linhas
// (regra max-lines) e todo diff de rota vira churn de 4 linhas por entrada.
// prettier-ignore
export const rotas: RotaDoApp[] = [
  // Visão Geral
  { path: "/", label: "Dashboard", section: "Visão Geral" },
  { path: "/analises", label: "Análises", section: "Visão Geral" },
  { path: "/analytics", label: "Análises", redirecionaPara: "/analises" },
  { path: "/dashboard-executivo", label: "Dashboard Executivo", section: "Visão Geral" },
  { path: "/sla-dashboard", label: "Dashboard SLA", section: "Visão Geral" },
  { path: "/painel-otif", label: "Painel OTIF", section: "Visão Geral" },
  { path: "/painel-sla", label: "Painel SLA", section: "Visão Geral" },
  { path: "/exportacao", label: "Exportação de Dados", section: "Visão Geral" },
  { path: "/calendario", label: "Calendário", section: "Visão Geral" },

  // Financeiro
  { path: "/custos", label: "Custos Logísticos", section: "Financeiro" },
  { path: "/inteligencia-frete", label: "Inteligência de Frete", section: "Financeiro" },
  { path: "/conciliacao", label: "Conciliação", section: "Financeiro" },
  { path: "/faturas-transportadora", label: "Faturas das Transportadoras", section: "Financeiro" },
  { path: "/dossie-renegociacao", label: "Dossiê de Renegociação", section: "Financeiro" },
  { path: "/alertas-custo", label: "Alertas de Custo", section: "Financeiro", requiresAdmin: true },

  // Operações
  { path: "/coletas", label: "Coletas", section: "Operações" },
  { path: "/despachos", label: "Cotação e Despacho", section: "Operações" },
  { path: "/envios", label: "Envios", section: "Operações" },
  { path: "/kanban-entregas", label: "Kanban de Entregas", section: "Operações" },
  { path: "/fretes-internos", label: "Fretes Internos", section: "Operações" },
  { path: "/gestao-box", label: "Gestão de BOX", section: "Operações" },
  { path: "/ocorrencias", label: "Ocorrências", section: "Operações" },
  { path: "/logistica-reversa", label: "Logística Reversa", section: "Operações" },

  // Rede Logística
  { path: "/transportadoras", label: "Transportadoras", section: "Rede Logística" },
  { path: "/rotas-transportadoras", label: "Rotas", section: "Rede Logística" },
  { path: "/cotacao-frete", label: "Cotação Frete", section: "Rede Logística" },
  { path: "/cotacao-multicanal", label: "Cotação Multicanal", section: "Rede Logística" },
  { path: "/dashboard-cotacoes", label: "Dashboard de Cotações", section: "Rede Logística" },
  { path: "/mapa-rotas", label: "Mapa de Rotas", section: "Rede Logística" },
  { path: "/central-rastreamento", label: "Central de Rastreamento", section: "Rede Logística" },
  { path: "/rastreamento-motorista", label: "Rastreamento de Motorista", section: "Rede Logística" },
  // E284: pedido de corrida (grava e publica a ida) e aprovacao acima do teto (gestor/admin).
  { path: "/pedir-corrida", label: "Pedir Corrida", section: "Rede Logística", requiresAdmin: true },
  { path: "/corridas-aprovacao", label: "Corridas a Aprovar", section: "Rede Logística" },
  { path: "/integracoes-transportadoras", label: "Integrações de Transportadoras", section: "Rede Logística", requiresAdmin: true },
  { path: "/matriz-capacidades", label: "Matriz de Capacidades", section: "Rede Logística", requiresAdmin: true },
  { path: "/gestao-rodonaves", label: "Rodonaves RTE", section: "Rede Logística" },
  { path: "/melhor-envio", label: "Melhor Envio", section: "Rede Logística" },
  { path: "/config-frete", label: "Configuração de Frete", section: "Rede Logística" },

  // Cadastros
  { path: "/fornecedores", label: "Fornecedores", section: "Cadastros" },
  { path: "/clientes", label: "Clientes", section: "Cadastros" },
  { path: "/relatorios", label: "Relatórios", section: "Cadastros" },
  { path: "/relatorio-pdf", label: "Relatório PDF", section: "Cadastros" },
  { path: "/conciliacao-automatica", label: "Conciliação Automática", section: "Cadastros" },
  { path: "/importacao-massa", label: "Importação em Massa", section: "Cadastros" },
  { path: "/automacao-regras", label: "Automação de Regras", section: "Cadastros" },

  // Gamificação
  { path: "/ranking", label: "Ranking", section: "Gamificação" },
  { path: "/conquistas", label: "Conquistas", section: "Gamificação" },
  { path: "/loja", label: "Loja de Recompensas", section: "Gamificação" },
  { path: "/notificacoes", label: "Notificações", section: "Gamificação" },
  { path: "/pendencias", label: "Pendências", section: "Gamificação" },

  // Administração
  { path: "/gerenciamento-usuarios", label: "Usuários", section: "Administração", requiresAdmin: true },
  { path: "/seguranca", label: "Segurança", section: "Administração", requiresAdmin: true },
  { path: "/webhooks", label: "Webhooks", section: "Administração", requiresAdmin: true },
  { path: "/aprovacao-reset-senha", label: "Reset de Senha", section: "Administração", requiresAdmin: true },
  { path: "/auditoria", label: "Auditoria", section: "Administração", requiresAdmin: true },
  { path: "/lixeira", label: "Lixeira", section: "Administração", requiresAdmin: true },
  { path: "/admin/saude-banco", label: "Saúde do Banco", section: "Administração", requiresAdmin: true },
  { path: "/documentacao-api", label: "Documentação da API", section: "Administração", requiresAdmin: true },
  { path: "/admin/telemetria", label: "Telemetria", section: "Administração", requiresAdmin: true },
  { path: "/admin/banco-externo", label: "Banco Externo", section: "Administração", requiresAdmin: true },
  { path: "/limite-requisicoes", label: "Limite de Requisições", section: "Administração", requiresAdmin: true },
  { path: "/admin/adr", label: "ADR", section: "Administração", requiresAdmin: true },
  { path: "/admin/portao-qualidade", label: "Portão de Qualidade", section: "Administração", requiresAdmin: true },
  { path: "/admin/barramento-eventos", label: "Barramento de Eventos", section: "Administração", requiresAdmin: true },
  { path: "/admin/parametros-negocio", label: "Parâmetros de Negócio", section: "Administração", requiresAdmin: true },
  { path: "/admin/organizacoes", label: "Organizações", section: "Administração", requiresAdmin: true },
  { path: "/admin/cadastros-cotacao", label: "Origens e Caixas", section: "Administração", requiresAdmin: true },
  { path: "/mapa", label: "Mapa do Site", section: "Administração" },

  // Fora do menu, dentro do shell autenticado
  { path: "/perfil", label: "Perfil" },
  { path: "/configuracoes", label: "Configurações" },
  { path: "/entregas", label: "Central de Rastreamento", section: "Rede Logística" },
  { path: "/rastreamento", label: "Central de Rastreamento", section: "Rede Logística" },
  // A secao vale tambem para a pagina de detalhe: o breadcrumb dela precisa da
  // mesma trilha da lista que a originou.
  { path: "/entregas/:id", label: "Entrega", section: "Rede Logística", parent: "/entregas" },
  { path: "/rastreamento/:id", label: "Rastreamento", section: "Rede Logística", parent: "/central-rastreamento" },
  { path: "/envios/:id", label: "Envio", section: "Operações", parent: "/envios" },
  { path: "/coletas/:id", label: "Coleta", section: "Operações", parent: "/coletas" },
  { path: "/ocorrencias/:id", label: "Ocorrência", section: "Operações", parent: "/ocorrencias" },

  // Fora do shell
  { path: "/auth", label: "Entrar", publica: true },
  { path: "/rastrear", label: "Rastrear entrega", publica: true },
  // Link direto que o cliente recebe (`/rastrear/<codigo>`): a tela lê o código
  // do caminho, então o endereço precisa existir aqui para o registro fechar.
  { path: "/rastrear/:trackingCode", label: "Rastrear entrega", publica: true },
  { path: "/reset-password", label: "Redefinir senha", publica: true },

  // Endereços descontinuados (etapa 183): `redirecionaPara` é a fonte única do mapa
  { path: "/dashboard", label: "Dashboard", redirecionaPara: "/" },
  { path: "/visao-geral", label: "Dashboard", redirecionaPara: "/" },
  { path: "/home", label: "Dashboard", redirecionaPara: "/" },
  { path: "/tracking", label: "Central de Rastreamento", redirecionaPara: "/central-rastreamento" },
  { path: "/rastreio", label: "Central de Rastreamento", redirecionaPara: "/central-rastreamento" },
  { path: "/cotacoes", label: "Dashboard de Cotações", redirecionaPara: "/dashboard-cotacoes" },
  { path: "/usuarios", label: "Usuários", redirecionaPara: "/gerenciamento-usuarios" },
  { path: "/relatorios-pdf", label: "Relatório PDF", redirecionaPara: "/relatorio-pdf" },
  { path: "/envio/:id", label: "Envio", redirecionaPara: "/envios/:id" },
  { path: "/coleta/:id", label: "Coleta", redirecionaPara: "/coletas/:id" },
  { path: "/ocorrencia/:id", label: "Ocorrência", redirecionaPara: "/ocorrencias/:id" },
  { path: "/entrega/:id", label: "Entrega", redirecionaPara: "/entregas/:id" },
  { path: "/audit-trail", label: "Auditoria", redirecionaPara: "/auditoria" },
  { path: "/admin/db-health", label: "Saúde do Banco", redirecionaPara: "/admin/saude-banco" },
  { path: "/admin/quality-gate", label: "Portão de Qualidade", redirecionaPara: "/admin/portao-qualidade" },
  { path: "/api-docs", label: "Documentação da API", redirecionaPara: "/documentacao-api" },
  { path: "/rate-limit", label: "Limite de Requisições", redirecionaPara: "/limite-requisicoes" },
];

/** Etapa 005: um rotulo por rota, lido por breadcrumb, titulo, historico e busca. */
export const routeLabels: Record<string, string> = Object.fromEntries(
  rotas.map((rota) => [rota.path, rota.label]),
);

/** Etapa 047: a secao do menu a que cada rota pertence. */
export const routeSections: Record<string, string> = Object.fromEntries(
  rotas
    .filter((rota): rota is RotaDoApp & { section: SecaoDoMenu } =>
      Boolean(rota.section),
    )
    .map((rota) => [rota.path, rota.section]),
);

/** Etapa 032: pai declarado das paginas de detalhe. */
export const routeParents: Record<string, string> = Object.fromEntries(
  rotas
    .filter((rota): rota is RotaDoApp & { parent: string } =>
      Boolean(rota.parent),
    )
    .map((rota) => [rota.path, rota.parent]),
);

function combina(alvo: string, padrao: string): boolean {
  const partesAlvo = alvo.split("/").filter(Boolean);
  const partesPadrao = padrao.split("/").filter(Boolean);
  if (partesAlvo.length !== partesPadrao.length) return false;
  return partesPadrao.every(
    (parte, indice) => parte.startsWith(":") || parte === partesAlvo[indice],
  );
}

/**
 * Etapa 006/007: rotulo legivel para qualquer rota registrada. Rota de detalhe
 * mostra o nome da tela mais o codigo curto — antes `/rastreamento/<uuid>`
 * exibia o UUID inteiro no breadcrumb e no titulo da aba.
 */
export function rotuloDaRota(pathname: string): string {
  const exata = routeLabels[pathname];
  if (exata) return exata;

  const rota = rotas.find((r) => combina(pathname, r.path));
  if (!rota) return pathname.split("/").pop() || "Página";
  if (!rota.path.includes(":")) return rota.label;

  const codigo = pathname.split("/").filter(Boolean).pop() ?? "";
  const curto = codigo.length > 10 ? codigo.slice(0, 8).toUpperCase() : codigo;
  return curto ? `${rota.label} · ${curto}` : rota.label;
}

/** Secao do menu a que a rota pertence, ou `undefined` quando nao pertence a nenhuma. */
export function getRouteSection(pathname: string): string | undefined {
  const secao = routeSections[pathname];
  if (secao) return secao;
  const rota = rotas.find((r) => combina(pathname, r.path));
  return rota?.section;
}
