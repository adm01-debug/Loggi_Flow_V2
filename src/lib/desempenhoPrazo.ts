/**
 * Etapa 092 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS — % no prazo.
 *
 * "No prazo" compara a data de entrega efetiva com a previsão: entregou até a
 * previsão, está no prazo; entregou depois, está fora. Entrega sem previsão
 * **não entra na conta** (não dá para dizer se cumpriu um prazo que ninguém
 * prometeu) e entrega ainda em trânsito também não — a nota é sobre o que já
 * fechou, senão o mês corrente apareceria sempre pior do que é.
 *
 * Recorte de UF: a **UF do cadastro do cliente** (`clientes.estado`), porque
 * `entregas.endereco_entrega` é texto livre e não há coluna de UF do destino.
 * O rótulo na tela diz isso — a nota não finge saber o destino real.
 *
 * O recorte por **rota** que o plano pede fica de fora: não existe campo de
 * rota em `entregas`; inventar um a partir do endereço livre daria número
 * errado com cara de certo.
 */

export interface EntregaParaPrazo {
  /** UF do cadastro do cliente; `null` quando o cliente não tem estado. */
  readonly uf?: string | null;
  /** Previsão prometida (ISO). Sem ela a entrega não entra na conta. */
  readonly previsao?: string | null;
  /** Entrega efetiva (ISO). Sem ela a entrega ainda não fechou. */
  readonly entregueEm?: string | null;
  readonly transportadora?: string | null;
}

export interface FatiaDePrazo {
  /** UF, mês (`AAAA-MM`) ou nome da transportadora. */
  readonly chave: string;
  readonly noPrazo: number;
  readonly atrasadas: number;
  readonly total: number;
  /** 0 a 100, arredondado a 1 casa. `null` quando não há entrega fechada. */
  readonly percentualNoPrazo: number | null;
}

function instante(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const ms = Date.parse(valor);
  return Number.isNaN(ms) ? null : ms;
}

/** `true` quando a entrega fechou e dá para julgar o prazo dela. */
export function contaParaPrazo(entrega: EntregaParaPrazo): boolean {
  return (
    instante(entrega.previsao) !== null && instante(entrega.entregueEm) !== null
  );
}

/** `true` só quando entregou depois da previsão. */
export function entregouAtrasada(entrega: EntregaParaPrazo): boolean {
  const previsao = instante(entrega.previsao);
  const entregue = instante(entrega.entregueEm);
  if (previsao === null || entregue === null) return false;
  return entregue > previsao;
}

function percentual(noPrazo: number, total: number): number | null {
  if (total === 0) return null;
  return Math.round((noPrazo / total) * 1000) / 10;
}

function agrupar(
  entregas: readonly EntregaParaPrazo[],
  chaveDe: (entrega: EntregaParaPrazo) => string | null,
): FatiaDePrazo[] {
  const contagem = new Map<string, { noPrazo: number; atrasadas: number }>();
  for (const entrega of entregas) {
    if (!contaParaPrazo(entrega)) continue;
    const chave = chaveDe(entrega);
    if (chave === null) continue;
    const atual = contagem.get(chave) ?? { noPrazo: 0, atrasadas: 0 };
    if (entregouAtrasada(entrega)) atual.atrasadas += 1;
    else atual.noPrazo += 1;
    contagem.set(chave, atual);
  }
  return [...contagem.entries()]
    .map(([chave, { noPrazo, atrasadas }]) => ({
      chave,
      noPrazo,
      atrasadas,
      total: noPrazo + atrasadas,
      percentualNoPrazo: percentual(noPrazo, noPrazo + atrasadas),
    }))
    .sort((a, b) => a.chave.localeCompare(b.chave));
}

/** `AAAA-MM` da entrega efetiva, no fuso de São Paulo (o da operação). */
export function mesDaEntrega(entrega: EntregaParaPrazo): string | null {
  const ms = instante(entrega.entregueEm);
  if (ms === null) return null;
  const partes = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(ms));
  return partes.slice(0, 7);
}

export function desempenhoPorUf(
  entregas: readonly EntregaParaPrazo[],
): FatiaDePrazo[] {
  return agrupar(entregas, (e) => {
    const uf = (e.uf ?? "").trim().toUpperCase();
    return uf === "" ? null : uf;
  });
}

export function desempenhoPorMes(
  entregas: readonly EntregaParaPrazo[],
): FatiaDePrazo[] {
  return agrupar(entregas, mesDaEntrega);
}

export function desempenhoPorTransportadora(
  entregas: readonly EntregaParaPrazo[],
): FatiaDePrazo[] {
  return agrupar(entregas, (e) => {
    const nome = (e.transportadora ?? "").trim();
    return nome === "" ? null : nome;
  });
}

/** Total geral — o número que vai no topo do painel. */
export function desempenhoGeral(
  entregas: readonly EntregaParaPrazo[],
): FatiaDePrazo {
  const fechadas = entregas.filter(contaParaPrazo);
  const atrasadas = fechadas.filter(entregouAtrasada).length;
  const noPrazo = fechadas.length - atrasadas;
  return {
    chave: "geral",
    noPrazo,
    atrasadas,
    total: fechadas.length,
    percentualNoPrazo: percentual(noPrazo, fechadas.length),
  };
}
