/**
 * Malha de atendimento da Rodonaves (`unittocity` gateway).
 *
 * O endpoint real é `getWithHallsByDestinationAddressAndCustomers`: ele não
 * aceita só CEP (como o `/api/v1/unittocity` antigo) — exige o endereço de
 * destino decomposto (cidade, UF, bairro) e os CNPJs consultados. A resposta
 * traz `Unit` (objeto com `Code`), não `UnitId`, e a lista de halls.
 *
 * ⚠ NÃO VERIFICADO: os nomes dos parâmetros foram inferidos do PascalCase da
 * família RTE e da descrição da etapa 004 do plano; nenhuma chamada real foi
 * feita (sem credenciais). O parse da resposta é tolerante a variações de shape
 * para não perder a cobertura quando o formato real diferir.
 */

export interface EnderecoMalha {
  zipCode: string;
  city: string;
  state: string;
  district: string;
}

export interface MalhaAtendida {
  covered: boolean | null;
  unitCode: string | null;
  unitName: string | null;
  ibgeCityCode: string | null;
  halls: unknown[];
}

const TEXTO = (valor: unknown): string =>
  typeof valor === "string" ? valor.trim() : "";

/** Achata `Data`/`Units`/registro solto num array de objetos. */
function registros(resposta: unknown): Record<string, unknown>[] {
  if (Array.isArray(resposta)) {
    return resposta.filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null,
    );
  }
  if (resposta && typeof resposta === "object") {
    const corpo = resposta as Record<string, unknown>;
    for (const chave of ["Data", "data", "Units", "units"]) {
      const lista = corpo[chave];
      if (Array.isArray(lista)) {
        return registros(lista);
      }
    }
    return [corpo];
  }
  return [];
}

function hallsDe(registro: Record<string, unknown>): unknown[] {
  for (const chave of ["Halls", "halls", "HallsByCustomer"]) {
    const valor = registro[chave];
    if (Array.isArray(valor)) return valor;
  }
  return [];
}

/**
 * Extrai cobertura do payload da malha. `covered` é `null` quando a resposta não
 * permite decidir (payload vazio) — quem chama decide se bloqueia ou não.
 */
export function extraiMalha(resposta: unknown): MalhaAtendida {
  const lista = registros(resposta);
  const primeiro = lista[0];
  if (!primeiro) {
    return {
      covered: null,
      unitCode: null,
      unitName: null,
      ibgeCityCode: null,
      halls: [],
    };
  }
  const unit = primeiro.Unit ?? primeiro.unit;
  const unitObj =
    typeof unit === "object" && unit !== null
      ? (unit as Record<string, unknown>)
      : (primeiro as Record<string, unknown>);
  const unitCode =
    TEXTO(unitObj.Code) || TEXTO(unitObj.code) || TEXTO(primeiro.Code) || null;
  const unitName =
    TEXTO(unitObj.Name) || TEXTO(unitObj.name) || TEXTO(primeiro.Name) || null;
  const ibgeCityCode =
    TEXTO(primeiro.IbgeCityCode) ||
    TEXTO(primeiro.ibgeCityCode) ||
    TEXTO(unitObj.IbgeCityCode) ||
    null;
  const halls = hallsDe(primeiro);
  return {
    covered: unitCode !== null || halls.length > 0,
    unitCode,
    unitName,
    ibgeCityCode,
    halls,
  };
}

/** Parâmetros do `getWithHallsByDestinationAddressAndCustomers`. */
export function parametrosMalha(
  endereco: EnderecoMalha,
  cnpjs: readonly string[],
): Record<string, string> {
  const params: Record<string, string> = {
    DestinationZipCode: endereco.zipCode,
    DestinationCityName: endereco.city,
    DestinationStateAbbreviation: endereco.state,
    DestinationDistrict: endereco.district,
  };
  if (cnpjs.length > 0) {
    params.CustomerTaxIdRegistrations = cnpjs.join(",");
  }
  return params;
}