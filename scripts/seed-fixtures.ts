// Senha padrao dos usuarios de seed (somente ambiente de dev).
export const SENHA_PADRAO = "LoggiFlow@2026";

// Dados ficticios e geradores deterministicos dos seeders (semente fixa).
// Separado de seed-database.ts para respeitar o limite de 400 linhas (max-lines).

export const NOW = () => new Date().toISOString();
export const DAYS_AGO = (n: number) =>
  new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
export const DAYS_AHEAD = (n: number) =>
  new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();

// Gerador com semente fixa (mulberry32): mesmos valores fictícios a cada execução e em
// qualquer banco, em vez de Math.random (que mudava telefones e escolhas a cada rodada).
export let estadoAleatorio = 20261202;
export const aleatorio = (): number => {
  estadoAleatorio = (estadoAleatorio + 0x6d2b79f5) >>> 0;
  let t = estadoAleatorio;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const pick = <T>(arr: readonly T[]): T =>
  arr[Math.floor(aleatorio() * arr.length)];

// CNPJ fake (apenas para preencher campo — não é válido de verdade).
// Fixo por (série, índice): é a chave que impede duplicar a cada execução.
export const fakeCNPJ = (serie: number, indice: number): string =>
  `99.${String(serie).padStart(3, "0")}.${String(indice).padStart(3, "0")}/0001-00`;

export const fakePhone = (): string =>
  `(${10 + Math.floor(aleatorio() * 89)})${Math.floor(aleatorio() * 90000) + 10000}-${Math.floor(aleatorio() * 9000) + 1000}`;

export const REAL_NAMES = [
  "Ana Silva",
  "Carlos Mendes",
  "Mariana Costa",
  "Pedro Almeida",
  "Juliana Rocha",
  "Rafael Santos",
  "Beatriz Lima",
  "Lucas Oliveira",
  "Fernanda Souza",
  "Diego Ferreira",
  "Camila Ribeiro",
  "Bruno Cardoso",
];

export const COMPANY_RAZOES = [
  "Indústria Aurora Ltda",
  "Comércio Estrela do Sul S.A.",
  "Logística Phoenix ME",
  "Distribuidora Atlas Ltda",
  "Transportes Vanguarda S.A.",
  "Comércio Delta Ltda",
  "Indústria Sigma Eireli",
  "Logística Beta S.A.",
  "Distribuidora Omega ME",
  "Comércio Polaris Ltda",
  "Indústria Nebula S.A.",
  "Logística Cosmos ME",
];

export const COMPANY_FANTASIAS = [
  "Aurora",
  "Estrela Sul",
  "PhoenixLog",
  "Atlas",
  "Vanguarda",
  "Delta",
  "Sigma",
  "BetaLog",
  "Omega",
  "Polaris",
  "Nebula",
  "Cosmos",
];

export const CIDADES_BRASIL = [
  ["São Paulo", "SP"],
  ["Rio de Janeiro", "RJ"],
  ["Belo Horizonte", "MG"],
  ["Curitiba", "PR"],
  ["Porto Alegre", "RS"],
  ["Salvador", "BA"],
  ["Fortaleza", "CE"],
  ["Brasília", "DF"],
  ["Recife", "PE"],
  ["Goiânia", "GO"],
  ["Manaus", "AM"],
  ["Florianópolis", "SC"],
  ["Vitória", "ES"],
  ["Campinas", "SP"],
  ["Santos", "SP"],
  ["Niterói", "RJ"],
  ["Juiz de Fora", "MG"],
];

export const STATUS_ENVIO = [
  "aguardando_producao",
  "pronto_despacho",
  "cotacao_frete",
  "nf_emitida",
  "despachado",
  "em_transito",
  "saiu_entrega",
  "entregue",
  "ocorrencia",
  "finalizado",
] as const;
