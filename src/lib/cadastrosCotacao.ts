/**
 * Etapas E137 e E138: cadastro no banco das origens de despacho e das caixas
 * padrão. Regras puras (sem React e sem Supabase) para validar o formulário do
 * admin e sugerir a caixa na cotação.
 */
import {
  documentoValido,
  somenteDigitos,
  validarCep,
} from "../../supabase/functions/_shared/documentoBr.ts";

export interface OrigemDespacho {
  id: string;
  nome: string;
  uf: string;
  cep: string;
  cnpj: string;
}

export interface CaixaPadrao {
  id: string;
  nome: string;
  comprimento_cm: number;
  largura_cm: number;
  altura_cm: number;
  /** Peso de um volume pronto para envio; `null` quando varia com o conteúdo. */
  peso_kg: number | null;
  /** Referência para sugerir a caixa pela quantidade; `null` quando não se aplica. */
  itens_por_caixa: number | null;
}

/**
 * A tabela ainda não existe no banco (migration não aplicada): PostgREST
 * responde PGRST205 (fora do schema cache) e o Postgres, 42P01.
 */
export function cadastroAusente(erro: unknown): boolean {
  const codigo = (erro as { code?: unknown } | null)?.code;
  return codigo === "PGRST205" || codigo === "42P01";
}

export interface SugestaoDeCaixa {
  caixa: CaixaPadrao;
  volumes: number;
}

const volumeDaCaixa = (c: CaixaPadrao) =>
  c.comprimento_cm * c.largura_cm * c.altura_cm;

/**
 * A menor caixa em que os itens cabem; se não couberem em nenhuma, várias da de
 * maior capacidade. Não calcula arranjo: usa só "itens que cabem" do cadastro.
 */
export function sugerirCaixa(
  caixas: readonly CaixaPadrao[],
  itens: number,
): SugestaoDeCaixa | null {
  if (!Number.isInteger(itens) || itens <= 0) return null;
  const comCapacidade = caixas
    .filter((c) => (c.itens_por_caixa ?? 0) > 0)
    .sort(
      (a, b) =>
        (a.itens_por_caixa as number) - (b.itens_por_caixa as number) ||
        volumeDaCaixa(a) - volumeDaCaixa(b),
    );
  if (comCapacidade.length === 0) return null;
  const unica = comCapacidade.find(
    (c) => (c.itens_por_caixa as number) >= itens,
  );
  if (unica) return { caixa: unica, volumes: 1 };
  const maior = comCapacidade[comCapacidade.length - 1];
  return {
    caixa: maior,
    volumes: Math.ceil(itens / (maior.itens_por_caixa as number)),
  };
}

/** Peso total de `volumes` caixas iguais, sem ruído de ponto flutuante. */
export function pesoDosVolumes(pesoPorVolume: number, volumes: number): number {
  return Math.round(pesoPorVolume * volumes * 1000) / 1000;
}

export type Formulario = Record<string, string>;

export type Validacao<T> =
  { ok: true; dados: T } | { ok: false; erros: Record<string, string> };

export function validarOrigem(
  form: Formulario,
): Validacao<Omit<OrigemDespacho, "id">> {
  const erros: Record<string, string> = {};
  const nome = (form.nome ?? "").trim();
  const uf = (form.uf ?? "").trim().toUpperCase();
  const cep = somenteDigitos(form.cep ?? "");
  const cnpj = somenteDigitos(form.cnpj ?? "");
  if (!nome) erros.nome = "Informe o nome da origem";
  if (!/^[A-Z]{2}$/.test(uf)) erros.uf = "Escolha a UF";
  if (!validarCep(cep)) erros.cep = "CEP deve ter 8 dígitos";
  if (cnpj.length !== 14 || !documentoValido(cnpj)) {
    erros.cnpj = "CNPJ inválido: confira os 14 dígitos";
  }
  if (Object.keys(erros).length > 0) return { ok: false, erros };
  return { ok: true, dados: { nome, uf, cep, cnpj } };
}

/** Aceita vírgula ou ponto; `null` quando não é número. */
function numero(texto: string | undefined): number | null {
  const limpo = (texto ?? "").trim().replace(",", ".");
  if (limpo === "") return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

export function validarCaixa(
  form: Formulario,
): Validacao<Omit<CaixaPadrao, "id">> {
  const erros: Record<string, string> = {};
  const nome = (form.nome ?? "").trim();
  if (!nome) erros.nome = "Informe o nome da caixa";

  // Limites das colunas do banco: numeric(6,1) nas medidas, numeric(8,3) no peso.
  const medida = (campo: string) => {
    const valor = numero(form[campo]);
    if (valor === null || valor < 0.1 || valor > 99999) {
      erros[campo] = "Informe um valor maior que zero, em cm";
      return 0;
    }
    return valor;
  };
  const comprimento_cm = medida("comprimento_cm");
  const largura_cm = medida("largura_cm");
  const altura_cm = medida("altura_cm");

  const peso_kg = numero(form.peso_kg);
  if ((form.peso_kg ?? "").trim() !== "") {
    if (peso_kg === null || peso_kg < 0.001 || peso_kg > 99999) {
      erros.peso_kg = "Peso deve ser maior que zero, em kg";
    }
  }
  const itens_por_caixa = numero(form.itens_por_caixa);
  if ((form.itens_por_caixa ?? "").trim() !== "") {
    if (
      itens_por_caixa === null ||
      !Number.isInteger(itens_por_caixa) ||
      itens_por_caixa <= 0 ||
      itens_por_caixa > 1_000_000
    ) {
      erros.itens_por_caixa = "Use um número inteiro maior que zero";
    }
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros };
  return {
    ok: true,
    dados: {
      nome,
      comprimento_cm,
      largura_cm,
      altura_cm,
      peso_kg,
      itens_por_caixa,
    },
  };
}
