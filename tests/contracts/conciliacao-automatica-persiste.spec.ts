import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normaliza, semComentarios } from "./_fonte";

// A tela de Conciliacao Automatica cruzava as faturas em memoria: o resultado
// aparecia na tela e morria com a aba, e o item importado seguia `pendente`
// para sempre. Nada chegava a `conciliacao_itens_importados`, entao a aba de
// conciliacao por fatura nunca via o cruzamento.
const PAGINA = join(process.cwd(), "src/pages/ConciliacaoAutomatica.tsx");
const fonteCru = readFileSync(PAGINA, "utf8");
const fonte = normaliza(semComentarios(fonteCru));
// Sem espaco: o prettier reparte a chamada em varias linhas.
const colado = fonte.replace(/\s+/g, "");

describe("conciliacao automatica grava o resultado", () => {
  it("persiste no item importado, nao so no estado da tela", () => {
    const gravacao = colado.match(
      /from\("conciliacao_itens_importados"\)\.upsert\(/g,
    );
    expect(gravacao).toHaveLength(1);
    expect(colado).toContain("persistirResultado(results,user?.id)");
  });

  it("grava os campos que a tabela espera", () => {
    for (const campo of [
      "item_sistema_id:r.entrega_id",
      "diferenca_valor",
      "conciliado_em",
      "conciliado_por",
    ]) {
      expect(colado).toContain(campo);
    }
  });

  it("sem_match continua pendente: o CHECK da tabela nao aceita outro valor", () => {
    expect(colado).toContain('r.status==="sem_match"?"pendente"');
    expect(colado).not.toContain('"sem_match"?"sem_match"');
  });

  it("uma entrega concilia com um item so", () => {
    expect(colado).toContain("entregasUsadas.add(");
    expect(colado.match(/entregasUsadas\.has\(/g)).toHaveLength(2);
    expect(colado).toContain("if(entregasUsadas.has(e.id))returnfalse;");
  });

  // Item #35 da auditoria: com a gravacao falhando, a tela mostrava os KPIs da
  // rodada como se estivessem salvos. O aviso precisa dizer que NAO salvou.
  it("o erro de gravacao diz que o resultado nao foi salvo", () => {
    expect(fonte).toContain("A conciliação NÃO foi salva");
    expect(fonte).toContain("itens gravados");
    expect(colado).toContain("setResultadoNaoGravado(results)");
    expect(fonte).toContain("Cruzamento NÃO salvo");
  });
});
