import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `transportadoras.score_performance`, `.prazo_medio_dias` e `.api_disponivel`
// decidem negocio e nenhuma tela os gravava: as transportadoras ficavam com o
// valor de semente para sempre. A nota entra na recomendacao automatica quando
// nao ha historico de entregas (smart-carrier-selection/index.ts:193), o prazo
// entra na nota de prazo e no corte de SLA (:201 e :211) e `api_disponivel`
// escolhe o canal da cotacao (src/pages/CotacaoMultiCanal.tsx:220).
const ler = (caminho: string) =>
  readFileSync(join(process.cwd(), caminho), "utf8");
const pagina = ler("src/pages/Transportadoras.tsx");
const formulario = ler("src/pages/TransportadorasForm.tsx");
const schema = ler("src/pages/TransportadorasForm.schema.ts");

describe("Transportadoras: nota, prazo e API própria", () => {
  it("os três campos existem no estado do formulário", () => {
    expect(schema).toContain('score_performance: ""');
    expect(schema).toContain('prazo_medio_dias: ""');
    expect(schema).toContain("api_disponivel: false");
  });

  it("o formulário tem os campos na aba Geral", () => {
    expect(formulario).toContain("Nota de desempenho (0 a 100)");
    expect(formulario).toContain("Prazo médio (dias)");
    expect(formulario).toContain("Tem API própria de cotação");
    expect(formulario).toContain("score_performance: e.target.value");
    expect(formulario).toContain("prazo_medio_dias: e.target.value");
    expect(formulario).toContain("api_disponivel: v");
  });

  it("o cadastro grava os três valores", () => {
    const insert = pagina.slice(
      pagina.indexOf('.from("transportadoras").insert({'),
      pagina.indexOf("const updateMutation"),
    );
    expect(insert).toContain("score_performance: notaParaBanco()");
    expect(insert).toContain("prazo_medio_dias: prazoParaBanco()");
    expect(insert).toContain("api_disponivel: form.api_disponivel");
  });

  it("a edição grava os três valores", () => {
    const update = pagina.slice(
      pagina.indexOf("const updateMutation"),
      pagina.indexOf("const deleteMutation"),
    );
    expect(update).toContain("score_performance: notaParaBanco()");
    expect(update).toContain("prazo_medio_dias: prazoParaBanco()");
    expect(update).toContain("api_disponivel: form.api_disponivel");
  });

  it("abrir para editar carrega o que está no banco", () => {
    const abrir = pagina.slice(
      pagina.indexOf("const openEdit"),
      pagina.indexOf("const handleClearFilters"),
    );
    expect(abrir).toContain(
      't.score_performance == null ? "" : String(t.score_performance)',
    );
    expect(abrir).toContain(
      't.prazo_medio_dias == null ? "" : String(t.prazo_medio_dias)',
    );
    expect(abrir).toContain("api_disponivel: t.api_disponivel ?? false");
  });

  it("campo em branco não inventa número e a nota fica entre 0 e 100", () => {
    const conversores = pagina.slice(
      pagina.indexOf("const notaParaBanco"),
      pagina.indexOf("const insertMutation"),
    );
    expect(conversores).toContain(
      'if (form.score_performance === "") return 0',
    );
    expect(conversores).toContain("Math.min(100, Math.max(0, n))");
    expect(conversores).toContain(
      'if (form.prazo_medio_dias === "") return null',
    );
    expect(conversores).toContain("Math.max(0, n)");
  });
});
