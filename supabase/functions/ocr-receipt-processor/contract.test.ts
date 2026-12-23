/**
 * Contrato v1 do `ocr-receipt-processor` — etapa 060.
 *
 * O schema precisa recusar o mesmo que `parse.ts` recusa; qualquer divergencia
 * vira 400 generico depois do `validateContract` em vez do campo culpado.
 */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { v1 } from "./contract.ts";

const ENTREGA = "3f1c9a52-8b2e-4d77-9c11-6a0b1f2e3d44";

function ok(corpo: unknown): Record<string, unknown> {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
  return r.data as Record<string, unknown>;
}

function falha(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assertEquals(r.success, false, "deveria recusar");
  if (!r.success) {
    const caminhos = r.error.issues.map((i) => i.path.join("."));
    assertEquals(
      caminhos.includes(caminho),
      true,
      `esperava erro em ${caminho}, veio ${caminhos.join("|") || "(vazio)"}`,
    );
  }
}

Deno.test("upload normal em entregas/ passa", () => {
  const d = ok({
    storage_path: `entregas/${ENTREGA}_1734567890123.jpg`,
    delivery_id: ENTREGA,
  });
  assertEquals(d.delivery_id, ENTREGA);
});

Deno.test("caminho fora de entregas/ recusa (leitura de outro ponto do bucket)", () => {
  falha({ storage_path: "contratos/segredo.pdf", delivery_id: ENTREGA }, "storage_path");
});

Deno.test("path traversal recusa", () => {
  falha({ storage_path: "entregas/../outro/x.jpg", delivery_id: ENTREGA }, "storage_path");
});

Deno.test("segunda barra recusa (so uma pasta e permitida)", () => {
  falha(
    { storage_path: "entregas/sub/arquivo.jpg", delivery_id: ENTREGA },
    "storage_path",
  );
});

Deno.test("delivery_id fora do padrao recusa", () => {
  falha({ storage_path: "entregas/a.jpg", delivery_id: "curto" }, "delivery_id");
});

Deno.test("campo faltando recusa no nome do campo", () => {
  falha({ storage_path: "entregas/a.jpg" }, "delivery_id");
  falha({ delivery_id: ENTREGA }, "storage_path");
});

Deno.test("campo extra nao derruba (passthrough)", () => {
  const d = ok({
    storage_path: "entregas/a.jpg",
    delivery_id: ENTREGA,
    origem: "pwa",
  });
  assertEquals(d.origem, "pwa");
});

Deno.test("body acima de 8 KB recusa", () => {
  falha(
    {
      storage_path: "entregas/a.jpg",
      delivery_id: ENTREGA,
      blob: "a".repeat(9 * 1024),
    },
    "",
  );
});
