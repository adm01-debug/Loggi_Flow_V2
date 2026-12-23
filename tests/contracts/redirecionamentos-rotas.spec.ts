import { describe, expect, it } from "vitest";
import { rotas } from "../../src/lib/routes";
import { rotasComElemento } from "../../src/lib/rotasComElemento";

// O mapa de enderecos descontinuados vive no campo `redirecionaPara` de src/lib/routes.ts.
const REDIRECIONAMENTOS_ANTIGOS = rotas
  .filter((rota) => rota.redirecionaPara)
  .map((rota) => ({ de: rota.path, para: rota.redirecionaPara as string }));

/**
 * Etapa 183 do plano de UX: o mapa de enderecos descontinuados so vale se
 * estiver de fato registrado no roteador. Sem este contrato o arquivo pode
 * voltar a ser decorativo depois de uma reordenacao de rotas.
 *
 * Etapa 002: o roteador deixou de ter as `<Route>` escritas no `App.tsx` — elas
 * sao montadas de `rotasComElemento`. O contrato passou a ler esse array, que e
 * exatamente o que o `RotasDoRegistro` percorre, em vez de fatiar o texto do
 * `App.tsx`. Continua pegando regressao: redirecionamento fora do array nao e
 * montado, e o teste falha.
 */
describe("redirecionamentos antigos x roteador", () => {
  it("todo endereco do mapa tem rota montada", () => {
    const montados = new Set(rotasComElemento.map((rota) => rota.path));
    const faltando = REDIRECIONAMENTOS_ANTIGOS.filter(
      (item) => !montados.has(item.de),
    ).map((item) => item.de);
    expect(faltando).toEqual([]);
  });

  it("a rota sem parametro aponta para o destino do mapa", () => {
    for (const item of REDIRECIONAMENTOS_ANTIGOS) {
      if (item.de.includes(":")) continue;
      const rota = rotasComElemento.find(
        (r) =>
          r.path === item.de &&
          (r.tipo === "redireciona" || r.tipo === "antigo"),
      );
      expect(rota, item.de).toBeDefined();
      expect(rota!.alvo, item.de).toBe(item.para);
    }
  });

  it("a rota com :param repassa o mesmo destino", () => {
    for (const item of REDIRECIONAMENTOS_ANTIGOS) {
      if (!item.de.includes(":")) continue;
      const rota = rotasComElemento.find(
        (r) =>
          r.path === item.de &&
          (r.tipo === "redireciona" || r.tipo === "antigo"),
      );
      expect(rota, item.de).toBeDefined();
      expect(rota!.alvo, item.de).toBe(item.para);
    }
  });
});
