import type { AlertaCusto } from "@/hooks/logistics/useCostAlerts";

export type TipoAlertaCusto = AlertaCusto["tipo"];

export const ROTULO_TIPO_ALERTA: Record<TipoAlertaCusto, string> = {
  global: "Global (todas as entregas)",
  transportadora: "Por transportadora",
  rota: "Por estado de destino",
};

/** Estado do formulário do alerta: números como texto, para o usuário poder digitar. */
export interface AlertaCustoFormValues {
  tipo: TipoAlertaCusto;
  transportadora_id: string;
  estado_destino: string;
  limite_mensal: string;
  limite_por_entrega: string;
  notificar_percentual: string;
  ativo: boolean;
}

/** Valores iniciais de um alerta novo (80% é o default da coluna). */
export const ALERTA_CUSTO_NOVO: AlertaCustoFormValues = {
  tipo: "global",
  transportadora_id: "",
  estado_destino: "",
  limite_mensal: "",
  limite_por_entrega: "",
  notificar_percentual: "80",
  ativo: true,
};

/** Colunas de `alertas_custo` que o formulário grava. */
export interface AlertaCustoEdicao {
  tipo: TipoAlertaCusto;
  transportadora_id: string | null;
  estado_destino: string | null;
  limite_mensal: number;
  limite_por_entrega: number | null;
  notificar_percentual: number;
  ativo: boolean;
}

export type ErrosAlertaCusto = Partial<
  Record<keyof AlertaCustoFormValues, string>
>;

export const ESTADOS_ALERTA_CUSTO = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export function alertaParaForm(a: AlertaCusto): AlertaCustoFormValues {
  return {
    tipo: a.tipo,
    transportadora_id: a.transportadora_id ?? "",
    estado_destino: a.estado_destino ?? "",
    limite_mensal: String(a.limite_mensal),
    limite_por_entrega:
      a.limite_por_entrega == null ? "" : String(a.limite_por_entrega),
    notificar_percentual: String(a.notificar_percentual),
    ativo: a.ativo,
  };
}

function lerNumero(texto: string): number {
  const limpo = texto.trim().replace(",", ".");
  return limpo === "" ? NaN : Number(limpo);
}

/**
 * Valida o formulário e monta o payload. Só o que o tipo usa é gravado: um
 * alerta "global" não carrega transportadora nem estado de um tipo anterior.
 */
export function validarAlertaCusto(
  form: AlertaCustoFormValues,
):
  | { ok: true; payload: AlertaCustoEdicao }
  | { ok: false; erros: ErrosAlertaCusto } {
  const erros: ErrosAlertaCusto = {};

  const limiteMensal = lerNumero(form.limite_mensal);
  if (!Number.isFinite(limiteMensal) || limiteMensal <= 0) {
    erros.limite_mensal = "Informe um limite mensal maior que zero.";
  }

  let limitePorEntrega: number | null = null;
  if (form.limite_por_entrega.trim() !== "") {
    limitePorEntrega = lerNumero(form.limite_por_entrega);
    if (!Number.isFinite(limitePorEntrega) || limitePorEntrega <= 0) {
      erros.limite_por_entrega =
        "Informe um valor maior que zero ou deixe vazio.";
    }
  }

  const percentual = lerNumero(form.notificar_percentual);
  if (!Number.isInteger(percentual) || percentual < 1 || percentual > 100) {
    erros.notificar_percentual = "Informe um percentual inteiro entre 1 e 100.";
  }

  if (form.tipo === "transportadora" && !form.transportadora_id) {
    erros.transportadora_id = "Selecione a transportadora.";
  }
  if (form.tipo === "rota" && !form.estado_destino) {
    erros.estado_destino = "Selecione o estado de destino.";
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros };

  return {
    ok: true,
    payload: {
      tipo: form.tipo,
      transportadora_id:
        form.tipo === "transportadora" ? form.transportadora_id : null,
      estado_destino: form.tipo === "rota" ? form.estado_destino : null,
      limite_mensal: limiteMensal,
      limite_por_entrega: limitePorEntrega,
      notificar_percentual: percentual,
      ativo: form.ativo,
    },
  };
}
