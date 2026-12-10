/**
 * Etapa 075: fila de guardas de saida para telas com formulario sujo.
 *
 * O `useBlocker` do react-router so funciona em roteador de dados
 * (`createBrowserRouter`) e o app monta `BrowserRouter` (App.tsx). Sem data
 * router ele lanca `invariant` no render, o que derrubava /configuracoes e
 * /perfil. Por isso os controles de Voltar/Avancar do app perguntam aqui antes
 * de navegar.
 */

/** `continuar` executa a navegacao que havia sido pedida; `false` retem. */
export type GuardaSaida = (continuar: () => void) => boolean;

const guardas = new Set<GuardaSaida>();

export function registrarGuardaSaida(guarda: GuardaSaida): () => void {
  guardas.add(guarda);
  return () => {
    guardas.delete(guarda);
  };
}

/** `true` = nenhuma tela reteve a saida; quem chamou navega normalmente. */
export function tentarSair(continuar: () => void): boolean {
  for (const guarda of guardas) {
    if (!guarda(continuar)) return false;
  }
  return true;
}

export function limparGuardasSaida(): void {
  guardas.clear();
}
