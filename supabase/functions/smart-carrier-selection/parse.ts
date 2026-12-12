import {
  optionalString,
  requireNumber,
  requireString,
  ValidationError,
} from "../_shared/validate.ts";
import type { RegrasDePreferencia } from "../_shared/regrasPreferencia.ts";

export interface SmartSelectionInput {
  estado_destino: string;
  peso_kg: number;
  urgencia?: string;
  tipo_carga?: string;
  /** Etapa 157: preferencias do cliente/produto, opcionais. */
  regras?: RegrasDePreferencia;
}

/**
 * B-04: peso e UF entram na conta do frete e na consulta das tabelas de frete —
 * validar antes de qualquer cálculo. `requireNumber` rejeita NaN e texto não
 * numérico; nunca "Number(x) || 0", porque 0 é peso válido e esconderia o erro.
 */
export function parseSmartSelectionInput(
  body: Record<string, unknown>,
): SmartSelectionInput {
  const estado_destino = requireString(body, "estado_destino", {
    minLength: 2,
    maxLength: 2,
    pattern: /^[A-Za-z]{2}$/,
  }).toUpperCase();
  const peso_kg = requirePesoKg(body);
  const urgencia = optionalString(body, "urgencia");
  const tipo_carga = optionalString(body, "tipo_carga");

  const regras = parseRegras(body);

  // `regras` so entra quando foi enviada: o contrato minimo da entrada nao
  // muda para quem nao usa preferencias (tests/contracts/smart-carrier-selection-input).
  const entrada: SmartSelectionInput = {
    estado_destino,
    peso_kg,
    urgencia,
    tipo_carga,
  };
  if (regras) entrada.regras = regras;
  return entrada;
}

function requirePesoKg(body: Record<string, unknown>): number {
  const raw = body["peso_kg"];
  // Number(null), Number("") e Number([]) valem 0: coage silenciosamente para
  // peso zerado, que passa no min: 0 e gera cotação errada.
  if (
    typeof raw !== "number" && (typeof raw !== "string" || raw.trim() === "")
  ) {
    throw new ValidationError(
      "peso_kg",
      "peso_kg is required and must be a number",
    );
  }
  return requireNumber(body, "peso_kg", { min: 0 });
}

function listaDeTextos(valor: unknown): string[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  const limpos = valor
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 20);
  return limpos.length > 0 ? limpos : undefined;
}

/**
 * Etapa 157: regras chegam como `regras: { transportadoras_proibidas,
 * transportadora_preferida, carga_fragil, carga_volumosa }`. Campo invalido e
 * ignorado em vez de derrubar a cotacao — regra e preferencia, nao requisito.
 */
export function parseRegrasDePreferencia(
  body: Record<string, unknown>,
): RegrasDePreferencia | undefined {
  const bruto = body["regras"];
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) {
    return undefined;
  }
  const dados = bruto as Record<string, unknown>;
  const preferida = dados["transportadora_preferida"];
  const regras: RegrasDePreferencia = {
    transportadorasProibidas: listaDeTextos(dados["transportadoras_proibidas"]),
    transportadoraPreferida:
      typeof preferida === "string" && preferida.trim() !== ""
        ? preferida.trim()
        : undefined,
    cargaFragil: dados["carga_fragil"] === true,
    cargaVolumosa: dados["carga_volumosa"] === true,
  };
  const vazia =
    !regras.transportadorasProibidas && !regras.transportadoraPreferida &&
    !regras.cargaFragil && !regras.cargaVolumosa;
  return vazia ? undefined : regras;
}

const parseRegras = parseRegrasDePreferencia;
