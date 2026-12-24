import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import nprogress from "nprogress";

// Configure nprogress for premium feel
nprogress.configure({
  showSpinner: false,
  trickleSpeed: 150,
  minimum: 0.1,
  easing: "ease",
  speed: 400,
});

/**
 * O nprogress marca a `.bar` com `role="bar"`, que nao e role ARIA valida
 * (`aria-roles` critica no axe), e a barra sem nome cai em
 * `aria-progressbar-name`. A informacao de carregamento ja e anunciada pelo
 * `#main-content` com `aria-busy`; aqui a barra so precisa sumir do arvore
 * acessivel sem virar uma segunda regiao `progressbar`.
 */
function trocarRolesInvalidos(): void {
  const barra = document.querySelector("#nprogress .bar");
  if (!barra) return;
  barra.setAttribute("role", "presentation");
  barra.setAttribute("aria-hidden", "true");
  const spinner = document.querySelector("#nprogress .spinner");
  spinner?.setAttribute("aria-hidden", "true");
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
      trocarRolesInvalidos();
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
