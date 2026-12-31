/**
 * Leitura do XML do CT-e (etapa 185).
 *
 * Sem isso a operacao confere frete, peso e tomador a olho no PDF do
 * conhecimento. O parser le o layout nacional (cteProc/CTe/infCte) e devolve o
 * que a entrega usa; campo ausente volta `null`, nunca zero inventado.
 */

export interface TomadorCte {
  /** 0 remetente, 1 expedidor, 2 recebedor, 3 destinatario (toma3). */
  tipo: string | null;
  nome: string | null;
  documento: string | null;
}

export interface DadosCte {
  chave: string;
  numero: string | null;
  serie: string | null;
  cfop: string | null;
  natureza: string | null;
  emitido_em: string | null;
  protocolo: string | null;
  emitente: { nome: string | null; documento: string | null };
  tomador: TomadorCte;
  valor_frete: number | null;
  valor_carga: number | null;
  peso_kg: number | null;
  cep_origem: string | null;
  cidade_origem: string | null;
  uf_origem: string | null;
  cep_destino: string | null;
  cidade_destino: string | null;
  uf_destino: string | null;
  chaves_nfe: string[];
}

export type ResultadoLeituraCte =
  | { ok: true; dados: DadosCte }
  | { ok: false; erro: string };

const texto = (raiz: Document | Element | undefined, tag: string): string | null => {
  if (!raiz) return null;
  const valor = raiz.getElementsByTagName(tag)[0]?.textContent?.trim();
  return valor ? valor : null;
};

/** Peso e tarifa: sempre decimal no XML nacional, nunca agrupamento de milhar. */
const numero = (valor: string | null): number | null => {
  if (valor === null) return null;
  const n = Number(valor.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/**
 * Dinheiro do XML pode vir com milhar ("1.500,00"): trocar so a virgula por
 * ponto fazia o Number ler 1.500 como um e meio e o frete virava centavos (E590).
 */
const valorEmReais = (valor: string | null): number | null => {
  if (valor === null) return null;
  let s = valor.trim().replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const virgula = s.lastIndexOf(",");
  const ponto = s.lastIndexOf(".");
  if (virgula > -1 && ponto > -1) {
    s = virgula > ponto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (virgula > -1) {
    s = s.replace(".", "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const soDigitos = (valor: string | null): string | null =>
  valor ? valor.replace(/\D/g, "") || null : null;

const documentoDe = (grupo: Element | undefined): string | null =>
  soDigitos(texto(grupo, "CNPJ") ?? texto(grupo, "CPF"));

/**
 * Peso sai de `infQ`; `qCarga` vem em kg, exceto quando a medida diz tonelada.
 * Bruto e cubado vem juntos no XML e somar os dois dobraria o peso, entao a
 * leitura para na primeira medida utilizavel — bruto, depois real, depois cubado.
 */
function lerPeso(doc: Document): number | null {
  const medidas = Array.from(doc.getElementsByTagName("infQ")).map((q) => ({
    tipo: texto(q, "tpMed")?.toUpperCase() ?? "",
    quantidade: numero(texto(q, "qCarga")),
  }));
  const ordem = ["PESO BRUTO", "PESO REAL", "PESO CUBADO", "PESO"];
  /**
   * Bruto e cubado vem na mesma unidade de medida do CT-e (`cUnid`), sem
   * prefixo de tonelada no texto. Comparar os dois na mesma unidade nao faz
   * sentido, entao vale o primeiro que existir, na ordem acima.
   */
  for (const alvo of ordem) {
    const medida = medidas.find((m) => m.tipo.includes(alvo) && (m.quantidade ?? 0) > 0);
    if (!medida || medida.quantidade === null) continue;
    return Number(medida.quantidade.toFixed(3));
  }
  return null;
}

const GRUPOS_TOMADOR: Record<string, string> = {
  "0": "rem",
  "1": "exped",
  "2": "receb",
  "3": "dest",
};

function lerTomador(doc: Document, ide: Element | undefined): TomadorCte {
  const tipo = texto(ide, "toma");
  const grupoToma4 = ide?.getElementsByTagName("toma4")[0];
  if (grupoToma4) {
    return {
      tipo: tipo ?? "4",
      nome: texto(grupoToma4, "xNome"),
      documento: documentoDe(grupoToma4),
    };
  }
  const papel = GRUPOS_TOMADOR[tipo ?? ""];
  const bloco = papel ? doc.getElementsByTagName(papel)[0] : undefined;
  const nomeBloco = texto(bloco, "xNome");
  // `receb` existe tanto no topo do CT-e quanto dentro de `ide`; vale o do topo.
  if (nomeBloco) return { tipo, nome: nomeBloco, documento: documentoDe(bloco) };
  const blocoNoIde = papel ? ide?.getElementsByTagName(papel)[0] : undefined;
  return {
    tipo,
    nome: texto(blocoNoIde, "xNome") ?? texto(ide, "xNome"),
    documento: documentoDe(blocoNoIde),
  };
}

export function lerXmlCte(xml: string | null | undefined): ResultadoLeituraCte {
  const conteudo = (xml ?? "").trim();
  if (!conteudo) return { ok: false, erro: "Arquivo vazio." };

  const doc = new DOMParser().parseFromString(conteudo, "text/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    return { ok: false, erro: "Arquivo nao e um XML valido." };
  }

  const inf = doc.getElementsByTagName("infCte")[0];
  if (!inf) {
    return { ok: false, erro: "XML sem o grupo infCte (nao parece um CT-e)." };
  }

  const id = inf.getAttribute("Id") ?? "";
  const chave = soDigitos(id.startsWith("CTe") ? id.slice(3) : id) ?? "";
  if (chave.length !== 44) {
    return { ok: false, erro: "XML sem chave de acesso de 44 digitos." };
  }

  const ide = doc.getElementsByTagName("ide")[0];
  const emit = doc.getElementsByTagName("emit")[0];
  const rem = doc.getElementsByTagName("rem")[0];
  const dest = doc.getElementsByTagName("dest")[0];
  const enderReme = rem?.getElementsByTagName("enderReme")[0];
  const enderDest = dest?.getElementsByTagName("enderDest")[0];
  const prot = doc.getElementsByTagName("infProt")[0];
  const chaves_nfe = Array.from(doc.getElementsByTagName("infNFe")).map((no) => {
    const valor = texto(no, "chave");
    return valor ? valor.replace(/\D/g, "") : "";
  }).filter((c) => c.length === 44);

  return {
    ok: true,
    dados: {
      chave,
      numero: texto(ide, "nCT"),
      serie: texto(ide, "serie"),
      cfop: texto(ide, "CFOP"),
      natureza: texto(ide, "natOp"),
      emitido_em: texto(ide, "dhEmi"),
      protocolo: texto(prot, "nProt"),
      emitente: { nome: texto(emit, "xNome"), documento: documentoDe(emit) },
      tomador: lerTomador(doc, ide),
      valor_frete: valorEmReais(texto(doc.getElementsByTagName("vPrest")[0], "vTPrest")),
      valor_carga: valorEmReais(texto(doc.getElementsByTagName("infCarga")[0], "vCarga")),
      peso_kg: lerPeso(doc),
      cep_origem: soDigitos(texto(enderReme, "CEP")),
      cidade_origem: texto(enderReme, "xMun"),
      uf_origem: texto(enderReme, "UF"),
      cep_destino: soDigitos(texto(enderDest, "CEP")),
      cidade_destino: texto(enderDest, "xMun"),
      uf_destino: texto(enderDest, "UF"),
      chaves_nfe,
    },
  };
}

export interface DivergenciaCte {
  campo: string;
  noCte: number;
  naEntrega: number;
}

/** Tolerancia de 1 centavo/1 grama para nao alarmar por arredondamento. */
const TOLERANCIA = 0.01;

export function divergenciasCte(
  dados: DadosCte,
  entrega: { valor_frete: number | null; peso_kg: number | null },
): DivergenciaCte[] {
  const lista: DivergenciaCte[] = [];
  const compara = (campo: string, noCte: number | null, naEntrega: number | null) => {
    if (noCte === null || naEntrega === null) return;
    if (Math.abs(noCte - naEntrega) > TOLERANCIA) {
      lista.push({ campo, noCte, naEntrega });
    }
  };
  compara("Frete", dados.valor_frete, entrega.valor_frete);
  compara("Peso", dados.peso_kg, entrega.peso_kg);
  return lista;
}