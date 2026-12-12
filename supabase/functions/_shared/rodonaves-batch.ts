/**
 * Etapa 052 — janelas e paginação seguras do rastreio em lote.
 *
 * O portal da RTE trunca a resposta quando a janela é larga demais e, em algumas
 * contas, repete a mesma página ao avançar (`Page` ignorado). Sem detectar os
 * dois casos a varredura parece completa e perde frete em silêncio. Aqui ficam
 * só as decisões puras: quanto pedir por página, como fatiar a janela, como
 * reconhecer página repetida e como resumir o que foi lido.
 */

/** Página pequena: a RTE trunca menos e o erro aparece antes de perder frete. */
export const AMOUNT_BY_PAGE_PEQUENO = 20;

/** Profundidade máxima do fatiamento (1 mês → dia = 5 níveis). */
export const PROFUNDIDADE_MAXIMA = 6;

export interface Janela {
  /** `AAAA-MM-DD` inclusivo. */
  readonly inicio: string;
  /** `AAAA-MM-DD` inclusivo. */
  readonly fim: string;
}

export interface FreteDoLote {
  /** Identidade usada para reconhecer página repetida. */
  readonly chave: string;
  readonly cte: string | null;
  readonly protocolo: string | null;
  readonly nf: string | null;
  readonly eventos: number;
  /** Dados do destinatário que a RTE devolve no lote (etapa 054). */
  readonly destinatarioDocumento?: string | null;
  readonly destinatarioNome?: string | null;
  readonly cidade?: string | null;
  readonly uf?: string | null;
  /** Data do evento mais recente do frete, quando o lote traz. */
  readonly ocorridoEm?: string | null;
}

function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const valor = String(v).trim();
  return valor === "" ? null : valor;
}

function campo(registro: Record<string, unknown>, camel: string): unknown {
  return registro[camel] ?? registro[camel.charAt(0).toUpperCase() + camel.slice(1)];
}

/** Registros do lote: o portal devolve `Data[]`/`data[]` ou a lista solta. */
export function registrosDoLote(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is Record<string, unknown> =>
        !!item && typeof item === "object" && !Array.isArray(item),
    );
  }
  if (!payload || typeof payload !== "object") return [];
  const corpo = payload as Record<string, unknown>;
  for (const chave of ["Data", "data", "Events", "events"]) {
    const lista = corpo[chave];
    if (Array.isArray(lista)) return registrosDoLote(lista);
  }
  return [corpo];
}

/** Um registro do lote -> frete identificável. */
export function freteDoRegistro(
  registro: Record<string, unknown>,
): FreteDoLote | null {
  const cte = texto(campo(registro, "cTeNumber") ?? campo(registro, "cteNumber"));
  const protocolo = texto(
    campo(registro, "protocolNumber") ?? campo(registro, "protocolo"),
  );
  const nf =
    texto(campo(registro, "invoiceNumber")) ??
    texto(campo(registro, "nfNumero")) ??
    texto(campo(registro, "nf"));
  const eventos = Array.isArray(registro.events)
    ? registro.events.length
    : Array.isArray(registro.Events)
      ? registro.Events.length
      : 0;
  const chave = [cte, protocolo, nf].filter(Boolean).join("|");
  if (chave === "") return null;
  // Etapa 054: destinatário e local ajudam a sugerir o vínculo do frete avulso.
  const destinatarioDocumento =
    texto(campo(registro, "recipientDocument")) ??
    texto(campo(registro, "destinatarioDocumento")) ??
    texto(campo(registro, "documentoDestinatario"));
  const destinatarioNome =
    texto(campo(registro, "recipientName")) ??
    texto(campo(registro, "destinatarioNome")) ??
    texto(campo(registro, "destinatario"));
  const cidade =
    texto(campo(registro, "recipientCity")) ?? texto(campo(registro, "city"));
  const uf =
    texto(campo(registro, "recipientState")) ?? texto(campo(registro, "state"));
  const ocorridoEm = texto(campo(registro, "date")) ?? texto(campo(registro, "occurrenceDate"));
  return {
    chave,
    cte,
    protocolo,
    nf,
    eventos,
    destinatarioDocumento,
    destinatarioNome,
    cidade,
    uf,
    ocorridoEm,
  };
}

/** Fretes do payload do lote, sem duplicar a mesma chave. */
export function fretesDoLote(payload: unknown): FreteDoLote[] {
  const vistos = new Set<string>();
  const fretes: FreteDoLote[] = [];
  for (const registro of registrosDoLote(payload)) {
    const frete = freteDoRegistro(registro);
    if (!frete || vistos.has(frete.chave)) continue;
    vistos.add(frete.chave);
    fretes.push(frete);
  }
  return fretes;
}

/**
 * `true` quando a página atual só traz frete que já apareceu antes — o portal
 * ignorou o `Page` e devolveu a mesma página (bug relatado). Continuar paginando
 * aí só consome cota.
 */
export function paginaRepetida(
  chavesVistas: ReadonlySet<string>,
  fretes: readonly FreteDoLote[],
): boolean {
  if (fretes.length === 0) return false;
  return fretes.every((frete) => chavesVistas.has(frete.chave));
}

/** `AAAA-MM-DD` -> epoch em UTC (só para aritmética de dias). */
function epoch(dia: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  if (!m) return null;
  const valor = Date.parse(`${dia}T00:00:00Z`);
  return Number.isFinite(valor) ? valor : null;
}

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

const UM_DIA = 86_400_000;

/** Divide a janela em duas metades; `null` quando já é de um único dia. */
export function dividirJanela(janela: Janela): [Janela, Janela] | null {
  const inicio = epoch(janela.inicio);
  const fim = epoch(janela.fim);
  if (inicio === null || fim === null || fim <= inicio) return null;
  const meio = inicio + Math.floor((fim - inicio) / 2 / UM_DIA) * UM_DIA;
  return [
    { inicio: janela.inicio, fim: iso(meio) },
    { inicio: iso(meio + UM_DIA), fim: janela.fim },
  ];
}

/** Janelas diárias que cobrem o período (etapa 055/056). */
export function janelasDiarias(inicio: string, fim: string): Janela[] {
  const de = epoch(inicio);
  const ate = epoch(fim);
  if (de === null || ate === null || ate < de) return [];
  const janelas: Janela[] = [];
  for (let cursor = de; cursor <= ate; cursor += UM_DIA) {
    janelas.push({ inicio: iso(cursor), fim: iso(cursor) });
  }
  return janelas;
}

/** Janelas mensais que cobrem o período (carga histórica, etapa 056). */
export function janelasMensais(inicio: string, fim: string): Janela[] {
  const de = epoch(inicio);
  const ate = epoch(fim);
  if (de === null || ate === null || ate < de) return [];
  const janelas: Janela[] = [];
  let cursor = de;
  while (cursor <= ate) {
    const data = new Date(cursor);
    const primeiroDoProximo = Date.UTC(
      data.getUTCFullYear(),
      data.getUTCMonth() + 1,
      1,
    );
    janelas.push({ inicio: iso(cursor), fim: iso(Math.min(primeiroDoProximo - UM_DIA, ate)) });
    cursor = primeiroDoProximo;
  }
  return janelas;
}

/**
 * Etapa 055 — identificadores que tiveram ocorrência na janela. É o que decide
 * quais envios o sync diário reprocessa, em vez de consultar a base inteira.
 */
export interface IdentificadoresAfetados {
  readonly protocolos: ReadonlySet<string>;
  readonly ctes: ReadonlySet<string>;
  readonly nfs: ReadonlySet<string>;
}

/** Sem zeros à esquerda: `000123` e `123` são o mesmo número. */
function semZeros(valor: string): string {
  return valor.replace(/^0+(?=\d)/, "");
}

export function identificadoresAfetados(
  fretes: readonly Pick<FreteDoLote, "cte" | "protocolo" | "nf">[],
): IdentificadoresAfetados {
  const protocolos = new Set<string>();
  const ctes = new Set<string>();
  const nfs = new Set<string>();
  for (const frete of fretes) {
    if (frete.protocolo) protocolos.add(frete.protocolo.trim());
    if (frete.cte) {
      ctes.add(frete.cte.trim());
      ctes.add(semZeros(frete.cte.trim()));
    }
    if (frete.nf) nfs.add(semZeros(frete.nf.replace(/\D/g, "")));
  }
  return { protocolos, ctes, nfs };
}

/**
 * A entrega é afetada quando a NF (do pedido) ou o código de rastreamento
 * (protocolo/CT-e guardado no pedido) apareceu na janela.
 */
export function entregaAfetada(
  entrega: {
    readonly nfRemessa?: string | null;
    readonly codigoRastreamento?: string | null;
  },
  afetados: IdentificadoresAfetados,
): boolean {
  const nf = semZeros((entrega.nfRemessa ?? "").replace(/\D/g, ""));
  if (nf !== "" && afetados.nfs.has(nf)) return true;
  const codigo = (entrega.codigoRastreamento ?? "").trim();
  if (codigo === "") return false;
  if (afetados.protocolos.has(codigo)) return true;
  return afetados.ctes.has(codigo) || afetados.ctes.has(semZeros(codigo));
}

/** Primeiro mês da carga histórica: a operação começou com a RTE em out/2022. */
export const MES_INICIAL_HISTORICO = "2022-10";

/** `AAAA-MM` válido — a carga histórica (etapa 056) trabalha mês a mês. */
export function mesValido(mes: string | null | undefined): string | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec((mes ?? "").trim());
  return match ? `${match[1]}-${match[2]}` : null;
}

/** Janela de um mês fechado (`AAAA-MM`). */
export function janelaDoMes(mes: string): Janela | null {
  const valido = mesValido(mes);
  if (!valido) return null;
  const [ano, mesNumero] = valido.split("-").map(Number);
  const inicio = iso(Date.UTC(ano, mesNumero - 1, 1));
  const fimDoMes = Date.UTC(ano, mesNumero, 0);
  return { inicio, fim: iso(fimDoMes) };
}

/** Mês seguinte a `AAAA-MM`. */
export function proximoMes(mes: string): string | null {
  const valido = mesValido(mes);
  if (!valido) return null;
  const [ano, mesNumero] = valido.split("-").map(Number);
  const seguinte = new Date(Date.UTC(ano, mesNumero, 1));
  return `${seguinte.getUTCFullYear()}-${String(seguinte.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Resultado de uma janela, para o log e para o relatório. */
export interface ResumoJanela {
  readonly inicio: string;
  readonly fim: string;
  readonly paginas: number;
  readonly fretes: number;
  readonly cortada: boolean;
  readonly repetida: boolean;
}

/**
 * Resumo legível da varredura: quantos fretes por janela e por que a janela
 * parou (cortada, repetida ou fim natural). É o log que a etapa 052 pede.
 */
export function resumoDaVarredura(janelas: readonly ResumoJanela[]): {
  janelas: number;
  fretes: number;
  cortadas: number;
  repetidas: number;
  porJanela: string[];
} {
  return {
    janelas: janelas.length,
    fretes: janelas.reduce((total, janela) => total + janela.fretes, 0),
    cortadas: janelas.filter((janela) => janela.cortada).length,
    repetidas: janelas.filter((janela) => janela.repetida).length,
    porJanela: janelas.map(
      (janela) =>
        `${janela.inicio}..${janela.fim}: ${janela.fretes} frete(s) em ${janela.paginas} página(s)` +
        (janela.cortada ? " [cortada]" : "") +
        (janela.repetida ? " [página repetida]" : ""),
    ),
  };
}
