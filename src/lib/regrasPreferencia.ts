/** Etapa 157: preferencias de frete por cliente e por produto. */
export interface RegrasPreferenciaPayload {
  transportadoras_proibidas?: string[];
  transportadora_preferida?: string;
  carga_fragil?: boolean;
  carga_volumosa?: boolean;
}

export interface RegraSalva {
  /** Identifica a regra na tela; e o nome do cliente ou produto. */
  chave: string;
  nome: string;
  proibidas: string[];
  preferida?: string;
  fragil: boolean;
  volumosa: boolean;
}

export const CHAVE_REGRAS = "loggi:frete:regras-preferencia";

export function listarRegras(): RegraSalva[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const bruto = localStorage.getItem(CHAVE_REGRAS);
    if (!bruto) return [];
    const dados = JSON.parse(bruto) as unknown;
    if (!Array.isArray(dados)) return [];
    return dados.filter((item): item is RegraSalva =>
      !!item && typeof item === "object" && typeof (item as RegraSalva).chave === "string"
    );
  } catch {
    return [];
  }
}

function gravar(regras: RegraSalva[]): RegraSalva[] {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CHAVE_REGRAS, JSON.stringify(regras));
  }
  return regras;
}

export function salvarRegra(regra: RegraSalva): RegraSalva[] {
  const chave = regra.chave.trim();
  if (!chave) return listarRegras();
  const limpa: RegraSalva = {
    chave,
    nome: regra.nome.trim() || chave,
    proibidas: regra.proibidas.map((p) => p.trim()).filter(Boolean),
    preferida: regra.preferida?.trim() || undefined,
    fragil: regra.fragil === true,
    volumosa: regra.volumosa === true,
  };
  const outras = listarRegras().filter((item) => item.chave !== chave);
  return gravar([...outras, limpa]);
}

export function removerRegra(chave: string): RegraSalva[] {
  return gravar(listarRegras().filter((item) => item.chave !== chave));
}

export function buscarRegra(chave: string): RegraSalva | null {
  return listarRegras().find((item) => item.chave === chave) ?? null;
}

/** Converte a regra salva no payload da edge; regra vazia vira undefined. */
export function paraPayload(regra: RegraSalva | null): RegrasPreferenciaPayload | undefined {
  if (!regra) return undefined;
  const payload: RegrasPreferenciaPayload = {};
  if (regra.proibidas.length > 0) payload.transportadoras_proibidas = regra.proibidas;
  if (regra.preferida) payload.transportadora_preferida = regra.preferida;
  if (regra.fragil) payload.carga_fragil = true;
  if (regra.volumosa) payload.carga_volumosa = true;
  return Object.keys(payload).length > 0 ? payload : undefined;
}
