// Tipos compartilhados do mapa. Ficam fora do componente para o construtor de
// marcadores nao importar o MapboxMap (import type em ciclo que o madge acusa).

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  color?: string;
  popupHTML?: string;
  type?: "truck" | "delivery" | "pickup" | "origin";
  status?: string;
  heading?: number;
  isAnomaly?: boolean;
}
