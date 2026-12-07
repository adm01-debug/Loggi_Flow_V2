/**
 * Etapa 032 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Paginas de detalhe tinham "pai" implicito: o `goBack` sem pilha caia no
 * segmento anterior da URL (`/rastreamento/abc` -> `/rastreamento`), que nao e
 * uma rota registrada, e o usuario terminava no 404. Aqui o pai e declarado.
 */
export const routeParents: Record<string, string> = {
  "/rastreamento/:id": "/central-rastreamento",
  "/entregas/:id": "/entregas",
  "/coletas/:id": "/coletas",
  "/envios/:id": "/envios",
  "/ocorrencias/:id": "/ocorrencias",
  "/cotacao-multicanal/:id": "/cotacao-multicanal",
  "/dashboard-cotacoes/:id": "/dashboard-cotacoes",
  "/conciliacao/:id": "/conciliacao",
  "/admin/usuarios/:id": "/gerenciamento-usuarios",
  "/admin/clientes/:id": "/clientes",
  "/admin/transportadoras/:id": "/transportadoras",
};

/** Padroes de prefixo: qualquer rota abaixo de `admin/` volta para a raiz do admin. */
const prefixParents: Record<string, string> = {
  "/admin": "/gerenciamento-usuarios",
  "/conciliacao": "/conciliacao",
  "/cotacao-multicanal": "/cotacao-multicanal",
  "/dashboard-cotacoes": "/dashboard-cotacoes",
};

function matchesPattern(pathname: string, pattern: string): boolean {
  const pathParts = pathname.split("/").filter(Boolean);
  const patternParts = pattern.split("/").filter(Boolean);
  if (pathParts.length !== patternParts.length) return false;
  return patternParts.every(
    (part, index) => part.startsWith(":") || part === pathParts[index],
  );
}

/**
 * Devolve o pai declarado da rota, ou `null` quando a rota nao tem pai
 * declarado (nesse caso vale a heuristica de segmento).
 */
export function getDeclaredParent(pathname: string): string | null {
  for (const [pattern, parent] of Object.entries(routeParents)) {
    if (matchesPattern(pathname, pattern)) return parent;
  }
  const segments = pathname.split("/").filter(Boolean);
  for (const [prefix, parent] of Object.entries(prefixParents)) {
    const prefixSegments = prefix.split("/").filter(Boolean);
    // So vale para sub-rotas: `/conciliacao` sozinha e a propria pagina.
    if (segments.length > prefixSegments.length) {
      if (prefixSegments.every((part, i) => part === segments[i]))
        return parent;
    }
  }
  return null;
}
