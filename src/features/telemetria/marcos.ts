/**
 * Etapa 197: linha de base com data. O plano exige medir antes de mudar; sem um
 * registro datado, "melhorou" vira opiniao. O resumo da semana atual e gravado
 * como evento `marco` em `telemetry_logs`, no mesmo canal dos indicadores, e o
 * painel lista todos os marcos ja registrados.
 */
import { enviarTelemetria } from "@/lib/telemetria";
import { CATEGORIA_NAVEGACAO } from "@/lib/telemetriaNavegacao";
import type { IndicadoresCalculados } from "./calcularIndicadores";

export const TIPO_LINHA_DE_BASE = "linha_de_base";

export interface ResumoLinhaDeBase {
  pessoas: number;
  telas: number;
  eventosCelular: number;
  eventosComputador: number;
  voltar: number;
  repeticaoDeClique: number;
  erroDeCampo: number;
  fluxosComEntrada: number;
}

export interface MarcoNavegacao {
  id: string;
  criadoEm: string;
  tipo: string;
  etapa: string;
  observacao: string;
  resumo: ResumoLinhaDeBase | null;
}

function soma(linhas: { total?: number; repeticoes?: number; erros?: number }[], campo: "total" | "repeticoes" | "erros"): number {
  let total = 0;
  for (const linha of linhas) total += linha[campo] ?? 0;
  return total;
}

/** Fecha os numeros da semana em um resumo que cabe em um evento de telemetria. */
export function resumirLinhaDeBase(calc: IndicadoresCalculados): ResumoLinhaDeBase {
  return {
    pessoas: calc.porDispositivo.celular.pessoas + calc.porDispositivo.computador.pessoas,
    telas: Math.max(calc.porDispositivo.celular.telas, calc.porDispositivo.computador.telas),
    eventosCelular: calc.porDispositivo.celular.eventos,
    eventosComputador: calc.porDispositivo.computador.eventos,
    voltar: soma(calc.voltarPorTela, "total"),
    repeticaoDeClique: soma(calc.repeticaoDeClique, "repeticoes"),
    erroDeCampo: soma(calc.erroPorCampo, "erros"),
    fluxosComEntrada: calc.conclusaoPorFluxo.filter((linha) => linha.entraram > 0).length,
  };
}

function numero(valor: unknown): number {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function resumoDe(valor: unknown): ResumoLinhaDeBase | null {
  if (!valor || typeof valor !== "object") return null;
  const campos = valor as Record<string, unknown>;
  return {
    pessoas: numero(campos.pessoas),
    telas: numero(campos.telas),
    eventosCelular: numero(campos.eventosCelular),
    eventosComputador: numero(campos.eventosComputador),
    voltar: numero(campos.voltar),
    repeticaoDeClique: numero(campos.repeticaoDeClique),
    erroDeCampo: numero(campos.erroDeCampo),
    fluxosComEntrada: numero(campos.fluxosComEntrada),
  };
}

export function paraMarco(linha: {
  id: string;
  created_at: string | null;
  metadata: unknown;
}): MarcoNavegacao {
  const metadata = linha.metadata && typeof linha.metadata === "object"
    ? (linha.metadata as Record<string, unknown>)
    : {};
  return {
    id: linha.id,
    criadoEm: linha.created_at ?? "",
    tipo: texto(metadata.tipo) || TIPO_LINHA_DE_BASE,
    etapa: texto(metadata.etapa),
    observacao: texto(metadata.observacao),
    resumo: resumoDe(metadata.resumo),
  };
}

export function registrarLinhaDeBase(
  resumo: ResumoLinhaDeBase,
  etapa: string,
  observacao: string,
  userId?: string,
): Promise<void> {
  return enviarTelemetria(
    {
      severity: "info",
      category: CATEGORIA_NAVEGACAO,
      message: "marco",
      metadata: {
        tipo: TIPO_LINHA_DE_BASE,
        etapa,
        observacao,
        registradoEm: new Date().toISOString(),
        resumo,
      },
    },
    userId,
  );
}
