export interface OrigemFrete {
  id: string;
  nome: string;
  cep: string;
  cnpj: string;
  /** UF de saída; só as origens do cadastro da empresa trazem. */
  uf?: string;
}

export const CHAVE_ORIGENS = "loggi:rodonaves:origens";
export const CHAVE_ORIGEM_PADRAO = "loggi:rodonaves:origem-padrao";

export const ORIGENS_DECLARADAS: OrigemFrete[] = [
  { id: "207", nome: "Promo Brindes — São Paulo (filial 207)", cep: "", cnpj: "" },
  { id: "goias", nome: "Promo Brindes — Goiás", cep: "", cnpj: "" },
];

const soDigitos = (valor: string) => (valor ?? "").replace(/\D/g, "");

export function origemCompleta(origem: OrigemFrete): boolean {
  return soDigitos(origem.cep).length === 8 && soDigitos(origem.cnpj).length === 14;
}

type DadosSalvos = Record<string, { cep?: string; cnpj?: string }>;

function lerSalvos(): DadosSalvos {
  if (typeof localStorage === "undefined") return {};
  try {
    const bruto = localStorage.getItem(CHAVE_ORIGENS);
    if (!bruto) return {};
    const dados = JSON.parse(bruto) as DadosSalvos;
    return typeof dados === "object" && dados !== null ? dados : {};
  } catch {
    return {};
  }
}

export function lerOrigens(): OrigemFrete[] {
  const salvos = lerSalvos();
  return ORIGENS_DECLARADAS.map((origem) => ({
    ...origem,
    cep: salvos[origem.id]?.cep ?? origem.cep,
    cnpj: salvos[origem.id]?.cnpj ?? origem.cnpj,
  }));
}

export function salvarOrigem(
  id: string,
  dados: { cep: string; cnpj: string },
): OrigemFrete[] {
  const salvos = lerSalvos();
  salvos[id] = { cep: soDigitos(dados.cep), cnpj: soDigitos(dados.cnpj) };
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(CHAVE_ORIGENS, JSON.stringify(salvos));
    } catch {
      /* armazenamento indisponível: mantém apenas em memória */
    }
  }
  return lerOrigens();
}

export function origemPorId(id: string): OrigemFrete | null {
  return lerOrigens().find((origem) => origem.id === id) ?? null;
}

export function origemPadrao(): OrigemFrete | null {
  return origemPadraoDe(lerOrigens());
}

/** A origem preferida deste navegador dentre `origens`, ou a primeira completa. */
export function origemPadraoDe(
  origens: readonly OrigemFrete[],
): OrigemFrete | null {
  const idSalvo =
    typeof localStorage !== "undefined"
      ? localStorage.getItem(CHAVE_ORIGEM_PADRAO)
      : null;
  const salva = idSalvo
    ? origens.find((origem) => origem.id === idSalvo)
    : undefined;
  if (salva && origemCompleta(salva)) return salva;
  return origens.find(origemCompleta) ?? origens[0] ?? null;
}

export function definirOrigemPadrao(id: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CHAVE_ORIGEM_PADRAO, id);
  } catch {
    /* armazenamento indisponível */
  }
}
