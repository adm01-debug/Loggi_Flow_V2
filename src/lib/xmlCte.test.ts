import { describe, expect, it } from "vitest";
import { divergenciasCte, lerXmlCte } from "@/lib/xmlCte";

const CHAVE = "35240636835552000167570010000001231000001236";

const montar = (opcoes: { toma?: string; peso?: string; semInfCte?: boolean } = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<cteProc xmlns="http://www.portalfiscal.inf.br/cte">
  <CTe>
    <infCte Id="CTe${CHAVE}">
      <ide>
        <cUF>35</cUF>
        <CFOP>5353</CFOP>
        <natOp>PRESTACAO DE SERVICO DE TRANSPORTE</natOp>
        <nCT>123</nCT>
        <serie>1</serie>
        <dhEmi>2026-12-13T09:15:00-03:00</dhEmi>
        ${opcoes.toma ? `<toma>${opcoes.toma}</toma>` : ""}
      </ide>
      <emit>
        <CNPJ>11222333000181</CNPJ>
        <xNome>TRANSPORTADORA TESTE LTDA</xNome>
      </emit>
      <rem>
        <CNPJ>36835552000167</CNPJ>
        <xNome>REMETENTE TESTE</xNome>
        <enderReme>
          <xLgr>RUA A</xLgr>
          <nro>100</nro>
          <xBairro>CENTRO</xBairro>
          <xMun>SAO PAULO</xMun>
          <UF>SP</UF>
          <CEP>01310100</CEP>
        </enderReme>
      </rem>
      <dest>
        <CPF>52998224725</CPF>
        <xNome>DESTINATARIO TESTE</xNome>
        <enderDest>
          <xLgr>RUA B</xLgr>
          <nro>200</nro>
          <xBairro>JARDIM</xBairro>
          <xMun>CURITIBA</xMun>
          <UF>PR</UF>
          <CEP>80020310</CEP>
        </enderDest>
      </dest>
      <vPrest>
        <vTPrest>187.45</vTPrest>
        <vRec>187.45</vRec>
      </vPrest>
      <imp>
        <infNFe><chave>${"35" + "2406" + "36835552000167" + "55" + "001" + "000000123" + "1" + "00000123" + "0"}</chave></infNFe>
      </imp>
      <infCarga>
        <vCarga>2450.00</vCarga>
        ${opcoes.peso ?? `<infQ><cUnid>01</cUnid><tpMed>PESO BRUTO</tpMed><qCarga>12.500</qCarga></infQ>`}
      </infCarga>
    </infCte>
  </CTe>
  <protCTe>
    <infProt>
      <chCTe>${CHAVE}</chCTe>
      <nProt>135240000123456</nProt>
    </infProt>
  </protCTe>
</cteProc>`;


/** O grupo `receb` fica no topo do CT-e, irmao de `rem`/`dest`. */
const comRecebedor = (xml: string) =>
  xml.replace(
    "</rem>",
    "</rem><receb><CNPJ>36835552000167</CNPJ><xNome>RECEBEDOR TESTE</xNome></receb>",
  );

describe("lerXmlCte", () => {
  it("le chave, numero, frete, peso e enderecos do CT-e", () => {
    const r = lerXmlCte(montar());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.chave).toBe(CHAVE);
    expect(r.dados.numero).toBe("123");
    expect(r.dados.serie).toBe("1");
    expect(r.dados.cfop).toBe("5353");
    expect(r.dados.protocolo).toBe("135240000123456");
    expect(r.dados.valor_frete).toBe(187.45);
    expect(r.dados.valor_carga).toBe(2450);
    expect(r.dados.peso_kg).toBe(12.5);
    expect(r.dados.emitente.documento).toBe("11222333000181");
    expect(r.dados.cep_origem).toBe("01310100");
    expect(r.dados.cep_destino).toBe("80020310");
    expect(r.dados.uf_destino).toBe("PR");
  });

  it("resolve o tomador do grupo indicado em toma3", () => {
    const recebedor = lerXmlCte(comRecebedor(montar({ toma: "2" })));
    expect(recebedor.ok && recebedor.dados.tomador.tipo).toBe("2");
    expect(recebedor.ok && recebedor.dados.tomador.nome).toBe("RECEBEDOR TESTE");
    expect(recebedor.ok && recebedor.dados.tomador.documento).toBe("36835552000167");

    const remetente = lerXmlCte(montar({ toma: "0" }));
    expect(remetente.ok && remetente.dados.tomador.nome).toBe("REMETENTE TESTE");

    const destinatario = lerXmlCte(montar({ toma: "3" }));
    expect(destinatario.ok && destinatario.dados.tomador.documento).toBe("52998224725");
  });

  it("usa o peso bruto e nao soma bruto com cubado", () => {
    const r = lerXmlCte(
      montar({
        peso: `<infQ><cUnid>01</cUnid><tpMed>PESO BRUTO</tpMed><qCarga>12.500</qCarga></infQ>
               <infQ><cUnid>03</cUnid><tpMed>PESO CUBADO</tpMed><qCarga>18.900</qCarga></infQ>`,
      }),
    );
    expect(r.ok && r.dados.peso_kg).toBe(12.5);
  });

  it("recusa arquivo vazio, XML invalido e XML que nao e CT-e", () => {
    expect(lerXmlCte("")).toEqual({ ok: false, erro: "Arquivo vazio." });
    expect(lerXmlCte("<a><b>").ok).toBe(false);
    expect(lerXmlCte("<nfeProc><infNFe Id='NFe123'/></nfeProc>")).toEqual({
      ok: false,
      erro: "XML sem o grupo infCte (nao parece um CT-e).",
    });
  });

  it("recusa chave que nao tem 44 digitos", () => {
    const r = lerXmlCte(montar().replace(`CTe${CHAVE}`, "CTe123"));
    expect(r.ok).toBe(false);
  });

  it("aponta divergencia de frete e de peso contra a entrega", () => {
    const r = lerXmlCte(montar());
    if (!r.ok) throw new Error("XML deveria ser lido");
    expect(divergenciasCte(r.dados, { valor_frete: 187.45, peso_kg: 12.5 })).toEqual([]);

    const divergentes = divergenciasCte(r.dados, { valor_frete: 200, peso_kg: 12.5 });
    expect(divergentes).toEqual([{ campo: "Frete", noCte: 187.45, naEntrega: 200 }]);

    expect(
      divergenciasCte(r.dados, { valor_frete: 187.449, peso_kg: 1 }),
    ).toEqual([{ campo: "Peso", noCte: 12.5, naEntrega: 1 }]);
  });

  it("ignora comparacao quando a entrega ou o CT-e nao tem o valor", () => {
    const r = lerXmlCte(montar());
    if (!r.ok) throw new Error("XML deveria ser lido");
    expect(divergenciasCte(r.dados, { valor_frete: null, peso_kg: null })).toEqual([]);
  });

  it("valor com milhar brasileiro nao vira centavos (E590)", () => {
    const comMilhar = montar().replace("<vTPrest>187.45</vTPrest>", "<vTPrest>1.500,00</vTPrest>");
    const r = lerXmlCte(comMilhar);
    if (!r.ok) throw new Error("XML deveria ser lido");
    expect(r.dados.valor_frete).toBe(1500);
    expect(r.dados.valor_carga).toBe(2450);
  });

  it("ponto decimal do proprio XML continua decimal, nao milhar", () => {
    const r = lerXmlCte(montar());
    if (!r.ok) throw new Error("XML deveria ser lido");
    expect(r.dados.valor_frete).toBe(187.45);
  });
});