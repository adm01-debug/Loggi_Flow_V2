/**
 * Etapa 198: comparacao por versao. Cada marco da etapa 197 marca o instante em
 * que uma etapa foi entregue; aqui a semana anterior ao marco e comparada com a
 * semana seguinte, para o efeito de cada fase ser medido e nao suposto.
 */
import { calcularIndicadores, type EventoNavegacaoBruto } from "./calcularIndicadores";
import { FLUXOS } from "./indicadores";
import {
  resumirLinhaDeBase,
  type MarcoNavegacao,
  type ResumoLinhaDeBase,
} from "./marcos";

const DIA_MS = 24 * 60 * 60 * 1000;
const JANELA_MS = 7 * DIA_MS;

export interface ComparacaoEtapa {
  etapa: string;
  marcoEm: string;
  antes: ResumoLinhaDeBase;
  depois: ResumoLinhaDeBase;
  eventosAntes: number;
  eventosDepois: number;
}

export interface Variacao {
  antes: number;
  depois: number;
  /** Percentual arredondado; `null` quando nao ha base para comparar. */
  pct: number | null;
}

export function variacao(antes: number, depois: number): Variacao {
  return {
    antes,
    depois,
    pct: antes === 0 ? null : Math.round(((depois - antes) / antes) * 100),
  };
}

export function eventosNaJanela(
  eventos: EventoNavegacaoBruto[],
  inicio: number,
  fim: number,
): EventoNavegacaoBruto[] {
  return eventos.filter((evento) => {
    const momento = Date.parse(evento.criadoEm);
    return Number.isFinite(momento) && momento >= inicio && momento < fim;
  });
}

function resumoDaJanela(
  eventos: EventoNavegacaoBruto[],
  inicio: number,
  fim: number,
): ResumoLinhaDeBase {
  return resumirLinhaDeBase(calcularIndicadores(eventosNaJanela(eventos, inicio, fim), FLUXOS));
}

/** Compara a semana antes e a semana depois de cada marco, um por etapa. */
export function compararEtapas(
  eventos: EventoNavegacaoBruto[],
  marcos: MarcoNavegacao[],
): ComparacaoEtapa[] {
  const porEtapa = new Map<string, MarcoNavegacao>();
  for (const marco of marcos) {
    if (!marco.etapa || !marco.resumo) continue;
    if (!porEtapa.has(marco.etapa)) porEtapa.set(marco.etapa, marco);
  }

  const comparacoes: ComparacaoEtapa[] = [];
  for (const [etapa, marco] of porEtapa) {
    const marcoMs = Date.parse(marco.criadoEm);
    if (!Number.isFinite(marcoMs)) continue;
    const antesEventos = eventosNaJanela(eventos, marcoMs - JANELA_MS, marcoMs);
    const depoisEventos = eventosNaJanela(eventos, marcoMs, marcoMs + JANELA_MS);
    comparacoes.push({
      etapa,
      marcoEm: marco.criadoEm,
      antes: resumoDaJanela(eventos, marcoMs - JANELA_MS, marcoMs),
      depois: resumoDaJanela(eventos, marcoMs, marcoMs + JANELA_MS),
      eventosAntes: antesEventos.length,
      eventosDepois: depoisEventos.length,
    });
  }
  return comparacoes.sort((a, b) => a.etapa.localeCompare(b.etapa));
}
