/**
 * Dossie de renegociacao de tabela (etapa 107).
 *
 * Consolida, por transportadora: volume, concentracao do gasto, UFs atendidas,
 * prazo cumprido e frete medio. Compara transportadoras dentro da mesma UF
 * para mostrar onde existe alternativa mais barata na mesma rota.
 */
import { pesoCobrado, type EntregaParaCusto } from "./custosFrete";

export interface EntregaDoDossie extends EntregaParaCusto {
  previsao_entrega?: string | null;
  data_entrega_efetiva?: string | null;
  transportadora?: {
    id?: string | null;
    nome_fantasia?: string | null;
  } | null;
}

export interface LinhaTransportadora {
  transportadora_id: string;
  transportadora_nome: string;
  entregas: number;
  frete_total: number;
  frete_medio: number;
  custo_por_kg: number | null;
  peso_kg: number;
  ufs: string[];
  prazo_cumprido_pct: number | null;
  entregas_com_prazo: number;
  concentracao_pct: number;
}

export interface ComparacaoNaRota {
  uf: string;
  transportadoras: Array<{
    transportadora_nome: string;
    entregas: number;
    frete_medio: number;
  }>;
  mais_barata: string | null;
  diferenca_pct: number | null;
}

const ufDe = (e: EntregaDoDossie): string | null => e.cliente?.estado ?? null;

const entregueNoPrazo = (e: EntregaDoDossie): boolean | null => {
  if (!e.previsao_entrega || !e.data_entrega_efetiva) return null;
  const previsao = new Date(e.previsao_entrega).getTime();
  const efetiva = new Date(e.data_entrega_efetiva).getTime();
  if (Number.isNaN(previsao) || Number.isNaN(efetiva)) return null;
  return efetiva <= previsao;
};

export function montarDossie(
  entregas: EntregaDoDossie[] | null | undefined,
): LinhaTransportadora[] {
  if (!entregas?.length) return [];

  interface Acumulado {
    nome: string;
    entregas: number;
    frete: number;
    peso: number;
    ufs: Set<string>;
    comPrazo: number;
    noPrazo: number;
  }

  const mapa = new Map<string, Acumulado>();
  let freteGeral = 0;

  entregas.forEach((e) => {
    const id = e.transportadora?.id;
    const valor = Number(e.valor_frete ?? 0);
    if (!id || valor <= 0) return;

    const atual = mapa.get(id) ?? {
      nome: e.transportadora?.nome_fantasia ?? "Sem nome",
      entregas: 0,
      frete: 0,
      peso: 0,
      ufs: new Set<string>(),
      comPrazo: 0,
      noPrazo: 0,
    };

    atual.entregas += 1;
    atual.frete += valor;
    atual.peso += pesoCobrado(e);
    freteGeral += valor;

    const uf = ufDe(e);
    if (uf) atual.ufs.add(uf);

    const prazo = entregueNoPrazo(e);
    if (prazo !== null) {
      atual.comPrazo += 1;
      if (prazo) atual.noPrazo += 1;
    }

    mapa.set(id, atual);
  });

  return Array.from(mapa.entries())
    .map(([id, d]) => ({
      transportadora_id: id,
      transportadora_nome: d.nome,
      entregas: d.entregas,
      frete_total: d.frete,
      frete_medio: d.frete / d.entregas,
      custo_por_kg: d.peso > 0 ? d.frete / d.peso : null,
      peso_kg: d.peso,
      ufs: Array.from(d.ufs).sort(),
      prazo_cumprido_pct:
        d.comPrazo > 0 ? (d.noPrazo / d.comPrazo) * 100 : null,
      entregas_com_prazo: d.comPrazo,
      concentracao_pct: freteGeral > 0 ? (d.frete / freteGeral) * 100 : 0,
    }))
    .sort((a, b) => b.frete_total - a.frete_total);
}

export function compararNaRota(
  entregas: EntregaDoDossie[] | null | undefined,
  minimoEntregas = 2,
): ComparacaoNaRota[] {
  if (!entregas?.length) return [];

  const porUf = new Map<
    string,
    Map<string, { nome: string; entregas: number; frete: number }>
  >();

  entregas.forEach((e) => {
    const uf = ufDe(e);
    const id = e.transportadora?.id;
    const valor = Number(e.valor_frete ?? 0);
    if (!uf || !id || valor <= 0) return;

    const doUf = porUf.get(uf) ?? new Map();
    const atual = doUf.get(id) ?? {
      nome: e.transportadora?.nome_fantasia ?? "Sem nome",
      entregas: 0,
      frete: 0,
    };
    atual.entregas += 1;
    atual.frete += valor;
    doUf.set(id, atual);
    porUf.set(uf, doUf);
  });

  const resultado: ComparacaoNaRota[] = [];

  porUf.forEach((transportadoras, uf) => {
    const elegiveis = Array.from(transportadoras.entries())
      .filter(([, d]) => d.entregas >= minimoEntregas)
      .map(([, d]) => ({
        transportadora_nome: d.nome,
        entregas: d.entregas,
        frete_medio: d.frete / d.entregas,
      }))
      .sort((a, b) => a.frete_medio - b.frete_medio);

    if (elegiveis.length === 0) return;

    const barata = elegiveis[0];
    const cara = elegiveis[elegiveis.length - 1];
    const diferenca =
      elegiveis.length > 1 && barata.frete_medio > 0
        ? ((cara.frete_medio - barata.frete_medio) / barata.frete_medio) * 100
        : null;

    resultado.push({
      uf,
      transportadoras: elegiveis,
      mais_barata: barata.transportadora_nome,
      diferenca_pct: diferenca,
    });
  });

  return resultado.sort((a, b) => a.uf.localeCompare(b.uf));
}
