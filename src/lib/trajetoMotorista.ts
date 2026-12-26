export interface PontoTrajeto {
  lat: number;
  lng: number;
}

interface PosicaoGravada {
  latitude: number;
  longitude: number;
  recorded_at: string;
}

/** 0 e o valor de "sem coordenada": desenha-lo leva a linha ate a Africa. */
export function coordenadaValida(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
}

/**
 * Trajeto do pedido: o que esta gravado e, depois do ultimo registro, o que a
 * sessao atual recebeu e nao foi gravado (menos de 50 m ou falha ao gravar).
 */
export function montarTrajeto(
  gravadas: readonly PosicaoGravada[],
  sessao: ReadonlyArray<PontoTrajeto & { timestamp: Date }>,
): PontoTrajeto[] {
  const ultima = gravadas[gravadas.length - 1];
  const corte = ultima ? Date.parse(ultima.recorded_at) || 0 : 0;

  return [
    ...gravadas.map((g) => ({
      lat: Number(g.latitude),
      lng: Number(g.longitude),
    })),
    ...sessao
      .filter((p) => p.timestamp.getTime() > corte)
      .map((p) => ({ lat: p.lat, lng: p.lng })),
  ].filter((p) => coordenadaValida(p.lat, p.lng));
}
