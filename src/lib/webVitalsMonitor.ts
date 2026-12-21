/**
 * Etapa 175: buffer em memoria das metricas de Web Vitals da sessao.
 *
 * O `telemetry_logs` so recebe o que passa dos limites (LCP > 2,5 s, INP > 200 ms
 * e CLS > 0,1), entao ler so a tabela deixava o painel vazio quando o app estava
 * rapido. O monitor guarda a metrica mais recente de cada tipo por rota para o
 * painel mostrar LCP/INP/CLS por tela em tempo real, sem depender de banco.
 */

export type WebVitalMetric = "LCP" | "INP" | "CLS";

export interface WebVitalMedicao {
  metric: WebVitalMetric;
  value: number;
  rota: string;
  quando: number;
}

const LIMITE_MEDICOES = 240;
const LIMITE_ROTAS = 40;

let medicoes: WebVitalMedicao[] = [];
const ouvintes = new Set<() => void>();
let snapshot: WebVitalMedicao[] = [];

function publicar() {
  snapshot = medicoes;
  ouvintes.forEach((ouvinte) => ouvinte());
}

export function registrarWebVital(medicao: WebVitalMedicao) {
  if (!Number.isFinite(medicao.value)) return;
  const semEsta = medicoes.filter(
    (atual) => !(atual.metric === medicao.metric && atual.rota === medicao.rota),
  );
  const proximo = [...semEsta, medicao];
  // Guarda o historico curto da sessao (para p75) e um teto de rotas distintas.
  const rotas = Array.from(new Set(proximo.map((item) => item.rota))).slice(-LIMITE_ROTAS);
  const rotasPermitidas = new Set(rotas);
  medicoes = proximo
    .filter((item) => rotasPermitidas.has(item.rota))
    .slice(-LIMITE_MEDICOES);
  publicar();
}

export function assinarWebVitals(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function obterWebVitals(): WebVitalMedicao[] {
  return snapshot;
}

/** Usado nos testes e ao sair da conta: limpa a sessao. */
export function limparWebVitals() {
  if (medicoes.length === 0) return;
  medicoes = [];
  publicar();
}
