/**
 * Etapa 091: malha de atendimento da Rodonaves gravada em `malha_cep`.
 *
 * Hoje a cobertura so vive no cache Redis (TTL de 7 dias) e a tabela `malha_cep`
 * (migration 20261207222000) nunca e escrita. Aqui ficam as regras de
 * gravacao/leitura: faixa de CEP, validade de 90 dias e reconstrucao da
 * cobertura a partir do que foi gravado.
 */
import type { MalhaAtendida } from "./rodonaves-coverage.ts";

export const DIAS_DE_VALIDADE_DA_MALHA = 90;

export interface RegistroDeMalha {
  cep_inicial: string;
  cep_final: string;
  setor: string | null;
  halls: string[];
  codigo_ibge: string | null;
  atendido: boolean;
  consultado_em: string;
}

export interface UnidadeDaMalha {
  codigo: string;
  nome: string | null;
}

function cepLimpo(valor: string | null | undefined): string | null {
  const digitos = (valor ?? "").replace(/\D/g, "");
  return digitos.length === 8 ? digitos : null;
}

/**
 * A API responde por CEP consultado, nao por faixa: grava-se a faixa de um CEP
 * so (`inicial === final`), que e o que a constraint da tabela aceita.
 */
export function faixaDoCep(cep: string | null | undefined): RegistroDeMalha["cep_inicial"] | null {
  return cepLimpo(cep);
}

/** Unidade que atende o CEP, quando a API devolveu alguma. */
export function unidadeDaMalha(cobertura: MalhaAtendida): UnidadeDaMalha | null {
  if (!cobertura.unitCode) return null;
  return { codigo: cobertura.unitCode, nome: cobertura.unitName };
}

/**
 * Registro para upsert em `malha_cep`. Devolve `null` quando nao ha o que
 * gravar (CEP invalido ou malha indeterminada — indeterminada nunca vira
 * "nao atendido").
 */
export function registroDaMalha(entrada: {
  cep: string;
  cobertura: MalhaAtendida;
  agora?: Date;
}): RegistroDeMalha | null {
  const faixa = faixaDoCep(entrada.cep);
  if (faixa === null) return null;
  if (entrada.cobertura.covered === null) return null;
  // `halls` vem da API como lista heterogenea: fica so o que e texto.
  const halls = entrada.cobertura.halls
    .map((hall) => (typeof hall === "string" ? hall.trim() : ""))
    .filter((hall) => hall !== "");
  return {
    cep_inicial: faixa,
    cep_final: faixa,
    setor: halls.length > 0 ? halls[0] : null,
    halls,
    codigo_ibge: entrada.cobertura.ibgeCityCode,
    atendido: entrada.cobertura.covered,
    consultado_em: (entrada.agora ?? new Date()).toISOString(),
  };
}

/** Validade da consulta: 90 dias, conforme a etapa. */
export function malhaVencida(
  consultadoEm: string | null | undefined,
  agora: Date = new Date(),
  dias: number = DIAS_DE_VALIDADE_DA_MALHA,
): boolean {
  if (!consultadoEm) return true;
  const quando = new Date(consultadoEm);
  if (Number.isNaN(quando.getTime())) return true;
  const limite = new Date(agora.getTime() - dias * 24 * 3600 * 1000);
  return quando.getTime() < limite.getTime();
}

/** Reconstroi a cobertura a partir da linha gravada (leitura em milissegundos). */
export function coberturaDoRegistro(
  registro: {
    cep_inicial: string;
    setor: string | null;
    halls: string[] | null;
    codigo_ibge: string | null;
    atendido: boolean;
  },
  unidade: UnidadeDaMalha | null,
): MalhaAtendida {
  return {
    covered: registro.atendido,
    unitCode: unidade?.codigo ?? null,
    unitName: unidade?.nome ?? null,
    ibgeCityCode: registro.codigo_ibge,
    halls: registro.halls ? [...registro.halls] : [],
  };
}
