import { useCallback } from "react";

/**
 * Etapa 160: num formulario longo no celular o erro fica fora da tela. Antes de
 * avisar o usuario, este hook rola ate o primeiro campo invalido (ou marcado com
 * `data-campo-invalido`) e poe o foco nele, ja destacado com `aria-invalid`.
 */
export function useFocoPrimeiraFalha() {
  return useCallback((container: HTMLElement | null) => {
    const escopo: ParentNode = container ?? document;
    const seletor =
      'input[aria-invalid="true"], textarea[aria-invalid="true"], select[aria-invalid="true"], [data-campo-invalido="true"]';
    const focar = () => {
      const alvo = escopo.querySelector<HTMLElement>(seletor);
      if (!alvo) return false;
      alvo.scrollIntoView?.({ block: "center", behavior: "smooth" });
      alvo.focus({ preventScroll: true });
      return true;
    };
    if (focar()) return true;
    // As telas marcam `aria-invalid` pelo estado de erro, que so entra no DOM
    // depois que o React re-renderiza. No instante do clique ainda nao ha
    // alvo: tenta de novo no proximo tick para o foco ir ao campo certo.
    setTimeout(focar, 0);
    return false;
  }, []);
}
