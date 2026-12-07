import { useEffect, useRef, useState } from "react";

const LIMITE = 72;
const DISPARO = 64;

/**
 * Etapa 164: puxar a lista para baixo recarrega. So vale quando a rolagem ja
 * esta no topo (senao roubaria a rolagem normal) e nunca sobre maps/carrossel
 * (`data-no-swipe`). Devolve a distancia puxada (para a seta/indicador) e o
 * estado `atualizando`, que so volta a false quando a promessa termina.
 */
export function usePuxarParaAtualizar(
  aoAtualizar: () => void | Promise<unknown>,
  habilitado = true,
) {
  const [distancia, setDistancia] = useState(0);
  const [atualizando, setAtualizando] = useState(false);
  const partida = useRef<{ y: number; x: number } | null>(null);
  const distanciaRef = useRef(0);
  const referencia = useRef(aoAtualizar);

  useEffect(() => {
    referencia.current = aoAtualizar;
  }, [aoAtualizar]);

  useEffect(() => {
    if (!habilitado || typeof window === "undefined") return;
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;

    const noTopo = () => {
      const main = document.getElementById("main-content");
      if (main && main.scrollTop > 0) return false;
      return (window.scrollY || 0) <= 0;
    };

    const aoComecar = (e: TouchEvent) => {
      if (e.touches.length !== 1 || atualizando || !noTopo()) {
        partida.current = null;
        return;
      }
      const alvo = e.target as Element | null;
      if (alvo && typeof alvo.closest === "function" && alvo.closest("[data-no-swipe]")) {
        partida.current = null;
        return;
      }
      const toque = e.touches[0];
      partida.current = { y: toque.clientY, x: toque.clientX };
    };

    const aoMover = (e: TouchEvent) => {
      if (!partida.current) return;
      const toque = e.touches[0];
      const dy = toque.clientY - partida.current.y;
      const dx = Math.abs(toque.clientX - partida.current.x);
      if (dx > Math.abs(dy)) return;
      const valor = Math.max(0, Math.min(LIMITE, dy * 0.6));
      distanciaRef.current = valor;
      setDistancia(valor);
    };

    const aoTerminar = () => {
      const puxado = distanciaRef.current >= DISPARO * 0.6;
      distanciaRef.current = 0;
      setDistancia(0);
      partida.current = null;
      if (!puxado) return;
      setAtualizando(true);
      void Promise.resolve(referencia.current()).finally(() =>
        setAtualizando(false),
      );
    };

    window.addEventListener("touchstart", aoComecar, { passive: true });
    window.addEventListener("touchmove", aoMover, { passive: true });
    window.addEventListener("touchend", aoTerminar, { passive: true });
    return () => {
      window.removeEventListener("touchstart", aoComecar);
      window.removeEventListener("touchmove", aoMover);
      window.removeEventListener("touchend", aoTerminar);
    };
  }, [habilitado, atualizando]);

  return { distancia, atualizando };
}
