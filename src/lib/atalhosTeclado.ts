/** Etapa 133: abre o guia de atalhos de qualquer ponto visivel da interface. */
export const EVENTO_ABRIR_ATALHOS = "logiflow:abrir-atalhos";

/** Usado pelo menu do usuario (desktop) e pelo menu "Mais" (celular). */
export function abrirAtalhos() {
  document.dispatchEvent(new Event(EVENTO_ABRIR_ATALHOS));
}
