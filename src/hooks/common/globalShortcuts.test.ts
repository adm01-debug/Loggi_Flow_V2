import { describe, expect, it } from "vitest";

import { GLOBAL_SHORTCUTS } from "./useKeyboardShortcuts";

describe("GLOBAL_SHORTCUTS", () => {
  it("documenta os atalhos que brigam com o navegador (etapa 142)", () => {
    const comNota = GLOBAL_SHORTCUTS.filter((s) => s.conflito);
    const teclas = comNota.map((s) => s.keys.join("+"));
    expect(teclas).toEqual(expect.arrayContaining(["Alt+←", "Alt+→", "Ctrl+K"]));
    for (const atalho of comNota) {
      expect(atalho.conflito!.length).toBeGreaterThan(20);
    }
  });

  it("lista as sequências G+D e G+C e o Shift+?", () => {
    const descricoes = GLOBAL_SHORTCUTS.map((s) => s.keys.join(" "));
    expect(descricoes).toContain("G então D");
    expect(descricoes).toContain("G então C");
    expect(descricoes).toContain("Shift ?");
  });

  it("não anuncia atalho sem handler (Ctrl+B, Ctrl+S, Delete)", () => {
    const todos = GLOBAL_SHORTCUTS.map((s) => s.keys.join("+"));
    expect(todos).not.toContain("Ctrl+B");
    expect(todos).not.toContain("Ctrl+S");
    expect(todos).not.toContain("Delete");
  });
});
