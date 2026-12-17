import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/auth/useAuth";
import { registrarAcao, registrarErroCampo } from "@/lib/telemetriaNavegacao";

/** Dois cliques no mesmo elemento dentro desta janela contam como repeticao. */
export const JANELA_REPETICAO_MS = 2000;

const SELETOR_INTERATIVO =
  "button, a, [role='button'], [role='menuitem'], [role='tab']";

/**
 * Etapa 195: fonte dos indicadores de clique e de erro de formulario.
 * Escuta no documento (uma vez, no shell) em vez de instrumentar botao por
 * botao; nao bloqueia a interface e nao grava nada sem usuario logado.
 */
function registrarCamposInvalidos(
  formulario: HTMLFormElement,
  fluxo: string,
  userId: string,
) {
  formulario.querySelectorAll('[aria-invalid="true"]').forEach((campo) => {
    const nome = campo.getAttribute("name") ?? campo.id ?? "campo";
    registrarErroCampo(fluxo, nome, userId).catch(() => undefined);
  });
}

export function useTelemetriaAcoes() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const ultimoClique = useRef<{ chave: string; quando: number }>({
    chave: "",
    quando: 0,
  });

  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;

    const aoClicar = (evento: MouseEvent) => {
      const origem = evento.target;
      const alvo =
        origem instanceof Element ? origem.closest(SELETOR_INTERATIVO) : null;
      if (!alvo) return;

      const chave = [
        pathname,
        alvo.tagName,
        alvo.id,
        (alvo.textContent ?? "").trim().slice(0, 40),
      ].join("|");
      const agora = Date.now();
      const anterior = ultimoClique.current;
      const repetiu =
        anterior.chave === chave && agora - anterior.quando < JANELA_REPETICAO_MS;
      ultimoClique.current = { chave, quando: agora };

      registrarAcao(alvo, repetiu, pathname, userId).catch(() => undefined);
    };

    document.addEventListener("click", aoClicar, true);
    return () => document.removeEventListener("click", aoClicar, true);
  }, [pathname, user]);

  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;

    const aoEnviar = (evento: Event) => {
      const formulario =
        evento.target instanceof HTMLFormElement ? evento.target : null;
      if (!formulario) return;
      const fluxo =
        formulario.getAttribute("data-fluxo") ?? formulario.id ?? pathname;
      // A validacao marca os campos depois do evento; ler no proximo ciclo.
      window.setTimeout(() => registrarCamposInvalidos(formulario, fluxo, userId), 0);
    };

    document.addEventListener("submit", aoEnviar, true);
    return () => document.removeEventListener("submit", aoEnviar, true);
  }, [pathname, user]);
}
