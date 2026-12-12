/**
 * Etapa 041 — fechamento da cotação: campos obrigatórios e protocolo.
 *
 * O TMS só gera cotação com protocolo quando o pedido está fechado, e o
 * protocolo é a chave que liga a cotação ao envio em
 * `envios_transportadora`. Antes disso o código mandava o body cru e o número
 * devolvido pela RTE morria no log da Edge.
 *
 * Módulo puro: sem I/O, testável em `cotacaoFechamento.test.ts`.
 */

/** Campos que a RTE exige para gerar cotação com protocolo. */
export const CAMPOS_DO_FECHAMENTO = [
  { chave: "RecipientTaxIdRegistration", rotulo: "CNPJ do destinatário" },
  { chave: "ContactName", rotulo: "nome do contato" },
  { chave: "ContactPhone", rotulo: "telefone do contato" },
] as const;

/** Só dígitos, do jeito que a RTE espera. */
export function somenteDigitos(valor: unknown): string {
  return typeof valor === "string" || typeof valor === "number"
    ? String(valor).replace(/\D/g, "")
    : "";
}

function preenchido(valor: unknown): boolean {
  return typeof valor === "string"
    ? valor.trim().length > 0
    : typeof valor === "number" && Number.isFinite(valor);
}

/**
 * Lista os rótulos que faltam no body. Vazio = body completo.
 *
 * CNPJ vale quando tem 11 (CPF) ou 14 (CNPJ) dígitos: a RTE aceita pessoa
 * física como destinatário, e recusar CPF bloquearia venda para PF.
 */
export function camposFaltando(
  body: Record<string, unknown>,
): string[] {
  const faltando: string[] = [];
  for (const campo of CAMPOS_DO_FECHAMENTO) {
    const valor = body[campo.chave];
    const digits = campo.chave.endsWith("TaxIdRegistration")
      ? somenteDigitos(valor)
      : null;
    const ok = digits === null
      ? preenchido(valor)
      : digits.length === 11 || digits.length === 14;
    if (!ok) faltando.push(campo.rotulo);
  }
  return faltando;
}

/** Mensagem única usada pela Edge no 422. */
export function mensagemDeFechamentoIncompleto(faltando: readonly string[]): string {
  if (faltando.length === 0) return "";
  const lista = faltando.join(", ");
  return `Cotação com protocolo exige ${lista}. Sem isso a RTE devolve cotação sem número e o envio fica sem rastreio.`;
}

const CHAVES_DO_PROTOCOLO = [
  "ProtocolNumber",
  "protocolNumber",
  "Protocol",
  "protocol",
] as const;

/**
 * Extrai o `ProtocolNumber` da resposta da RTE, que vem em formatos diferentes
 * conforme o endpoint (`data`, `Data`, `Result`, corpo cru).
 */
export function protocoloDaResposta(resposta: unknown): string | null {
  const fila: unknown[] = [resposta];
  const visitados = new Set<unknown>();
  let profundidade = 0;
  while (fila.length > 0 && profundidade < 200) {
    const atual = fila.shift();
    profundidade += 1;
    if (!atual || typeof atual !== "object") continue;
    if (visitados.has(atual)) continue;
    visitados.add(atual);
    const registro = atual as Record<string, unknown>;
    for (const chave of CHAVES_DO_PROTOCOLO) {
      const valor = registro[chave];
      if (typeof valor === "string" && valor.trim()) return valor.trim();
      if (typeof valor === "number" && Number.isFinite(valor)) {
        return String(valor);
      }
    }
    for (const valor of Object.values(registro)) {
      if (valor && typeof valor === "object") fila.push(valor);
    }
  }
  return null;
}
