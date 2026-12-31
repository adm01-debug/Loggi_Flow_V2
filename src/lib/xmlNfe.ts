/**
 * Leitura do XML da NF-e (etapa 182).
 *
 * Sem isso a operacao digita chave, valor, peso e volumes a mao e erra. O
 * parser le o layout nacional (nfeProc/NFe/infNFe) e devolve so o que a entrega
 * usa; o que nao estiver no XML volta `null`, nunca zero inventado.
 */

export interface DestinatarioNfe {
  nome: string | null;
  cnpj_cpf: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

export interface DadosNfe {
  chave: string;
  numero: string | null;
  serie: string | null;
  valor_total: number | null;
  peso_bruto_kg: number | null;
  volumes: number | null;
  destinatario: DestinatarioNfe;
}

export type ResultadoLeituraNfe =
  | { ok: true; dados: DadosNfe }
  | { ok: false; erro: string };

const texto = (raiz: Document | Element, tag: string): string | null => {
  const no = raiz.getElementsByTagName(tag)[0];
  const valor = no?.textContent?.trim();
  return valor ? valor : null;
};

/** Peso e volumes: sempre decimal no XML nacional, nunca agrupamento de milhar. */
const numero = (valor: string | null): number | null => {
  if (valor === null) return null;
  const limpo = valor.replace(",", ".");
  const n = Number(limpo);
  return Number.isFinite(n) ? n : null;
};

/**
 * Dinheiro da NF-e pode vir com milhar ("1.500,00"): trocar so a virgula por
 * ponto fazia o Number ler 1.500 como um e meio e o total virava centavos (E590).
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

export function lerXmlNfe(xml: string | null | undefined): ResultadoLeituraNfe {
  const conteudo = (xml ?? "").trim();
  if (!conteudo) return { ok: false, erro: "Arquivo vazio." };

  const doc = new DOMParser().parseFromString(conteudo, "text/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    return { ok: false, erro: "Arquivo nao e um XML valido." };
  }

  const inf = doc.getElementsByTagName("infNFe")[0];
  if (!inf) {
    return { ok: false, erro: "XML sem o grupo infNFe (nao parece uma NF-e)." };
  }

  const id = inf.getAttribute("Id") ?? "";
  const chave = soDigitos(id.startsWith("NFe") ? id.slice(3) : id) ?? "";
  if (chave.length !== 44) {
    return { ok: false, erro: "XML sem chave de acesso de 44 digitos." };
  }

  const ide = doc.getElementsByTagName("ide")[0];
  const total = doc.getElementsByTagName("ICMSTot")[0];
  const vol = doc.getElementsByTagName("vol")[0];

  return {
    ok: true,
    dados: {
      chave,
      numero: ide ? texto(ide, "nNF") : null,
      serie: ide ? texto(ide, "serie") : null,
      valor_total: total ? valorEmReais(texto(total, "vNF")) : null,
      peso_bruto_kg: vol ? numero(texto(vol, "pesoB")) : null,
      volumes: vol ? numero(texto(vol, "qVol")) : null,
      destinatario: lerDestinatario(doc),
    },
  };
}

function lerDestinatario(doc: Document): DestinatarioNfe {
  const dest = doc.getElementsByTagName("dest")[0];
  const ender = dest?.getElementsByTagName("enderDest")[0];
  const campo = (tag: string) =>
    ender ? texto(ender, tag) : null;

  return {
    nome: dest ? texto(dest, "xNome") : null,
    cnpj_cpf: dest ? soDigitos(texto(dest, "CNPJ") ?? texto(dest, "CPF")) : null,
    cep: soDigitos(campo("CEP")),
    logradouro: campo("xLgr"),
    numero: campo("nro"),
    complemento: campo("xCpl"),
    bairro: campo("xBairro"),
    cidade: campo("xMun"),
    uf: campo("UF"),
  };
}
