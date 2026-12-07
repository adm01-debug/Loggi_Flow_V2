import { useEffect, useRef } from "react";

/**
 * Etapa 163: deslizar da borda esquerda abre o menu. O gesto comeca nos
 * primeiros 24px da tela (onde nao ha nada clicavel) e precisa andar 60px para
 * a direita sem subir/descer mais de 50px. Elementos com `data-no-swipe`
 * (mapas, carrossel) ficam de fora, como no gesto de voltar.
 */
export function useGestoBordaEsquerda(
  aoAbrir: () => void,
  habilitado = true,
) {
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const referencia = useRef(aoAbrir);

  useEffect(() => {
    referencia.current = aoAbrir;
  }, [aoAbrir]);

  useEffect(() => {
    if (!habilitado) return;

    const aoComecar = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const alvo = e.target as Element | null;
      if (alvo && typeof alvo.closest === "function" && alvo.closest("[data-no-swipe], .no-swipe"))
        return;
      const toque = e.touches[0];
      inicio.current =
        toque.clientX <= 24 ? { x: toque.clientX, y: toque.clientY } : null;
    };

    const aoTerminar = (e: TouchEvent) => {
      const partida = inicio.current;
      inicio.current = null;
      if (!partida) return;
      const toque = e.changedTouches[0];
      const deltaX = toque.clientX - partida.x;
      const deltaY = Math.abs(toque.clientY - partida.y);
      if (deltaX >= 60 && deltaY <= 50) referencia.current();
    };

    window.addEventListener("touchstart", aoComecar, { passive: true });
    window.addEventListener("touchend", aoTerminar, { passive: true });
    return () => {
      window.removeEventListener("touchstart", aoComecar);
      window.removeEventListener("touchend", aoTerminar);
    };
  }, [habilitado]);
}
