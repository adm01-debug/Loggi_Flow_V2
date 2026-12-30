import { describe, expect, it } from "vitest";
import { lerXmlNfe } from "./xmlNfe";

const chave = "35240112345678000199550010000001231000001234";

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc>
  <NFe>
    <infNFe Id="NFe${chave}" versao="4.00">
      <ide><nNF>123</nNF><serie>1</serie></ide>
      <dest>
        <CNPJ>12.345.678/0001-99</CNPJ>
        <xNome>Cliente Exemplo LTDA</xNome>
        <enderDest>
          <xLgr>Rua das Flores</xLgr>
          <nro>100</nro>
          <xCpl>Sala 2</xCpl>
          <xBairro>Centro</xBairro>
          <xMun>Sao Paulo</xMun>
          <UF>SP</UF>
          <CEP>01001-000</CEP>
        </enderDest>
      </dest>
      <transp><vol><qVol>3</qVol><pesoB>12.500</pesoB></vol></transp>
      <total><ICMSTot><vNF>1500.00</vNF></ICMSTot></total>
    </infNFe>
  </NFe>
</nfeProc>`;

describe("lerXmlNfe", () => {
  it("le chave, valor, peso, volumes e destinatario", () => {
    const r = lerXmlNfe(xml);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.chave).toBe(chave);
    expect(r.dados.numero).toBe("123");
    expect(r.dados.valor_total).toBe(1500);
    expect(r.dados.peso_bruto_kg).toBe(12.5);
    expect(r.dados.volumes).toBe(3);
    expect(r.dados.destinatario.nome).toBe("Cliente Exemplo LTDA");
    expect(r.dados.destinatario.cnpj_cpf).toBe("12345678000199");
    expect(r.dados.destinatario.cep).toBe("01001000");
    expect(r.dados.destinatario.uf).toBe("SP");
  });

  it("recusa arquivo vazio e XML invalido", () => {
    expect(lerXmlNfe("")).toEqual({ ok: false, erro: "Arquivo vazio." });
    expect(lerXmlNfe("<a><b>").ok).toBe(false);
  });

  it("recusa XML sem infNFe", () => {
    const r = lerXmlNfe(`<?xml version="1.0"?><outra><x>1</x></outra>`);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toContain("infNFe");
  });

  it("recusa chave diferente de 44 digitos", () => {
    const r = lerXmlNfe(`<?xml version="1.0"?><NFe><infNFe Id="NFe123"><ide/></infNFe></NFe>`);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toContain("44");
  });

  it("devolve null em vez de zero quando o XML nao tem o dado", () => {
    const r = lerXmlNfe(
      `<?xml version="1.0"?><NFe><infNFe Id="NFe${chave}"><ide><nNF>9</nNF></ide></infNFe></NFe>`,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.valor_total).toBeNull();
    expect(r.dados.peso_bruto_kg).toBeNull();
    expect(r.dados.volumes).toBeNull();
    expect(r.dados.destinatario.nome).toBeNull();
  });

  it("valor da NF-e com milhar brasileiro nao vira centavos (E590)", () => {
    const comMilhar = xml.replace("<vNF>1500.00</vNF>", "<vNF>1.500,00</vNF>");
    const r = lerXmlNfe(comMilhar);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados.valor_total).toBe(1500);
  });
});
