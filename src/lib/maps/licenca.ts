/**
 * Etapa 018 do PLANO_GOOGLE_MAPS_150_ETAPAS: guarda de licenca.
 *
 * Termos do Google Maps Platform proibem desenhar dado obtido no Google sobre
 * mapa de outro provedor. Como coordenada nao carrega a origem sozinha, a
 * origem viaja junto — e o contrato recusa a mistura em vez de confiar em quem
 * chamou.
 */

import type { ProvedorDeMapa } from "./contrato";

export interface DadoComOrigem {
  provedor: ProvedorDeMapa;
}

export interface RecusaDeLicenca {
  recusado: true;
  motivo: string;
}

export type VereditoDeLicenca = { recusado: false } | RecusaDeLicenca;

const NOMES: Record<ProvedorDeMapa, string> = {
  google: "Google Maps",
  mapbox: "Mapbox",
  openstreetmap: "OpenStreetMap",
};

/**
 * Regra: dado de origem Google so pode aparecer em mapa Google. Dado de Mapbox
 * ou OSM pode aparecer em qualquer mapa (as licencas deles permitem).
 */
export function podeDesenharNoMapa(
  dado: DadoComOrigem,
  mapa: ProvedorDeMapa,
): VereditoDeLicenca {
  if (dado.provedor === "google" && mapa !== "google") {
    return {
      recusado: true,
      motivo:
        `Dado do ${NOMES.google} nao pode ser desenhado no ${NOMES[mapa]}: ` +
        "os termos do Google Maps Platform proibem uso fora do produto Google.",
    };
  }
  return { recusado: false };
}

/** Coordenadas a regeocodificar quando o provedor ativo muda. */
export function precisaRegeocodificar(
  origem: ProvedorDeMapa,
  novoProvedor: ProvedorDeMapa,
): boolean {
  if (origem === novoProvedor) return false;
  return origem === "google" || novoProvedor === "google";
}
