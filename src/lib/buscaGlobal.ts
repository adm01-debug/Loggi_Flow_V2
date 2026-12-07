/** Etapa 131: um so dialogo de busca em toda a aplicacao. */
export const EVENTO_ABRIR_BUSCA = "logiflow:abrir-busca";

/** Abre a busca de qualquer gatilho (cabecalho no desktop, barra inferior no celular). */
export function abrirBusca() {
  document.dispatchEvent(new Event(EVENTO_ABRIR_BUSCA));
}
