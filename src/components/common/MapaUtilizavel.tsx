import { type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

/**
 * Etapa 161/162: envolve um mapa e o libera no toque.
 * - `data-no-swipe`: o gesto de abrir o menu (useGestoBordaEsquerda) nao dispara ao arrastar
 *   o mapa para a direita.
 * - Dois dedos movem o mapa; um dedo rola a pagina. Essa parte fica no
 *   `MapboxMap`, que passa `cooperativeGestures` ao MapLibre na criacao do
 *   mapa: o handler publico funciona para todo mapa do app. A versao anterior
 *   procurava `container.__map`, que o MapLibre nunca expoe, entao o arrasto
 *   continuava preso no toque.
 * - No celular o mapa tem altura propria e nunca prende a rolagem da tela.
 */
interface MapaUtilizavelProps {
  children: ReactNode;
  /** Elemento que contem o mapa (o div do wrapper). */
  containerRef?: RefObject<HTMLDivElement>;
  altura?: string;
  className?: string;
}

export function MapaUtilizavel({
  children,
  containerRef,
  altura,
  className,
}: MapaUtilizavelProps) {
  return (
    <div
      ref={containerRef}
      data-no-swipe
      className={cn(altura, className)}
    >
      {children}
    </div>
  );
}
