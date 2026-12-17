/**
 * Etapa 143: o `<main id="main-content">` do MainLayout tem `tabIndex={-1}`
 * para receber foco de teclado sem entrar na ordem de tabulação. O skip link
 * usa a âncora; o Alt+C usa esta função, que devolve `false` quando a tela não
 * tem conteúdo principal (login, por exemplo).
 */
export const ID_CONTEUDO_PRINCIPAL = "main-content";

export function irParaConteudoPrincipal(): boolean {
  const alvo = document.getElementById(ID_CONTEUDO_PRINCIPAL);
  if (!alvo) return false;
  alvo.focus();
  return document.activeElement === alvo;
}
