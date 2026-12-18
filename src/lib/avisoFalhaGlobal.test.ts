/**
 * Etapa 125: falha que nenhum `onError` local pegou vira aviso, e aviso
 * repetido dentro de 5 s nao vira aviso duplicado.
 */
import { describe, expect, it } from "vitest";
import { criarAvisoFalhaGlobal } from "@/lib/avisoFalhaGlobal";

function bancada() {
  const avisos: Array<{ titulo: string; texto: string }> = [];
  let t = 1_000;
  const avisar = criarAvisoFalhaGlobal(
    (titulo, texto) => avisos.push({ titulo, texto }),
    () => t,
  );
  return { avisos, avisar, avancar: (ms: number) => { t += ms; } };
}

describe("aviso global de falha (etapa 125)", () => {
  it("emite aviso com titulo e orientacao em portugues", () => {
    const { avisos, avisar } = bancada();
    avisar("carregar os dados", new Error("Failed to fetch"));
    expect(avisos).toHaveLength(1);
    expect(avisos[0].titulo.length).toBeGreaterThan(0);
    expect(avisos[0].texto.length).toBeGreaterThan(0);
    expect(avisos[0].titulo).not.toContain("Failed to fetch");
  });

  it("nao repete o mesmo aviso dentro de 5 s", () => {
    const { avisos, avisar, avancar } = bancada();
    avisar("carregar os dados", new Error("Failed to fetch"));
    avancar(1_000);
    avisar("carregar os dados", new Error("Failed to fetch"));
    expect(avisos).toHaveLength(1);
  });

  it("volta a avisar depois da janela", () => {
    const { avisos, avisar, avancar } = bancada();
    avisar("carregar os dados", new Error("Failed to fetch"));
    avancar(6_000);
    avisar("carregar os dados", new Error("Failed to fetch"));
    expect(avisos).toHaveLength(2);
  });

  it("falhas diferentes viram avisos diferentes", () => {
    const { avisos, avisar } = bancada();
    avisar("carregar os dados", new Error("Failed to fetch"));
    avisar("concluir a alteração", new Error("permission denied"));
    expect(avisos).toHaveLength(2);
  });
});
