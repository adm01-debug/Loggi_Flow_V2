import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import nprogress from "nprogress";

// Configure nprogress for premium feel
// `role: "progressbar"` (padrao da lib) cria uma barra sem nome: o axe acusa
// `aria-progressbar-name` e `aria-roles` (o `.bar` fica com `role="bar"`, valor
// invalido). A barra e puramente decorativa — o progresso real e indeterminado e
// a espera ja e anunciada pelo estado de carregamento — entao sai da arvore de
// acessibilidade em vez de virar uma barra anonima.
nprogress.configure({
  showSpinner: false,
  trickleSpeed: 150,
  minimum: 0.1,
  easing: "ease",
  speed: 400,
});
nprogress.configure({ showSpinner: false });

/** `role="bar"` publicado pela lib nao corresponde a nenhum papel ARIA valido. */
function tornarBarraDecorativa() {
  const barra = document.querySelector<HTMLElement>("#nprogress .bar");
  if (!barra) return;
  barra.setAttribute("role", "presentation");
  barra.setAttribute("aria-hidden", "true");
}

/**
 * Etapa 120 do plano de UX: havia duas barras globais, cada uma com progresso
 * inventado por temporizador (150 ms aqui, 500 ms na GlobalLoadingBar). Ficou
 * uma so, e ela so aparece quando ha espera de verdade: requisicao de dados
 * (tela buscando o conteudo) ou acao em curso (salvar, excluir, exportar).
 */
export function NavigationProgressBar() {
  const location = useLocation();
  const buscando = useIsFetching();
  const gravando = useIsMutating();
  const carregando = buscando > 0 || gravando > 0;
  const ativa = useRef(false);

  useEffect(() => {
    if (carregando && !ativa.current) {
      ativa.current = true;
      nprogress.start();
      tornarBarraDecorativa();
    } else if (!carregando && ativa.current) {
      ativa.current = false;
      nprogress.done();
    }
  }, [carregando]);

  // Troca de rota concluida: a barra some mesmo se nao houver requisicao pendente.
  useEffect(() => {
    if (ativa.current) {
      ativa.current = false;
      nprogress.done();
    }
  }, [location.pathname, location.search]);

  useEffect(
    () => () => {
      if (ativa.current) nprogress.done();
      ativa.current = false;
    },
    [],
  );

  return null;
}
