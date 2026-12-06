/**
 * Normaliza o link de rastreio da transportadora gravado em
 * `entregas.link_rastreamento`. Campo vazio apaga a coluna; qualquer coisa que
 * nao seja http/https e recusada, porque esse endereco e aberto pelo cliente
 * final na tela publica de rastreio (`javascript:` ou `data:` ali seria um
 * link hostil servido pelo nosso dominio).
 */
export type LinkRastreioNormalizado =
  { ok: true; valor: string | null } | { ok: false };

export function normalizarLinkRastreio(
  texto: string | null | undefined,
): LinkRastreioNormalizado {
  const limpo = (texto ?? "").trim();
  if (!limpo) return { ok: true, valor: null };

  let endereco: URL;
  try {
    endereco = new URL(limpo);
  } catch {
    return { ok: false };
  }
  if (endereco.protocol !== "http:" && endereco.protocol !== "https:") {
    return { ok: false };
  }
  return { ok: true, valor: endereco.toString() };
}
