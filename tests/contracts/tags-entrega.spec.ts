import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TAGS_ENTREGA } from "../../src/lib/tagsEntrega";

// `entregas.tags` era renderizada na fila de despachos e nenhuma tela gravava:
// os badges nunca apareciam. Aqui o alvo e a fiacao do editor de etiquetas.

const raiz = process.cwd();
const fonte = (rel: string) => readFileSync(join(raiz, rel), "utf8");
const modal = fonte("src/components/shipping/ExpeditionDetailsDialog.tsx");
const hook = fonte("src/hooks/shipping/useExpeditionDetails.ts");
const despachos = fonte("src/pages/Despachos.tsx");

describe("editor de etiquetas no modal de despachos", () => {
  it("usa o vocabulário e a regra do lib, não lista própria", () => {
    expect(modal).toContain('from "@/lib/tagsEntrega"');
    expect(modal).toContain("{TAGS_ENTREGA.map((tag) => {");
    expect(modal).toContain("alternarTag(delivery.tags, tag)");
  });

  it("grava o array na entrega aberta", () => {
    // Etapa 132: a escrita saiu do componente e mora no hook.
    expect(modal).toContain("gravarTags(proximas)");
    expect(hook).toContain("{ tags, updated_at: new Date().toISOString() }");
    expect(hook).toContain('.eq("id", deliveryId)');
  });

  it("o botão informa estado ligado/desligado para leitor de tela", () => {
    expect(modal).toContain("aria-pressed={ativa}");
  });

  it("trava os botões enquanto uma etiqueta está salvando", () => {
    expect(modal).toContain("disabled={salvandoTag !== null}");
  });
});

describe("fila de despachos", () => {
  it("traz a coluna e renderiza os badges", () => {
    expect(despachos).toContain("tags: d.tags as string[] | undefined");
    expect(despachos).toContain("item.tags.map((tag, idx) => (");
  });
});

describe("vocabulário", () => {
  it("cobre as seis etiquetas operacionais", () => {
    expect([...TAGS_ENTREGA]).toEqual([
      "frágil",
      "urgente",
      "agendado",
      "refrigerado",
      "volume grande",
      "reentrega",
    ]);
  });
});
