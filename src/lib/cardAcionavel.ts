import type { KeyboardEvent } from "react";

/** Espaco tambem chega como "Spacebar" em navegadores antigos. */
export function teclaAtiva(event: Pick<KeyboardEvent, "key">): boolean {
  return event.key === "Enter" || event.key === " " || event.key === "Spacebar";
}

/**
 * Etapa 154: aciona por teclado o que so respondia ao mouse.
 *
 * Ignora a tecla quando ela vem de um controle de dentro do cartao (botao,
 * link, checkbox, input): ali o Enter/Espaco pertence ao controle.
 */
export function onKeyDownAcionavel(
  acao: () => void,
  alvoInterativo = "button, a, input, select, textarea, [role='checkbox'], [role='switch']",
) {
  return (event: KeyboardEvent) => {
    const alvo = event.target as HTMLElement | null;
    if (alvo && alvo !== event.currentTarget && alvo.closest(alvoInterativo)) return;
    if (!teclaAtiva(event)) return;
    event.preventDefault();
    acao();
  };
}

/** Cartao/clicavel que precisa ser tabulavel e anunciado como botao. */
export const ACIONAVEL = {
  role: "button",
  tabIndex: 0,
} as const;

/** Mesmo visual de foco dos botoes do tema. */
export const FOCO_ACIONAVEL =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
