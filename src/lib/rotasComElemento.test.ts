// Registro de rotas (etapa 002): o `App.tsx` monta a árvore a partir daqui, então
// um alvo sem tela, um caminho repetido ou um tipo fora da união derrubaria a tela
// em branco na navegação. O `lazy` continua sendo a única parte escrita à mão.
import { describe, expect, it } from "vitest";
import { rotasComElemento, telas } from "./rotasComElemento";
import { rotas } from "./routes";

const TIPOS = new Set(["publica", "privada", "admin", "redireciona", "antigo"]);

describe("rotasComElemento", () => {
  it("declara pelo menos as telas do registro", () => {
    expect(Object.keys(telas).length).toBeGreaterThan(50);
    expect(rotasComElemento.length).toBeGreaterThan(50);
  });

  it("todo alvo aponta para uma tela declarada no mapa de lazy", () => {
    const faltando = rotasComElemento
      .filter((elemento) => elemento.tipo !== "redireciona" && elemento.tipo !== "antigo")
      .filter((elemento) => !(elemento.alvo in telas))
      .map((elemento) => `${elemento.path} -> ${elemento.alvo}`);
    expect(faltando).toEqual([]);
  });

  it("todo alvo de tela está montado em algum caminho", () => {
    const montados = new Set(
      rotasComElemento
        .filter((elemento) => elemento.tipo !== "redireciona" && elemento.tipo !== "antigo")
        .map((elemento) => elemento.alvo),
    );
    const orfas = Object.keys(telas).filter((nome) => !montados.has(nome));
    expect(orfas).toEqual([]);
  });

  it("não repete caminho", () => {
    const caminhos = rotasComElemento.map((elemento) => elemento.path);
    const repetidos = caminhos.filter(
      (caminho, indice) => caminhos.indexOf(caminho) !== indice,
    );
    expect(repetidos).toEqual([]);
  });

  it("usa apenas os tipos previstos e mantém os caminhos absolutos", () => {
    for (const elemento of rotasComElemento) {
      expect(TIPOS.has(elemento.tipo)).toBe(true);
      // o catch-all `*` é a única entrada fora do formato absoluto\n      if (elemento.path !== "*") expect(elemento.path.startsWith("/")).toBe(true);
    }
  });

  it("abre o rastreio público pelo código no caminho", () => {
    const rota = rotasComElemento.find(
      (elemento) => elemento.path === "/rastrear/:trackingCode",
    );
    expect(rota?.tipo).toBe("publica");
    expect(rota?.alvo).toBe("RastreamentoPublico");
  });

  it("todo caminho privado do registro também existe na lista de rotas", () => {
    const doRegistro = new Set(
      rotasComElemento
        .filter((elemento) => elemento.tipo === "privada" || elemento.tipo === "admin")
        .map((elemento) => elemento.path),
    );
    const naLista = new Set(rotas.map((rota) => rota.path));
    const soNoRegistro = [...doRegistro].filter((caminho) => !naLista.has(caminho));
    expect(soNoRegistro).toEqual([]);
  });
});