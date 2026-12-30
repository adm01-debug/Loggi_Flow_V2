/**
 * Etapa 002 do PLANO_UX_NAVEGACAO_200_ETAPAS: o que montar em cada rota.
 *
 * O `App.tsx` tinha 90 blocos `<Route>` escritos a mao (um por linha, com o
 * `prettier-ignore` existindo so para caberem). O que variava entre eles era
 * apenas isto: o caminho, o componente e o nivel de protecao. Esse dado mora
 * aqui; o `RotasDoRegistro` le este array e monta a mesma arvore.
 *
 * O `lazy` continua por componente — o import dinamico e o que mantem cada
 * tela num chunk proprio — e e a unica parte que segue escrita a mao, no
 * formato que o bundler entende.
 */
import { lazy } from "react";

export type TipoDeRota =
  "publica" | "privada" | "admin" | "redireciona" | "antigo";

export interface ElementoDaRota {
  /** Padrao do caminho, igual ao `path` da entrada em `routes.ts`. */
  path: string;
  /**
   * `publica` — fora do logado; `privada` — exige sessao; `admin` — exige papel
   * de administrador; `redireciona` — endereco descontinuado via `Navigate`;
   * `antigo` — endereco antigo que preserva o `:id` (`RedirecionarAntigo`).
   */
  tipo: TipoDeRota;
  /** Componente da tela (lazy) ou o destino do redirecionamento. */
  alvo: string;
}

/** Telas carregadas sob demanda, uma por chunk. */
export const telas = {
  APIDocumentation: lazy(() => import("../pages/APIDocumentation")),
  AdminADR: lazy(() => import("../pages/AdminADR")),
  AdminBancoExterno: lazy(() => import("../pages/admin/BancoExterno")),
  AdminDbHealth: lazy(() => import("../pages/admin/DbHealth")),
  AdminBarramentoEventos: lazy(
    () => import("../pages/admin/BarramentoEventos"),
  ),
  AdminOrganizacoes: lazy(() => import("../pages/admin/Organizacoes")),
  AdminCadastrosCotacao: lazy(() => import("../pages/admin/CadastrosCotacao")),
  AdminParametrosDeNegocio: lazy(
    () => import("../pages/admin/ParametrosDeNegocio"),
  ),
  AdminQualityGate: lazy(() => import("../pages/admin/QualityGate")),
  AdminTelemetria: lazy(() => import("../pages/AdminTelemetria")),
  AlertasCusto: lazy(() => import("../pages/AlertasCusto")),
  Analytics: lazy(() => import("../pages/Analytics")),
  AprovacaoResetSenha: lazy(() => import("../pages/AprovacaoResetSenha")),
  AuditTrail: lazy(() => import("../pages/AuditTrail")),
  Auth: lazy(() => import("../pages/Auth")),
  AutomacaoRegras: lazy(() => import("../pages/AutomacaoRegras")),
  CalendarioLogistico: lazy(() => import("../pages/CalendarioLogistico")),
  CentralRastreamento: lazy(() => import("../pages/CentralRastreamento")),
  Clientes: lazy(() => import("../pages/Clientes")),
  Coletas: lazy(() => import("../pages/Coletas")),
  ConciliacaoAutomatica: lazy(() => import("../pages/ConciliacaoAutomatica")),
  ConciliacaoFinanceira: lazy(() => import("../pages/ConciliacaoFinanceira")),
  Configuracoes: lazy(() => import("../pages/Configuracoes")),
  ConfiguracoesFrete: lazy(() => import("../pages/ConfiguracoesFrete")),
  Conquistas: lazy(() => import("../pages/Conquistas")),
  CotacaoFrete: lazy(() => import("../pages/CotacaoFrete")),
  CotacaoMultiCanal: lazy(() => import("../pages/CotacaoMultiCanal")),
  CustosDashboard: lazy(() => import("../pages/CustosDashboard")),
  DashboardCotacoes: lazy(() => import("../pages/DashboardCotacoes")),
  DashboardExecutivo: lazy(() => import("../pages/DashboardExecutivo")),
  Despachos: lazy(() => import("../pages/Despachos")),
  DossieRenegociacao: lazy(() => import("../pages/DossieRenegociacao")),
  Envios: lazy(() => import("../pages/Envios")),
  ExportacaoDados: lazy(() => import("../pages/ExportacaoDados")),
  Fornecedores: lazy(() => import("../pages/Fornecedores")),
  FaturasTransportadora: lazy(() => import("../pages/FaturasTransportadora")),
  FretesInternos: lazy(() => import("../pages/FretesInternos")),
  GerenciamentoUsuarios: lazy(() => import("../pages/GerenciamentoUsuarios")),
  GestaoBox: lazy(() => import("../pages/GestaoBox")),
  GestaoMelhorEnvio: lazy(() => import("../pages/GestaoMelhorEnvio")),
  GestaoRodonaves: lazy(() => import("../pages/GestaoRodonaves")),
  GestaoWebhooks: lazy(() => import("../pages/GestaoWebhooks")),
  ImportacaoMassa: lazy(() => import("../pages/ImportacaoMassa")),
  Index: lazy(() => import("../pages/Index")),
  IntegracoesTransportadoras: lazy(
    () => import("../pages/IntegracoesTransportadoras"),
  ),
  InteligenciaFrete: lazy(() => import("../pages/InteligenciaFrete")),
  KanbanEntregas: lazy(() => import("../pages/KanbanEntregas")),
  Lixeira: lazy(() => import("../pages/Lixeira")),
  LogisticaReversa: lazy(() => import("../pages/LogisticaReversa")),
  LojaRecompensas: lazy(() => import("../pages/LojaRecompensas")),
  MapaRotas: lazy(() => import("../pages/MapaRotas")),
  MapaSite: lazy(() => import("../pages/MapaSite")),
  MatrizCapacidades: lazy(() => import("../pages/MatrizCapacidades")),
  NotFound: lazy(() => import("../pages/NotFound")),
  Notificacoes: lazy(() => import("../pages/Notificacoes")),
  Ocorrencias: lazy(() => import("../pages/Ocorrencias")),
  PainelOTIF: lazy(() => import("../pages/PainelOTIF")),
  PainelSLA: lazy(() => import("../pages/PainelSLA")),
  Pendencias: lazy(() => import("../pages/Pendencias")),
  Profile: lazy(() => import("../pages/Profile")),
  Ranking: lazy(() => import("../pages/Ranking")),
  RastreamentoMotorista: lazy(() => import("../pages/RastreamentoMotorista")),
  // E284: fila de corridas acima do teto; aprovar libera o gasto.
  CorridasAprovacao: lazy(() => import("../pages/CorridasAprovacao")),
  PedirCorrida: lazy(() => import("../pages/PedirCorrida")),
  RastreamentoPublico: lazy(() => import("../pages/RastreamentoPublico")),
  RastreamentoRealTime: lazy(() => import("../pages/RastreamentoRealTime")),
  RateLimitDashboard: lazy(() => import("../pages/RateLimitDashboard")),
  RelatorioPDF: lazy(() => import("../pages/RelatorioPDF")),
  Relatorios: lazy(() => import("../pages/Relatorios")),
  ResetPassword: lazy(() => import("../pages/ResetPassword")),
  RotasTransportadoras: lazy(() => import("../pages/RotasTransportadoras")),
  SLADashboard: lazy(() => import("../pages/SLADashboard")),
  Seguranca: lazy(() => import("../pages/Seguranca")),
  Transportadoras: lazy(() => import("../pages/Transportadoras")),
} as const;

export type NomeDaTela = keyof typeof telas;

/** Uma entrada por rota, na mesma ordem em que apareciam no `App.tsx`. */
export const rotasComElemento: ElementoDaRota[] = [
  { path: "/auth", tipo: "publica", alvo: "Auth" },
  { path: "/", tipo: "privada", alvo: "Index" },
  { path: "/fretes-internos", tipo: "privada", alvo: "FretesInternos" },
  { path: "/fornecedores", tipo: "privada", alvo: "Fornecedores" },
  { path: "/clientes", tipo: "privada", alvo: "Clientes" },
  { path: "/ocorrencias", tipo: "privada", alvo: "Ocorrencias" },
  { path: "/ocorrencias/:id", tipo: "privada", alvo: "Ocorrencias" },
  { path: "/envios", tipo: "privada", alvo: "Envios" },
  { path: "/envios/:id", tipo: "privada", alvo: "Envios" },
  { path: "/coletas", tipo: "privada", alvo: "Coletas" },
  { path: "/coletas/:id", tipo: "privada", alvo: "Coletas" },
  { path: "/transportadoras", tipo: "privada", alvo: "Transportadoras" },
  { path: "/despachos", tipo: "privada", alvo: "Despachos" },
  { path: "/relatorios", tipo: "privada", alvo: "Relatorios" },
  { path: "/conquistas", tipo: "privada", alvo: "Conquistas" },
  { path: "/ranking", tipo: "privada", alvo: "Ranking" },
  { path: "/configuracoes", tipo: "privada", alvo: "Configuracoes" },
  { path: "/perfil", tipo: "privada", alvo: "Profile" },
  { path: "/gestao-box", tipo: "privada", alvo: "GestaoBox" },
  { path: "/sla-dashboard", tipo: "privada", alvo: "SLADashboard" },
  { path: "/calendario", tipo: "privada", alvo: "CalendarioLogistico" },
  { path: "/cotacao-frete", tipo: "privada", alvo: "CotacaoFrete" },
  { path: "/custos", tipo: "privada", alvo: "CustosDashboard" },
  { path: "/alertas-custo", tipo: "privada", alvo: "AlertasCusto" },
  { path: "/dossie-renegociacao", tipo: "privada", alvo: "DossieRenegociacao" },
  { path: "/mapa-rotas", tipo: "privada", alvo: "MapaRotas" },
  {
    path: "/rastreamento-motorista",
    tipo: "privada",
    alvo: "RastreamentoMotorista",
  },
  {
    path: "/corridas-aprovacao",
    tipo: "privada",
    alvo: "CorridasAprovacao",
  },
  {
    path: "/pedir-corrida",
    tipo: "privada",
    alvo: "PedirCorrida",
  },
  { path: "/notificacoes", tipo: "privada", alvo: "Notificacoes" },
  { path: "/pendencias", tipo: "privada", alvo: "Pendencias" },
  { path: "/analises", tipo: "privada", alvo: "Analytics" },
  { path: "/loja", tipo: "privada", alvo: "LojaRecompensas" },
  { path: "/conciliacao", tipo: "privada", alvo: "ConciliacaoFinanceira" },
  {
    path: "/faturas-transportadora",
    tipo: "privada",
    alvo: "FaturasTransportadora",
  },
  {
    path: "/rotas-transportadoras",
    tipo: "privada",
    alvo: "RotasTransportadoras",
  },
  { path: "/logistica-reversa", tipo: "privada", alvo: "LogisticaReversa" },
  { path: "/gestao-rodonaves", tipo: "privada", alvo: "GestaoRodonaves" },
  { path: "/melhor-envio", tipo: "privada", alvo: "GestaoMelhorEnvio" },
  {
    path: "/integracoes-transportadoras",
    tipo: "admin",
    alvo: "IntegracoesTransportadoras",
  },
  { path: "/matriz-capacidades", tipo: "admin", alvo: "MatrizCapacidades" },
  { path: "/dashboard-executivo", tipo: "privada", alvo: "DashboardExecutivo" },
  { path: "/inteligencia-frete", tipo: "privada", alvo: "InteligenciaFrete" },
  { path: "/cotacao-multicanal", tipo: "privada", alvo: "CotacaoMultiCanal" },
  { path: "/dashboard-cotacoes", tipo: "privada", alvo: "DashboardCotacoes" },
  { path: "/painel-otif", tipo: "privada", alvo: "PainelOTIF" },
  { path: "/painel-sla", tipo: "privada", alvo: "PainelSLA" },
  { path: "/kanban-entregas", tipo: "privada", alvo: "KanbanEntregas" },
  { path: "/relatorio-pdf", tipo: "privada", alvo: "RelatorioPDF" },
  {
    path: "/conciliacao-automatica",
    tipo: "privada",
    alvo: "ConciliacaoAutomatica",
  },
  { path: "/importacao-massa", tipo: "privada", alvo: "ImportacaoMassa" },
  { path: "/automacao-regras", tipo: "privada", alvo: "AutomacaoRegras" },
  {
    path: "/central-rastreamento",
    tipo: "privada",
    alvo: "CentralRastreamento",
  },
  { path: "/rastreamento", tipo: "privada", alvo: "CentralRastreamento" },
  { path: "/entregas", tipo: "privada", alvo: "CentralRastreamento" },
  { path: "/entregas/:id", tipo: "privada", alvo: "RastreamentoRealTime" },
  { path: "/rastreamento/:id", tipo: "privada", alvo: "RastreamentoRealTime" },
  { path: "/auditoria", tipo: "admin", alvo: "AuditTrail" },
  { path: "/lixeira", tipo: "admin", alvo: "Lixeira" },
  { path: "/mapa", tipo: "privada", alvo: "MapaSite" },
  { path: "/documentacao-api", tipo: "admin", alvo: "APIDocumentation" },
  {
    path: "/gerenciamento-usuarios",
    tipo: "admin",
    alvo: "GerenciamentoUsuarios",
  },
  {
    path: "/aprovacao-reset-senha",
    tipo: "admin",
    alvo: "AprovacaoResetSenha",
  },
  { path: "/seguranca", tipo: "admin", alvo: "Seguranca" },
  { path: "/limite-requisicoes", tipo: "admin", alvo: "RateLimitDashboard" },
  { path: "/admin/telemetria", tipo: "admin", alvo: "AdminTelemetria" },
  { path: "/admin/banco-externo", tipo: "admin", alvo: "AdminBancoExterno" },
  { path: "/webhooks", tipo: "admin", alvo: "GestaoWebhooks" },
  { path: "/admin/adr", tipo: "admin", alvo: "AdminADR" },
  { path: "/admin/saude-banco", tipo: "admin", alvo: "AdminDbHealth" },
  { path: "/admin/portao-qualidade", tipo: "admin", alvo: "AdminQualityGate" },
  {
    path: "/admin/barramento-eventos",
    tipo: "admin",
    alvo: "AdminBarramentoEventos",
  },
  {
    path: "/admin/parametros-negocio",
    tipo: "admin",
    alvo: "AdminParametrosDeNegocio",
  },
  { path: "/admin/organizacoes", tipo: "admin", alvo: "AdminOrganizacoes" },
  {
    path: "/admin/cadastros-cotacao",
    tipo: "admin",
    alvo: "AdminCadastrosCotacao",
  },
  { path: "/config-frete", tipo: "privada", alvo: "ConfiguracoesFrete" },
  { path: "/exportacao", tipo: "privada", alvo: "ExportacaoDados" },
  { path: "/rastrear", tipo: "publica", alvo: "RastreamentoPublico" },
  // A tela lê `useParams().trackingCode`; sem este caminho o código só entrava
  // por `?code=`, e o link direto que o cliente recebe não abria o rastreio.
  {
    path: "/rastrear/:trackingCode",
    tipo: "publica",
    alvo: "RastreamentoPublico",
  },
  { path: "/reset-password", tipo: "publica", alvo: "ResetPassword" },
  { path: "/dashboard", tipo: "redireciona", alvo: "/" },
  { path: "/visao-geral", tipo: "redireciona", alvo: "/" },
  { path: "/home", tipo: "redireciona", alvo: "/" },
  { path: "/tracking", tipo: "redireciona", alvo: "/central-rastreamento" },
  { path: "/rastreio", tipo: "redireciona", alvo: "/central-rastreamento" },
  { path: "/cotacoes", tipo: "redireciona", alvo: "/dashboard-cotacoes" },
  { path: "/usuarios", tipo: "redireciona", alvo: "/gerenciamento-usuarios" },
  { path: "/relatorios-pdf", tipo: "redireciona", alvo: "/relatorio-pdf" },
  { path: "/envio/:id", tipo: "antigo", alvo: "/envios/:id" },
  { path: "/coleta/:id", tipo: "antigo", alvo: "/coletas/:id" },
  { path: "/ocorrencia/:id", tipo: "antigo", alvo: "/ocorrencias/:id" },
  { path: "/entrega/:id", tipo: "antigo", alvo: "/entregas/:id" },
  { path: "/analytics", tipo: "redireciona", alvo: "/analises" },
  { path: "/audit-trail", tipo: "redireciona", alvo: "/auditoria" },
  { path: "/admin/db-health", tipo: "redireciona", alvo: "/admin/saude-banco" },
  {
    path: "/admin/quality-gate",
    tipo: "redireciona",
    alvo: "/admin/portao-qualidade",
  },
  { path: "/api-docs", tipo: "redireciona", alvo: "/documentacao-api" },
  { path: "/rate-limit", tipo: "redireciona", alvo: "/limite-requisicoes" },
  { path: "*", tipo: "publica", alvo: "NotFound" },
];
