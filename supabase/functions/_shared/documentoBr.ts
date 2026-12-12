/**
 * Documento, CEP e cubagem brasileiros na borda dos adaptadores — etapas
 * 021/023/024/026 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
 *
 * Motivo de existir: a API da Braspress recusa CNPJ com dígito verificador
 * errado, CEP com 7 dígitos e cubagem fora de unidade — e cada recusa custa
 * uma chamada de rede que já dava para evitar. A validação acontece aqui,
 * em módulo puro, antes de qualquer `fetch`.
 *
 * Tudo que sai daqui é string com zeros à esquerda preservados (achado B4 do
 * MCP enviado: CEP `01310100` virando `1310100` porque passou por `number`).
 */

/** Dígitos de qualquer entrada, sem máscara. `null`/`undefined` viram "". */
export function somenteDigitos(valor: unknown): string {
  return String(valor ?? "").replace(/\D/g, "");
}

/**
 * Documento/CEP no tamanho exato: completa com zero à esquerda (o caso do CEP
 * 1310100) e trunca à esquerda quando vem com lixo antes. Não julga validade —
 * para isso existem `validarCpf`/`validarCnpj`/`validarCep`.
 */
export function documentoOuCep(valor: unknown, tamanho: number): string {
  return somenteDigitos(valor).padStart(tamanho, "0").slice(-tamanho);
}

function digitosRepetidos(digitos: string): boolean {
  return /^(\d)\1*$/.test(digitos);
}

/** CPF com 11 dígitos e os dois verificadores corretos. */
export function validarCpf(valor: unknown): boolean {
  const digitos = somenteDigitos(valor);
  if (digitos.length !== 11 || digitosRepetidos(digitos)) return false;
  const numeros = digitos.split("").map(Number);
  const primeiro = numeros.slice(0, 9).reduce(
    (soma, numero, indice) => soma + numero * (10 - indice),
    0,
  );
  const restoPrimeiro = (primeiro * 10) % 11;
  if ((restoPrimeiro === 10 ? 0 : restoPrimeiro) !== numeros[9]) return false;
  const segundo = numeros.slice(0, 10).reduce(
    (soma, numero, indice) => soma + numero * (11 - indice),
    0,
  );
  const restoSegundo = (segundo * 10) % 11;
  return (restoSegundo === 10 ? 0 : restoSegundo) === numeros[10];
}

const PESOS_CNPJ_PRIMEIRO = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const PESOS_CNPJ_SEGUNDO = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

function digitoCnpj(numeros: readonly number[], pesos: readonly number[]): number {
  const soma = numeros.reduce(
    (total, numero, indice) => total + numero * pesos[indice],
    0,
  );
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** CNPJ com 14 dígitos e os dois verificadores corretos (aceita o alfanumérico novo só em dígitos). */
export function validarCnpj(valor: unknown): boolean {
  const digitos = somenteDigitos(valor);
  if (digitos.length !== 14 || digitosRepetidos(digitos)) return false;
  const numeros = digitos.split("").map(Number);
  const primeiro = digitoCnpj(numeros.slice(0, 12), PESOS_CNPJ_PRIMEIRO);
  if (primeiro !== numeros[12]) return false;
  const segundo = digitoCnpj(
    [...numeros.slice(0, 12), primeiro],
    PESOS_CNPJ_SEGUNDO,
  );
  return segundo === numeros[13];
}

/** CPF ou CNPJ válido, pelo tamanho. */
export function documentoValido(valor: unknown): boolean {
  const digitos = somenteDigitos(valor);
  if (digitos.length === 11) return validarCpf(digitos);
  if (digitos.length === 14) return validarCnpj(digitos);
  return false;
}

/**
 * CEP de 8 dígitos. A faixa `00000000`–`00999999` não é CEP real: é o que
 * aparece quando alguém grava zero no lugar de "não informado", e a API
 * responde "não atende" em vez de "CEP inválido".
 */
export function validarCep(valor: unknown): boolean {
  const digitos = somenteDigitos(valor);
  if (digitos.length !== 8 || digitosRepetidos(digitos)) return false;
  return Number(digitos) >= 1000000;
}

/**
 * Medidas de cubagem em metros. A entrada aceita centímetros explicitamente
 * (`unidade: "cm"`), que é a unidade em que o Loggi Flow cadastra caixa; 67 cm
 * vira 0,67 m (etapa 023). Sem unidade, o valor é lido como metro — é o que a
 * API espera e evita adivinhar escala por magnitude.
 */
export interface MedidaCubagem {
  comprimento: number;
  largura: number;
  altura: number;
  volumes: number;
  unidade?: "cm" | "m";
}

export interface CubagemEmMetros {
  comprimento: number;
  largura: number;
  altura: number;
  volumes: number;
}

function emMetros(valor: number, unidade: "cm" | "m"): number {
  if (!Number.isFinite(valor) || valor <= 0) return 0;
  const metros = unidade === "cm" ? valor / 100 : valor;
  // Duas casas: a API da Braspress trabalha em centímetro de precisão.
  return Math.round(metros * 100) / 100;
}

export function cubagemEmMetros(itens: readonly MedidaCubagem[]): CubagemEmMetros[] {
  return itens.map((item) => ({
    comprimento: emMetros(item.comprimento, item.unidade ?? "m"),
    largura: emMetros(item.largura, item.unidade ?? "m"),
    altura: emMetros(item.altura, item.unidade ?? "m"),
    volumes: Math.max(0, Math.trunc(item.volumes)),
  }));
}
