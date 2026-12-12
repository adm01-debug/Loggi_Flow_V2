import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REDIRECIONAMENTOS_ANTIGOS } from "../../src/lib/redirecionamentos";

const app = readFileSync(
  join(process.cwd(), "src", "App.tsx"),
  "utf-8",
);

/**
 * Etapa 183 do plano de UX: o mapa de enderecos descontinuados so vale se
 * estiver de fato registrado no roteador. Sem este contrato o arquivo pode
 * voltar a ser decorativo depois de uma reordenacao de rotas.
 */
describe("redirecionamentos antigos x roteador", () => {
  it("todo endereco do mapa tem rota no App", () => {
    const faltando = REDIRECIONAMENTOS_ANTIGOS.filter(
      (item) => !app.includes(`<Route path="${item.de}"`),
    ).map((item) => item.de);
    expect(faltando).toEqual([]);
  });

  it("a rota sem parametro aponta para o destino do mapa", () => {
    for (const item of REDIRECIONAMENTOS_ANTIGOS) {
      if (item.de.includes(":")) continue;
      const linha = app
        .split("\n")
        .find((l) => l.includes(`<Route path="${item.de}"`));
      expect(linha, item.de).toBeDefined();
      expect(linha, item.de).toContain(`to="${item.para}"`);
    }
  });

  it("a rota com :param repassa o mesmo destino", () => {
    for (const item of REDIRECIONAMENTOS_ANTIGOS) {
      if (!item.de.includes(":")) continue;
      const linha = app
        .split("\n")
        .find((l) => l.includes(`<Route path="${item.de}"`));
      expect(linha, item.de).toBeDefined();
      expect(linha, item.de).toContain(`para="${item.para}"`);
    }
  });
});
