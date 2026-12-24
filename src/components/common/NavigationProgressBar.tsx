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
 * Troca os `role` que o nprogress inventa por ARIA valido.
 *
 * O pacote monta `<div class="bar" role="bar">` e `<div role="spinner">`, e
 * nenhum dos dois e role ARIA: o axe reprova com `aria-roles` (critical) em
 * toda tela auditada. Como a lib e de terceiro, o conserto fica aqui — o no e
 * recriado a cada `start()`, entao a troca e feita logo depois dele.
 */
function trocarRolesInvalidos(raiz: ParentNode = document): void {
  raiz.querySelector('[role="bar"]')?.setAttribute("role", "progressbar");
  raiz.querySelector('[role="spinner"]')?.setAttribute("role", "presentation");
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
