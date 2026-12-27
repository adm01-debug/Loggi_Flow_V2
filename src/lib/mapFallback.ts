/**
 * Deslocamento estavel para marcador de entrega sem coordenada geocodificada.
 *
 * O mapa cai no centro do estado quando a entrega ainda nao tem lat/lng no
 * banco. Sem deslocamento, todas as entregas do mesmo estado empilham no
 * mesmo ponto. O deslocamento precisa ser **deterministico**: com
 * `Math.random()` o pino mudava de lugar a cada refetch da query, dando a
 * impressao de que a carga estava se movendo.
 */

/** Amplitude maxima do deslocamento, em graus (~16 km). */
export const RAIO_DISPERSAO_GRAUS = 0.3;

/** Hash estavel (FNV-1a 32 bits) de uma string qualquer. */
export function hashEstavel(valor: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < valor.length; i++) {
    h ^= valor.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Converte o hash em fracao no intervalo [0, 1). */
function fracao(valor: string): number {
  return hashEstavel(valor) / 0x100000000;
}

/**
 * Espalha o marcador ao redor do centro do estado de forma estavel:
 * a mesma entrega cai sempre no mesmo ponto.
 */
export function deslocamentoEstavel(
  coords: { lat: number; lng: number },
  semente: string,
): { lat: number; lng: number } {
  return {
    lat: coords.lat + (fracao(`${semente}:lat`) - 0.5) * RAIO_DISPERSAO_GRAUS,
    lng: coords.lng + (fracao(`${semente}:lng`) - 0.5) * RAIO_DISPERSAO_GRAUS,
  };
}

// Fallback coordinates for Brazilian states (centro aproximado)
const estadoCoordenadas: Record<string, { lat: number; lng: number }> = {
  SP: { lat: -23.5505, lng: -46.6333 },
  RJ: { lat: -22.9068, lng: -43.1729 },
  MG: { lat: -19.9167, lng: -43.9345 },
  GO: { lat: -16.6869, lng: -49.2648 },
  BA: { lat: -12.9714, lng: -38.5014 },
  PR: { lat: -25.4297, lng: -49.2711 },
  SC: { lat: -27.5954, lng: -48.548 },
  RS: { lat: -30.0346, lng: -51.2177 },
  PE: { lat: -8.0476, lng: -34.877 },
  CE: { lat: -3.7172, lng: -38.5433 },
  PA: { lat: -1.4558, lng: -48.4902 },
  AM: { lat: -3.119, lng: -60.0217 },
  MT: { lat: -15.601, lng: -56.0974 },
  MS: { lat: -20.4697, lng: -54.6201 },
  DF: { lat: -15.8267, lng: -47.9218 },
  ES: { lat: -20.3155, lng: -40.3128 },
  PB: { lat: -7.1195, lng: -34.845 },
  RN: { lat: -5.7945, lng: -35.211 },
  AL: { lat: -9.6498, lng: -35.7089 },
  SE: { lat: -10.9472, lng: -37.0731 },
  PI: { lat: -5.092, lng: -42.8038 },
  MA: { lat: -2.5387, lng: -44.2826 },
  TO: { lat: -10.1753, lng: -48.2982 },
  RO: { lat: -8.7612, lng: -63.9039 },
  AC: { lat: -9.9754, lng: -67.8249 },
  AP: { lat: 0.0349, lng: -51.0694 },
  RR: { lat: 2.8235, lng: -60.6758 },
};

export const getCoordinatesFromEstado = (
  estado: string | null,
): { lat: number; lng: number } | null => {
  if (!estado) return null;
  const uf = estado.toUpperCase().trim();
  return estadoCoordenadas[uf] || null;
};
