import { routeLabels } from "@/hooks/common/useNavigationHistory";
import { routeSections } from "@/hooks/common/routeSections";

/**
 * Etapa 136 do PLANO_UX_NAVEGACAO_200_ETAPAS: a busca passa a listar o
 * registro de telas (o mesmo que alimenta o breadcrumb e o historico), com a
 * secao do menu e a permissao de cada rota — antes era uma lista fixa de 14
 * paginas escrita a mao, que ficava desatualizada a cada tela nova.
 */
export interface TelaDoRegistro {
  path: string;
  label: string;
  section: string;
  requiresAdmin: boolean;
}

/** Rotas que so o administrador abre (prefixo /admin ou lista explicita). */
const ROTAS_ADMIN = new Set([
  "/gerenciamento-usuarios",
  "/seguranca",
  "/webhooks",
  "/aprovacao-reset-senha",
  "/auditoria",
  "/lixeira",
  "/limite-requisicoes",
]);

export const telasDoRegistro: TelaDoRegistro[] = Object.entries(routeSections).map(
  ([path, section]) => ({
    path,
    label: routeLabels[path] ?? path,
    section,
    requiresAdmin: path.startsWith("/admin/") || ROTAS_ADMIN.has(path),
  }),
);

/** Telas visiveis para quem esta logado, na ordem da secao do menu. */
export function telasVisiveis(isAdmin: boolean): TelaDoRegistro[] {
  return isAdmin
    ? telasDoRegistro
    : telasDoRegistro.filter((tela) => !tela.requiresAdmin);
}
