/**
 * Etapa 068: validade do link assinado do comprovante.
 *
 * O Storage devolve uma URL de 365 dias; o cliente precisa saber ate quando
 * ela funciona para nao cair num 400 no meio de uma disputa. O prazo real vem
 * do `exp` do JWT em `?token=`, entao lemos dali em vez de assumir a constante.
 */

export const DIAS_VALIDADE_LINK = 365;

function payloadDoToken(url: string): Record<string, unknown> | null {
  try {
    const token = new URL(url).searchParams.get("token");
    if (!token) return null;
    const [, corpo] = token.split(".");
    if (!corpo) return null;
    const base64 = corpo.replace(/-/g, "+").replace(/_/g, "/");
    const json =
      typeof atob === "function"
        ? atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))
        : "";
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

/** Data de validade do link assinado, ou `null` quando nao da para ler. */
export function validadeDoLinkAssinado(
  url: string | null | undefined,
): Date | null {
  if (!url) return null;
  const payload = payloadDoToken(url);
  const exp = payload?.exp;
  if (typeof exp !== "number" || !Number.isFinite(exp)) return null;
  const data = new Date(exp * 1000);
  return Number.isNaN(data.getTime()) ? null : data;
}

/** `true` quando o link ja venceu (ou nao tem prazo legivel). */
export function linkDoComprovanteVencido(
  url: string | null | undefined,
  agora: Date = new Date(),
): boolean {
  const validade = validadeDoLinkAssinado(url);
  if (!validade) return false;
  return validade.getTime() <= agora.getTime();
}

/** Texto para a tela publica: validade legivel ou aviso de vencimento. */
export function mensagemDeValidadeDoLink(
  url: string | null | undefined,
  agora: Date = new Date(),
): string {
  const validade = validadeDoLinkAssinado(url);
  if (!validade) return "Disponivel para visualizacao";
  if (validade.getTime() <= agora.getTime()) {
    return "Link vencido — solicite um novo ao atendimento";
  }
  const dia = validade.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `Disponivel ate ${dia}`;
}
