import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dataPrevistaEntrega } from "../../supabase/functions/_shared/rodonaves-quotation";

const RAIZ = join(process.cwd(), "supabase/functions");
const EDGE = readFileSync(join(RAIZ, "rodonaves-api/index.ts"), "utf8");

function arquivosDe(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(dir, entrada.name);
    return entrada.isDirectory() ? arquivosDe(caminho) : [caminho];
  });
}

describe("prazo derivado da cotacao", () => {
  it("conta dias uteis a partir do dia seguinte", () => {
    // sexta 04/12/2026 + 1 dia util = segunda 07/12/2026
    expect(dataPrevistaEntrega(1, new Date("2026-12-04T12:00:00"))).toBe(
      "2026-12-07",
    );
  });

  it("pula o fim de semana no meio do prazo", () => {
    // segunda 07/12/2026 + 5 dias uteis = segunda 14/12/2026
    expect(dataPrevistaEntrega(5, new Date("2026-12-07T09:00:00"))).toBe(
      "2026-12-14",
    );
  });

  it("prazo invalido nao inventa data", () => {
    expect(dataPrevistaEntrega(0)).toBeUndefined();
    expect(dataPrevistaEntrega(-3)).toBeUndefined();
    expect(dataPrevistaEntrega(Number.NaN)).toBeUndefined();
  });

  it("nao altera a data base recebida", () => {
    const base = new Date("2026-12-07T09:00:00");
    const antes = base.getTime();
    dataPrevistaEntrega(3, base);
    expect(base.getTime()).toBe(antes);
  });
});

describe("acao deadline: contrato do edge", () => {
  const inicioCase = EDGE.indexOf('case "deadline":');
  const blocoCase = EDGE.slice(inicioCase, EDGE.indexOf("break;", inicioCase));

  it("usa a cotacao, nao um gateway de prazo", () => {
    expect(blocoCase).toContain("prazoPorCotacao");
  });

  it("deriva o prazo de resumoCotacao", () => {
    const inicio = EDGE.indexOf("async function prazoPorCotacao(");
    expect(inicio).toBeGreaterThan(-1);
    const corpo = EDGE.slice(inicio, EDGE.indexOf("\n}", inicio));
    expect(corpo).toContain("simulateQuotation(");
    expect(corpo).toContain("resumoCotacao(");
    expect(corpo).toContain("dataPrevistaEntrega(");
  });

  it("nao referencia mais o dominio legado de prazo", () => {
    const comDominio = arquivosDe(RAIZ)
      .filter((arquivo) => arquivo.endsWith(".ts"))
      .filter((arquivo) => readFileSync(arquivo, "utf8").includes("01wapi"));
    expect(comDominio).toEqual([]);
  });

  it("403 de escopo continua explicito no handler, nao vira erro generico", () => {
    expect(EDGE).toContain('error.code === "RTE_SCOPE_BLOCKED"');
    expect(EDGE).toContain("code: error.code");
  });
});

describe("acao quotation: envelope que a tela le", () => {
  const inicioCase = EDGE.indexOf('case "quotation":');
  const blocoCase = EDGE.slice(
    inicioCase,
    EDGE.indexOf('case "generate-quotation":'),
  );

  it("cache HIT devolve success e data", () => {
    expect(inicioCase).toBeGreaterThan(-1);
    expect(blocoCase).toContain("success: true,");
    expect(blocoCase).toContain("data: cached,");
  });

  it("cache MISS devolve success e data", () => {
    expect(blocoCase).toContain("data: result,");
    expect(blocoCase).toContain('cache: "MISS"');
  });
});