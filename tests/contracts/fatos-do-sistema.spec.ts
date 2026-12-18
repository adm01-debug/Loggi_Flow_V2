import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  COBERTURA_RLS_PORCENTO,
  EDGE_FUNCTIONS,
  PIPELINES_CI_CD,
  TELAS_DE_GESTAO,
} from "@/lib/fatosDoSistema";
import { rotas } from "@/lib/routes";

/**
 * A tela de login anuncia números sobre o próprio sistema. Eles eram literais
 * no componente e envelheceram sem ninguém notar (43 edge functions quando são
 * 54; 161 tabelas com RLS; 17 pipelines). Este contrato existe para que o
 * número volte a divergir só com a CI vermelha, e não em produção.
 */

const raiz = process.cwd();

function pastasDeEdgeFunctions(): string[] {
  return readdirSync(join(raiz, "supabase/functions"), { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && entrada.name !== "_shared")
    .map((entrada) => entrada.name);
}

function workflows(): string[] {
  return readdirSync(join(raiz, ".github/workflows"))
    .filter((nome) => nome.endsWith(".yml") || nome.endsWith(".yaml"));
}

describe("fatos do sistema exibidos na tela de login", () => {
  it("EDGE_FUNCTIONS bate com as pastas em supabase/functions", () => {
    expect(EDGE_FUNCTIONS).toBe(pastasDeEdgeFunctions().length);
  });

  it("não conta _shared como edge function", () => {
    expect(pastasDeEdgeFunctions()).not.toContain("_shared");
  });

  it("PIPELINES_CI_CD bate com os workflows em .github/workflows", () => {
    expect(PIPELINES_CI_CD).toBe(workflows().length);
  });

  it("TELAS_DE_GESTAO é derivado do registro de rotas, sem redirecionamento", () => {
    const esperado = rotas.filter((rota) => !rota.redirecionaPara).length;
    expect(TELAS_DE_GESTAO).toBe(esperado);
    expect(TELAS_DE_GESTAO).toBeLessThan(rotas.length);
  });

  it("cobertura de RLS é 100% — o invariante que a CI garante", () => {
    expect(COBERTURA_RLS_PORCENTO).toBe(100);
  });
});

describe("a tela de login não volta a chumbar número nem a prometer plantão", () => {
  const FONTE = readFileSync(
    join(raiz, "src/pages/auth/AuthHeroSection.tsx"),
    "utf8",
  );

  it("os valores dos cards vêm de fatosDoSistema", () => {
    expect(FONTE).toContain('from "@/lib/fatosDoSistema"');
    for (const nome of [
      "EDGE_FUNCTIONS",
      "TELAS_DE_GESTAO",
      "COBERTURA_RLS_PORCENTO",
      "PIPELINES_CI_CD",
    ]) {
      expect(FONTE).toContain(`value: ${nome},`);
    }
  });

  it("não restou nenhum dos números antigos nos cards", () => {
    for (const antigo of ["value: 43,", "value: 78,", "value: 161,", "value: 17,"]) {
      expect(FONTE).not.toContain(antigo);
    }
  });

  it("não promete suporte 24/7, que a empresa não tem contratado", () => {
    expect(FONTE).not.toContain("24/7");
  });

  it("formatValue leva prefixo e sufixo, que AnimatedNumber descarta sozinho", () => {
    expect(FONTE).toContain("${stat.prefix}");
    expect(FONTE).toContain("${stat.suffix}");
  });
});
