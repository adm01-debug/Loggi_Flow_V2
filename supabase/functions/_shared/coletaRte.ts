/**
 * Etapa 079: leitura da coleta que a RTE devolve em `getpickupbyprotocol`.
 *
 * Os nomes de campo variam entre rotas (PascalCase do SOAP legado e camelCase
 * do gateway novo), entao cada dado tem uma lista de chaves aceitas. Nada e
 * inferido: campo ausente sai `null`.
 */

export interface DadosDaColetaRte {
  protocolo: string | null;
  status: string | null;
  motorista: string | null;
  placa: string | null;
  setor: string | null;
  horarioLimite: string | null;
  tipoBaixa: string | null;
}

type Registro = Record<string, unknown>;

function primeiro(registro: Registro, chaves: string[]): string | null {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (typeof valor === "string" && valor.trim()) return valor.trim();
    if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  }
  return null;
}

export function dadosDaColetaRte(payload: unknown): DadosDaColetaRte {
  const registro = (
    payload && typeof payload === "object" ? payload : {}
  ) as Registro;
  // A edge embrulha a resposta em `{ data: ... }` quando ha fallback.
  const interno = (
    registro.data && typeof registro.data === "object" ? registro.data : registro
  ) as Registro;

  return {
    protocolo: primeiro(interno, ["Protocol", "protocol", "ProtocolNumber"]),
    status: primeiro(interno, ["Status", "status", "Situation"]),
    motorista: primeiro(interno, [
      "DriverName",
      "driverName",
      "Driver",
      "MotoristName",
    ]),
    placa: primeiro(interno, [
      "VehiclePlate",
      "vehiclePlate",
      "Plate",
      "LicensePlate",
    ]),
    setor: primeiro(interno, ["Sector", "sector", "SectorName", "Unit"]),
    horarioLimite: primeiro(interno, [
      "LimitTime",
      "limitTime",
      "LimitHour",
      "PickupLimitTime",
    ]),
    tipoBaixa: primeiro(interno, [
      "TypeOfBaixa",
      "typeOfBaixa",
      "BaixaType",
      "OccurrenceDescription",
    ]),
  };
}

/** `true` quando ha algum dado operacional para mostrar. */
export function temDadosOperacionais(dados: DadosDaColetaRte): boolean {
  return Boolean(
    dados.motorista || dados.placa || dados.setor || dados.horarioLimite || dados.tipoBaixa,
  );
}
