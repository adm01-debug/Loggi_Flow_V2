/**
 * Etapa 047 do PLANO_TRANSPORTADORAS_200_ETAPAS: custo por km e por kg da
 * cotacao. Serve para comparar transportadoras na mesma rota (fase 14) - sem
 * distancia ou sem peso o indicador simplesmente nao existe, nunca e estimado.
 */
import { formatDecimalNumber } from "@/lib/formatters";

export function custoPorDistancia(
  valor: number | null | undefined,
  distanciaKm: number | null | undefined,
): number | undefined {
  const preco = Number(valor);
  const km = Number(distanciaKm);
  if (!Number.isFinite(preco) || !Number.isFinite(km)) return undefined;
  if (preco <= 0 || km <= 0) return undefined;
  return preco / km;
}

export function custoPorPeso(
  valor: number | null | undefined,
  pesoKg: number | null | undefined,
): number | undefined {
  const preco = Number(valor);
  const peso = Number(pesoKg);
  if (!Number.isFinite(preco) || !Number.isFinite(peso)) return undefined;
  if (preco <= 0 || peso <= 0) return undefined;
  return preco / peso;
}

/** Indicador em reais para a tela: `R$ 1,50/km` (ate 3 casas, sem centavos irrelevantes). */
export function formatarIndicador(valor: number | undefined, sufixo: string): string | undefined {
  if (valor === undefined) return undefined;
  // Etapa 141: o "R$" sai do formatador unico, com o mesmo espaco de sempre.
  const numero = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(valor);
  return `R$ ${numero}${sufixo}`;
}