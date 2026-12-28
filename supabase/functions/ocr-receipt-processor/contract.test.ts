/**
 * Paridade do schema `v1` com o que o handler JA aceitava: cada caso roda nos
 * DOIS lados — `v1.safeParse` e `parseReceiptRequest` (`parse.ts`, o
 * `requireString` que recusava antes de o schema ser ligado). O que se mede e
 * que o CONJUNTO recusado nao mudou; so o envelope mudou.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import {
  MAX_STORAGE_PATH_LENGTH,
  parseReceiptRequest,
  parseStoragePath,
} from "./parse.ts";

const ENTREGA = "8f14e45f-ceea-467a-9c1e-1c2b3d4e5f60";
const CAMINHO = `entregas/${ENTREGA}_1730000000000.pdf`;
const VALIDO = { storage_path: CAMINHO, delivery_id: ENTREGA };

function aceitou(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new Error(
      "esperava sucesso, veio: " + JSON.stringify(r.error.issues),
    );
  }
  return r.data as Record<string, unknown>;
}

/** Falha com UM issue so, no caminho pedido (um erro por campo). */
function recusou(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assert(!r.success, "esperava falha em " + caminho);
  const caminhos = r.error.issues.map((i) => i.path.join("."));
  assertEquals(caminhos, [caminho]);
  return r.error.issues[0];
}

/** `parse.ts` tambem recusa (o conjunto nao mudou). */
function parseRecusa(corpo: unknown): boolean {
  try {
    parseReceiptRequest(corpo);
    return false;
  } catch {
    return true;
  }
}

Deno.test("ocr v1: menor corpo valido passa, com os valores aparados", () => {
  assertEquals(aceitou(VALIDO), VALIDO);
  assertEquals(parseReceiptRequest(VALIDO), {
    storagePath: CAMINHO,
    deliveryId: ENTREGA,
  });
});

Deno.test(
  "ocr v1: espaco em volta segue aceito (requireString aparava)",
  () => {
    const comEspaco = {
      storage_path: `  ${CAMINHO}  `,
      delivery_id: ` ${ENTREGA} `,
    };
    // Medido em `parse.ts`: o valor chegava APARADO ao `download` e aos filtros.
    assertEquals(parseStoragePath(comEspaco), CAMINHO);
    assertEquals(aceitou(comEspaco), VALIDO);
  },
);

Deno.test(
  "ocr v1: storage_path ausente, tipo, vazio e null viram um erro so",
  () => {
    for (const corpo of [
      { delivery_id: ENTREGA },
      { ...VALIDO, storage_path: 12345 },
      { ...VALIDO, storage_path: "" },
      { ...VALIDO, storage_path: "   " },
      { ...VALIDO, storage_path: null },
    ]) {
      recusou(corpo, "storage_path");
      assert(parseRecusa(corpo), "parse.ts tambem recusava este corpo");
    }
  },
);

Deno.test(
  "ocr v1: delivery_id ausente, tipo, vazio e null viram um erro so",
  () => {
    for (const corpo of [
      { storage_path: CAMINHO },
      { ...VALIDO, delivery_id: 12345 },
      { ...VALIDO, delivery_id: "" },
      { ...VALIDO, delivery_id: "   " },
      { ...VALIDO, delivery_id: null },
    ]) {
      recusou(corpo, "delivery_id");
      assert(parseRecusa(corpo), "parse.ts tambem recusava este corpo");
    }
  },
);

Deno.test(
  "ocr v1: caminho fora de entregas e travessia continuam recusados",
  () => {
    for (const storage_path of [
      "../fora.pdf",
      "documents/outro.pdf",
      "/etc/passwd",
      "entregas",
      "receipts/x.pdf",
      "entregas/../secret.pdf",
      "entregas/sub/arquivo.pdf",
    ]) {
      const corpo = { ...VALIDO, storage_path };
      assertEquals(
        recusou(corpo, "storage_path").message,
        "storage_path has invalid format",
      );
      assert(parseRecusa(corpo), "parse.ts tambem recusava " + storage_path);
    }
  },
);

Deno.test("ocr v1: teto do caminho mede o texto aparado e cita 300", () => {
  const corpo = {
    ...VALIDO,
    storage_path: `entregas/${"a".repeat(MAX_STORAGE_PATH_LENGTH)}.pdf`,
  };
  // `requireString` mede o tamanho ANTES do formato, entao a mensagem e a do
  // teto e nao a do regex — mesma ordem aqui.
  assert(
    recusou(corpo, "storage_path").message.includes(
      String(MAX_STORAGE_PATH_LENGTH),
    ),
  );
  assert(parseRecusa(corpo), "parse.ts tambem recusava");
});

Deno.test("ocr v1: delivery_id sem teto proprio — 64 caracteres passa", () => {
  // `parse.ts:40-45` chama `requireString` SEM `maxLength`: o unico limite e o
  // do formato (10 a 64). Id de 64 e aceito pelos dois lados.
  const delivery_id = "a".repeat(64);
  assertEquals(aceitou({ ...VALIDO, delivery_id }).delivery_id, delivery_id);
  assertEquals(
    parseReceiptRequest({ ...VALIDO, delivery_id }).deliveryId,
    delivery_id,
  );
  // 65 ja estourava o formato antes do schema.
  const longo = { ...VALIDO, delivery_id: "a".repeat(65) };
  recusou(longo, "delivery_id");
  assert(parseRecusa(longo), "parse.ts tambem recusava");
});

Deno.test("ocr v1: chave extra passa (handler le so os dois campos)", () => {
  const corpo = { ...VALIDO, campo_que_nao_existe: "valor", retries: 3 };
  const dados = aceitou(corpo);
  assertEquals(dados.campo_que_nao_existe, "valor");
  assertEquals(parseRecusa(corpo), false);
});
