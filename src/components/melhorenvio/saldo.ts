/** A API do Melhor Envio devolve dinheiro como número, "1234.56" ou "1.234,56". */
export function lerValorME(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string" || !valor.trim()) return null;
  const texto = valor.trim();
  const numero = Number(
    texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto,
  );
  return Number.isFinite(numero) ? numero : null;
}

/** Soma dos fretes em reais, contada em centavos para não errar no arredondamento. */
export function somarFretes(itens: Array<{ price?: unknown }>): number {
  const centavos = itens.reduce(
    (soma, item) => soma + Math.round((lerValorME(item.price) ?? 0) * 100),
    0,
  );
  return centavos / 100;
}
