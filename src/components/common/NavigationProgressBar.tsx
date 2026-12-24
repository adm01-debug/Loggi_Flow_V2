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

// A lib injeta `role="bar"` (valor ARIA invalido, acusado pelo axe como
// `aria-roles`) e uma barra sem nome (`aria-progressbar-name`). O progresso e
// indeterminado por natureza — so sinaliza "esperando" — entao a barra fica
// decorativa e a espera e anunciada pela regiao de carregamento.
//
// O `role` tem de continuar sendo `bar`: `NProgress.render()` localiza a barra
// por `barSelector` (`[role="bar"]`) e escreve `bar.style.transform` sem checar
// nulo. Com outro role a lib estoura
// `TypeError: Cannot read properties of null (reading 'style')` dentro do
// `render` do React — o app cai no Error Boundary e o login nunca sai de
// `/auth` (medido na CI em 2026-12-24, run 51627076018: 9 das 13 falhas).
// Por isso o template fica o padrao e so o atributo muda, depois do `start()`.
function marcarBarraDecorativa(): void {
  const barra = document.querySelector<HTMLElement>("#nprogress .bar");
  barra?.setAttribute("aria-hidden", "true");
  const spinner = document.querySelector<HTMLElement>("#nprogress .spinner");
  spinner?.setAttribute("aria-hidden", "true");
}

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
<<<<<<< HEAD
      marcarBarraDecorativa();
=======
      trocarRolesInvalidos();
>>>>>>> b21a1a945 (fix(a11y): formato do nprogress e da assinatura da sidebar sem churn)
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
