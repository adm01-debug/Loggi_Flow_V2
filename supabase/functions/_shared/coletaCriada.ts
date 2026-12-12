/**
 * Etapa 076 do PLANO_TRANSPORTADORAS_200_ETAPAS: quando a coleta nasce na RTE
 * (manual ou por protocolo de cotacao), o id que a RTE devolve e o protocolo
 * precisam voltar para `coletas` — sem eles a operacao seguinte (consultar,
 * reagendar, cancelar) exige redigitar o protocolo na mao.
 *
 * A resposta da RTE aparece em duas grafias (PascalCase do SOAP legado e
 * camelCase do gateway); o leitor aceita as duas e nunca inventa valor.
 */

export interface ColetaCriadaRte {
  /** Id da coleta na RTE (`PickupId`, `pickupId`, `Id`...). */
  idRte: string | null;
  /** Protocolo de cotacao que originou a coleta. */
  protocolo: string | null;
}

function texto(valor: unknown): string | null {
  if (typeof valor === "string" && valor.trim() !== "") return valor.trim();
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return null;
}

/** Desembrulha `{ data: ... }` / `{ result: ... }` sem perder o objeto raiz. */
function corpo(resposta: unknown): Record<string, unknown> | null {
  if (!resposta || typeof resposta !== "object") return null;
  const bruto = resposta as Record<string, unknown>;
  for (const chave of ["data", "result", "Data", "Result"]) {
    const interno = bruto[chave];
    if (interno && typeof interno === "object" && !Array.isArray(interno)) {
      return interno as Record<string, unknown>;
    }
  }
  return bruto;
}

export function dadosDaColetaCriada(resposta: unknown): ColetaCriadaRte {
  const objeto = corpo(resposta);
  if (!objeto) return { idRte: null, protocolo: null };

  const idRte =
    texto(objeto.PickupId) ??
    texto(objeto.pickupId) ??
    texto(objeto.PickupID) ??
    texto(objeto.Id) ??
    texto(objeto.id) ??
    null;

  const protocolo =
    texto(objeto.ProtocolNumber) ??
    texto(objeto.protocolNumber) ??
    texto(objeto.Protocol) ??
    texto(objeto.protocol) ??
    null;

  return { idRte, protocolo };
}

/** `true` quando da para operar a coleta criada (tem id ou protocolo). */
export function coletaCriadaUtil(dados: ColetaCriadaRte): boolean {
  return dados.idRte !== null || dados.protocolo !== null;
}
