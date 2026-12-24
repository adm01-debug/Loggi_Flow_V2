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
// `configure()` so aceita chave ja existente em `Settings`, por isso `template`
// e trocado aqui antes de qualquer `start()`.
declare module "nprogress" {
  interface NProgressConfiguration {
    template?: string;
  }
}
nprogress.configure({
  template:
    '<div class="bar" role="presentation" aria-hidden="true"><div class="peg"></div></div>' +
    '<div class="spinner" role="presentation" aria-hidden="true"><div class="spinner-icon"></div></div>',
});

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
