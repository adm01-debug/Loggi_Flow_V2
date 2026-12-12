import { rotas } from "@/lib/routes";

/**
 * Etapa 136 do PLANO_UX_NAVEGACAO_200_ETAPAS: a busca passa a listar o
 * registro de telas (o mesmo que alimenta o breadcrumb e o historico), com a
 * secao do menu e a permissao de cada rota — antes era uma lista fixa de 14
 * paginas escrita a mao, que ficava desatualizada a cada tela nova.
 *
 * Etapa 001: a fonte e `src/lib/routes.ts`. A lista de rotas de administrador
 * tambem vem de la (`requiresAdmin`), em vez do conjunto escrito a mao, que
 * deixava `/integracoes-transportadoras` e `/bitrix24` aparecerem na busca para
 * quem levava 403 ao abrir.
 */
export interface TelaDoRegistro {
  path: string;
  label: string;
  section: string;
  requiresAdmin: boolean;
}

export const telasDoRegistro: TelaDoRegistro[] = rotas
  .filter(
    (rota) =>
      rota.section &&
      !rota.redirecionaPara &&
      !rota.publica &&
      // Rota de detalhe nao e destino de busca: precisa de um id para abrir.
      !rota.path.includes(":"),
  )
  .map((rota) => ({
    path: rota.path,
    label: rota.label,
    section: rota.section as string,
    requiresAdmin: rota.requiresAdmin ?? false,
  }));

/** Telas visiveis para quem esta logado, na ordem da secao do menu. */
export function telasVisiveis(isAdmin: boolean): TelaDoRegistro[] {
  return isAdmin
    ? telasDoRegistro
    : telasDoRegistro.filter((tela) => !tela.requiresAdmin);
}