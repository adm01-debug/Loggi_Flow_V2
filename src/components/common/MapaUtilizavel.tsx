import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

/**
 * Etapa 161/162: envolve um mapa e o libera no toque.
 * - `data-no-swipe`: o gesto de voltar (useTouchGestures) nao dispara ao arrastar
 *   o mapa para a direita.
 * - Depois que o mapa carrega, os controles de arrasto de um dedo sao
 *   desligados (dois dedos movem; um dedo rola a pagina).
 * - No celular o mapa tem altura propria e nunca prende a rolagem da tela.
 */
interface MapaUtilizavelProps {
  children: ReactNode;
  /** Elemento que contem o mapa (o div do wrapper). */
  containerRef?: RefObject<HTMLDivElement>;
  altura?: string;
  className?: string;
}

interface MapaComArrasto {
  dragPan?: { disable: () => void };
  touchZoomRotate?: { enable: () => void };
}

function desligarArrastoDeUmDedoDoMapa(raiz: HTMLElement | null) {
  const mapa = (
    raiz?.querySelector(".maplibregl-map") ??
    document.querySelector(".maplibregl-map")
  ) as (HTMLElement & { __map?: MapaComArrasto }) | null;
  const controle = mapa?.__map;
  if (!controle) return false;
  controle.dragPan?.disable();
  controle.touchZoomRotate?.enable();
  return true;
}

export function MapaUtilizavel({
  children,
  containerRef,
  altura,
  className,
}: MapaUtilizavelProps) {
  const [raiz, setRaiz] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!raiz) return;
    // O MapLibre anexa a instancia ao container do mapa no primeiro quadro;
    // tentamos no mesmo ciclo e, se ainda nao estiver pronto, no quadro seguinte.
    const tentar = () => desligarArrastoDeUmDedoDoMapa(raiz);
    if (tentar()) return;
    const id = window.requestAnimationFrame(() => void tentar());
    return () => window.cancelAnimationFrame(id);
  }, [raiz]);

  return (
    <div
      ref={(no) => setRaiz(no)}
      data-no-swipe
      className={cn(altura, className)}
    >
      {children}
    </div>
  );
}
