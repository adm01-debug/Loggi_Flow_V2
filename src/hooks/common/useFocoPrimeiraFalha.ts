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
    const alvo = escopo.querySelector<HTMLElement>(seletor);
    if (!alvo) return false;
    alvo.scrollIntoView?.({ block: "center", behavior: "smooth" });
    alvo.focus({ preventScroll: true });
    return true;
  }, []);
}
