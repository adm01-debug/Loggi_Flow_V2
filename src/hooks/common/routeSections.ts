/**
 * Etapas 045/047/048 do plano de UX: a secao de cada rota vem do menu da
 * sidebar (AppSidebar), sem href falso — o crumb de secao e texto, porque a
 * secao nao e uma pagina.
 *
 * Etapa 001/005: o mapa nao mora mais aqui. A fonte e `src/lib/routes.ts`; este
 * modulo so mantem a API que breadcrumb e busca ja consomem.
 */
export { getRouteSection, routeSections } from "@/lib/routes";