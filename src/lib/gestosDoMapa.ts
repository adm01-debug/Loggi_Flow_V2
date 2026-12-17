/**
 * Etapa 161: no celular o mapa prende o dedo — arrastar para rolar a pagina
 * acaba movendo o mapa. Com `arrastoComUmDedo: false` o MapLibre deixa o gesto
 * de um dedo passar para a pagina; o mapa continua arrastavel com dois dedos
 * (e com Ctrl + arrastar no desktop). Os controles de zoom seguem funcionando.
 */
export interface ControlesDeGesto {
  dragPan: boolean;
  touchZoomRotate: boolean;
}

export function gestosDoMapaParaToque(arrastoComUmDedo: boolean): ControlesDeGesto {
  return { dragPan: arrastoComUmDedo, touchZoomRotate: true };
}

/** `cooperativeGestures` do react-map-gl: mostra o aviso "use dois dedos". */
export const avisoDoisDedos = "Use dois dedos para mover o mapa";
