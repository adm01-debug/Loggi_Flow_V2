/**
 * Etapa 061 do PLANO_UX_NAVEGACAO_200_ETAPAS: o menu era privado da
 * AppSidebar, entao qualquer outra superficie (o mapa do site, por exemplo)
 * teria de repetir a lista e as duas divergiriam. Aqui e a fonte unica.
 */
import type { ElementType } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CloudOff,
  Box,
  Building2,
  Cable,
  Calculator,
  CalendarDays,
  Code,
  Cog,
  Grid3x3,
  Database,
  DollarSign,
  Download,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Gauge,
  History,
  KeyRound,
  LayoutDashboard,
  Map,
  Navigation,
  Network,
  Radio,
  Package,
  PackageSearch,
  RotateCcw,
  Route,
  Send,
  ShieldCheck,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Truck,
  Trophy,
  Upload,
  Users,
  Webhook,
  Zap,
} from "lucide-react";

export interface MenuItem {
  title: string;
  url: string;
  icon: ElementType;
  /** Tela cuja leitura e admin-only no banco (RLS): nao aparece no menu para os demais. */
  adminOnly?: boolean;
}

export interface MenuSection {
  id: string;
  title: string;
  icon: ElementType;
  items: MenuItem[];
}

/** Itens do menu que o papel enxerga; `adminOnly` some para quem nao e admin. */
export function itensVisiveis(items: MenuItem[], isAdmin: boolean): MenuItem[] {
  return isAdmin ? items : items.filter((item) => !item.adminOnly);
}

export const menuSections: MenuSection[] = [
  {
    id: "overview",
    title: "Visão Geral",
    icon: LayoutDashboard,
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Análises", url: "/analises", icon: BarChart3 },
      {
        title: "Dashboard Executivo",
        url: "/dashboard-executivo",
        icon: TrendingUp,
      },
      { title: "Dashboard SLA", url: "/sla-dashboard", icon: Target },
      { title: "Painel OTIF", url: "/painel-otif", icon: Award },
      { title: "Painel SLA", url: "/painel-sla", icon: Target },
      { title: "Exportação de Dados", url: "/exportacao", icon: Download },
      { title: "Calendário", url: "/calendario", icon: CalendarDays },
    ],
  },
  {
    id: "finance",
    title: "Financeiro",
    icon: DollarSign,
    items: [
      { title: "Custos Logísticos", url: "/custos", icon: DollarSign },
      {
        title: "Inteligência de Frete",
        url: "/inteligencia-frete",
        icon: TrendingUp,
      },
      { title: "Conciliação", url: "/conciliacao", icon: FileCheck },
      {
        title: "Faturas das Transportadoras",
        url: "/faturas-transportadora",
        icon: FileSpreadsheet,
      },
      {
        title: "Dossiê de Renegociação",
        url: "/dossie-renegociacao",
        icon: FileText,
      },
      {
        title: "Alertas de Custo",
        url: "/alertas-custo",
        icon: AlertTriangle,
        adminOnly: true,
      },
    ],
  },
  {
    id: "operations",
    title: "Operações",
    icon: Truck,
    items: [
      { title: "Coletas", url: "/coletas", icon: PackageSearch },
      { title: "Cotação e Despacho", url: "/despachos", icon: Send },
      { title: "Envios", url: "/envios", icon: Package },
      { title: "Kanban de Entregas", url: "/kanban-entregas", icon: Sparkles },
      { title: "Fretes Internos", url: "/fretes-internos", icon: Truck },
      { title: "Gestão de BOX", url: "/gestao-box", icon: Box },
      { title: "Ocorrências", url: "/ocorrencias", icon: AlertTriangle },
      {
        title: "Logística Reversa",
        url: "/logistica-reversa",
        icon: RotateCcw,
      },
    ],
  },
  {
    id: "network",
    title: "Rede Logística",
    icon: Map,
    items: [
      { title: "Transportadoras", url: "/transportadoras", icon: Truck },
      { title: "Rotas", url: "/rotas-transportadoras", icon: Route },
      { title: "Cotação Frete", url: "/cotacao-frete", icon: Calculator },
      { title: "Cotação Multicanal", url: "/cotacao-multicanal", icon: Zap },
      {
        title: "Dashboard de Cotações",
        url: "/dashboard-cotacoes",
        icon: FileCheck,
      },
      { title: "Mapa de Rotas", url: "/mapa-rotas", icon: Map },
      {
        title: "Central de Rastreamento",
        url: "/central-rastreamento",
        icon: Target,
      },
      {
        title: "Rastreamento de Motorista",
        url: "/rastreamento-motorista",
        icon: Navigation,
      },
      {
        // E284: o banco so deixa admin gravar corrida (corrida_loggi_gravar).
        title: "Pedir Corrida",
        url: "/pedir-corrida",
        icon: Truck,
        adminOnly: true,
      },
      {
        // E284: corrida acima do teto espera decisao aqui.
        title: "Corridas a Aprovar",
        url: "/corridas-aprovacao",
        icon: ShieldCheck,
      },
      {
        title: "Integrações de Transportadoras",
        url: "/integracoes-transportadoras",
        icon: Cable,
        adminOnly: true,
      },
      {
        title: "Matriz de Capacidades",
        url: "/matriz-capacidades",
        icon: Grid3x3,
        adminOnly: true,
      },
      { title: "Rodonaves RTE", url: "/gestao-rodonaves", icon: Truck },
      { title: "Melhor Envio", url: "/melhor-envio", icon: Package },
      { title: "Configuração de Frete", url: "/config-frete", icon: Cog },
    ],
  },
  {
    id: "entities",
    title: "Cadastros",
    icon: Users,
    items: [
      { title: "Fornecedores", url: "/fornecedores", icon: Building2 },
      { title: "Clientes", url: "/clientes", icon: Users },
      { title: "Relatórios", url: "/relatorios", icon: BarChart3 },
      { title: "Relatório PDF", url: "/relatorio-pdf", icon: FileCheck },
      {
        title: "Conciliação Automática",
        url: "/conciliacao-automatica",
        icon: Cog,
      },
      { title: "Importação em Massa", url: "/importacao-massa", icon: Upload },
      { title: "Automação de Regras", url: "/automacao-regras", icon: Zap },
    ],
  },
];

/**
 * Etapa 102 do PLANO_UX_NAVEGACAO_200_ETAPAS: fechar o tour agora e lembrado.
 * Esta entrada nao e rota: dispara a acao de reabrir o onboarding.
 */
export const onboardingMenuKey = "retomar-onboarding";

export const gamificationItems = [
  { title: "Ranking", url: "/ranking", icon: Trophy },
  { title: "Conquistas", url: "/conquistas", icon: Zap },
  { title: "Loja de Recompensas", url: "/loja", icon: Package },
  { title: "Notificações", url: "/notificacoes", icon: Bell },
  { title: "Pendências", url: "/pendencias", icon: CloudOff },
];

export const adminItems = [
  { title: "Usuários", url: "/gerenciamento-usuarios", icon: Users },
  { title: "Segurança", url: "/seguranca", icon: Shield },
  { title: "Webhooks", url: "/webhooks", icon: Webhook },
  { title: "Reset de Senha", url: "/aprovacao-reset-senha", icon: KeyRound },
  { title: "Auditoria", url: "/auditoria", icon: History },
  { title: "Lixeira", url: "/lixeira", icon: Trash2 },
  { title: "Saúde do Banco", url: "/admin/saude-banco", icon: Database },
  { title: "Documentação da API", url: "/documentacao-api", icon: Code },
  { title: "Telemetria", url: "/admin/telemetria", icon: Activity },
  { title: "Banco Externo", url: "/admin/banco-externo", icon: Database },
  { title: "Limite de Requisições", url: "/limite-requisicoes", icon: Gauge },
  { title: "ADR", url: "/admin/adr", icon: Database },
  {
    title: "Portão de Qualidade",
    url: "/admin/portao-qualidade",
    icon: Shield,
  },
  {
    title: "Barramento de Eventos",
    url: "/admin/barramento-eventos",
    icon: Radio,
  },
  {
    title: "Parâmetros de Negócio",
    url: "/admin/parametros-negocio",
    icon: SlidersHorizontal,
  },
  { title: "Organizações", url: "/admin/organizacoes", icon: Building2 },
  { title: "Origens e Caixas", url: "/admin/cadastros-cotacao", icon: Box },
  { title: "Mapa do Site", url: "/mapa", icon: Network },
];
