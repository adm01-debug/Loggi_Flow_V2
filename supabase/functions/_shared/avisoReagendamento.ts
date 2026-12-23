/**
 * Etapa 061 (item 3) / etapa 166 (itens 1 e 2): a RTE reagendou a entrega e o
 * cliente precisa saber ANTES de ir ao endereco na data antiga.
 *
 * Duas travas: sem data nova valida nao existe mensagem (nao avisamos o que nao
 * sabemos) e existe um teto de avisos por envio — cada reagendamento gera um
 * evento novo, e o cliente que reagenda tres vezes receberia uma mensagem por
 * dia util sem essa contagem.
 */

/** Teto de avisos de reagendamento por envio. */
export const LIMITE_AVISOS_POR_ENVIO = 3;

const DATA_ISO = /^\d{4}-\d{2}-\d{2}/;

/** Data ISO/`YYYY-MM-DD` para `DD/MM/AAAA`; `null` quando nao e data. */
export function dataCurta(iso: string | null | undefined): string | null {
  const texto = (iso ?? "").trim();
  if (!DATA_ISO.test(texto)) return null;
  const [ano, mes, dia] = texto.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

/** O envio ainda pode receber aviso, dado o que ja saiu. */
export function podeAvisarReagendamento(entrada: {
  jaEnviados: number;
  limite?: number;
}): boolean {
  const limite = entrada.limite ?? LIMITE_AVISOS_POR_ENVIO;
  if (!Number.isFinite(limite) || limite <= 0) return false;
  return (entrada.jaEnviados ?? 0) < limite;
}

/**
 * Texto enviado ao cliente. Devolve `null` quando nao ha data nova — mensagem
 * sem a data nova nao muda a decisao de ninguem.
 */
export function mensagemDeReagendamento(entrada: {
  numeroEntrega?: string | null;
  previsaoNova?: string | null;
  previsaoAnterior?: string | null;
  motivo?: string | null;
}): string | null {
  const nova = dataCurta(entrada.previsaoNova);
  if (!nova) return null;
  const anterior = dataCurta(entrada.previsaoAnterior);
  const linhas = [
    "\u{1F4E6} *Loggi Flow - Entrega reagendada*",
    "",
    entrada.numeroEntrega ? `Pedido: *${entrada.numeroEntrega}*` : null,
    anterior
      ? `A data anterior era *${anterior}*; a transportadora reagendou para *${nova}*.`
      : `A transportadora reagendou a entrega para *${nova}*.`,
    entrada.motivo ? `Motivo informado: ${entrada.motivo}` : null,
    "",
    "Nao e necessario ir ao endereco antes dessa data.",
  ];
  return linhas.filter((linha): linha is string => linha !== null).join("\n");
}
