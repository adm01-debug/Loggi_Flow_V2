/**
 * O contrato v1 recusa o MESMO conjunto que `parseAssistantRequest` ja recusava
 * — nunca mais. Cada caso aqui foi medido contra `parse.ts` antes de virar
 * assercao: o que passava continua passando, so o formato da recusa mudou.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import {
  MAX_HISTORY_ITEM_LENGTH,
  MAX_HISTORY_ITEMS,
  MAX_MESSAGE_LENGTH,
  parseAssistantRequest,
} from "./parse.ts";

/** Caminho do primeiro campo citado na recusa, no formato do envelope. */
function primeiroPath(corpo: unknown): string | null {
  const r = v1.safeParse(corpo);
  if (r.success) return null;
  return r.error.issues[0].path.join(".") || "(raiz)";
}

/** O parse antigo aceita? (a referencia de "o que ja era aceito") */
function parseAntigoAceita(corpo: unknown): boolean {
  try {
    parseAssistantRequest(corpo);
    return true;
  } catch {
    return false;
  }
}

const ACEITOS: Record<string, unknown> = {
  "pedido minimo": { message: "Quais alertas criticos agora?" },
  "espaco nas pontas": { message: "  resumo do dia  " },
  "alias prompt": { prompt: "e agora?" },
  // `??` so cai no alias quando `message` e null/ausente: este corpo era aceito.
  "message null com prompt": { message: null, prompt: "e agora?" },
  // `??` nem olha para `prompt` quando `message` veio: o tipo do alias era
  // ignorado e o corpo passava. Medido em 2026-12-27 contra `parse.ts`.
  "alias com tipo trocado ao lado de message valida": {
    message: "oi",
    prompt: 123,
  },
  "alias vazio como objeto ao lado de message valida": {
    message: "oi",
    prompt: {},
  },
  "alias com espaco nas pontas": { prompt: "  e agora?  " },
  "stream null": { message: "oi", stream: null },
  "stream booleano": { message: "oi", stream: true },
  "historico null": { message: "oi", conversationHistory: null },
  "historico vazio": { message: "oi", conversationHistory: [] },
  // `requireEnum` devolve o valor APARADO antes de conferir a lista.
  "role com espaco em volta": {
    message: "oi",
    conversationHistory: [{ role: " user ", content: "bom dia" }],
  },
  // O handler le so `role` e `content` do item e ignora o resto do corpo.
  "campo extra no corpo e no item": {
    message: "oi",
    campo_que_nao_existe: "valor",
    conversationHistory: [{ role: "user", content: "oi", extra: 1 }],
  },
  "teto exato da pergunta": { message: "a".repeat(MAX_MESSAGE_LENGTH) },
  // O teto e medido no texto APARADO: 4000 + espacos cabia.
  "teto exato com espaco sobrando": {
    message: `  ${"a".repeat(MAX_MESSAGE_LENGTH)}  `,
  },
  "historico no limite de itens": {
    message: "oi",
    conversationHistory: Array.from({ length: MAX_HISTORY_ITEMS }, () => ({
      role: "assistant",
      content: "ok",
    })),
  },
  "conteudo no teto exato": {
    message: "oi",
    conversationHistory: [
      { role: "user", content: "a".repeat(MAX_HISTORY_ITEM_LENGTH) },
    ],
  },
};

for (const [titulo, corpo] of Object.entries(ACEITOS)) {
  Deno.test(`v1 aceita o que ja era aceito: ${titulo}`, () => {
    assert(
      parseAntigoAceita(corpo),
      `${titulo} nao era aceito antes do schema`,
    );
    const r = v1.safeParse(corpo);
    assert(
      r.success,
      `${titulo} passou a ser recusado: ${JSON.stringify(
        r.success ? [] : r.error.issues,
      )}`,
    );
  });
}

const RECUSADOS: Record<string, { corpo: unknown; path: string }> = {
  "sem mensagem": { corpo: {}, path: "message" },
  "message null sem alias": { corpo: { message: null }, path: "message" },
  "message so com espaco": { corpo: { message: "   " }, path: "message" },
  "message vazia": { corpo: { message: "" }, path: "message" },
  "message com tipo trocado": { corpo: { message: 12345 }, path: "message" },
  // Sozinho o alias e lido: tipo trocado segue recusado, no mesmo `field` de
  // antes (`message`, porque e o valor resolvido que o handler mediu).
  "alias com tipo trocado sozinho": { corpo: { prompt: 123 }, path: "message" },
  "alias so com espaco": { corpo: { prompt: "   " }, path: "message" },
  "alias acima do teto": {
    corpo: { prompt: "a".repeat(MAX_MESSAGE_LENGTH + 1) },
    path: "message",
  },
  "pergunta um caractere acima do teto": {
    corpo: { message: "a".repeat(MAX_MESSAGE_LENGTH + 1) },
    path: "message",
  },
  "stream que ligaria SSE por ser truthy": {
    corpo: { message: "oi", stream: "true" },
    path: "stream",
  },
  "historico que nao e lista": {
    corpo: { message: "oi", conversationHistory: "x" },
    path: "conversationHistory",
  },
  "historico acima do corte do provedor": {
    corpo: {
      message: "oi",
      conversationHistory: Array.from(
        { length: MAX_HISTORY_ITEMS + 1 },
        () => ({ role: "user", content: "oi" }),
      ),
    },
    path: "conversationHistory",
  },
  "role fora da lista": {
    corpo: {
      message: "oi",
      conversationHistory: [{ role: "tool", content: "x" }],
    },
    path: "conversationHistory.0.role",
  },
  "conteudo acima do teto": {
    corpo: {
      message: "oi",
      conversationHistory: [
        {
          role: "assistant",
          content: "a".repeat(MAX_HISTORY_ITEM_LENGTH + 1),
        },
      ],
    },
    path: "conversationHistory.0.content",
  },
  "conteudo so com espaco": {
    corpo: {
      message: "oi",
      conversationHistory: [{ role: "user", content: "   " }],
    },
    path: "conversationHistory.0.content",
  },
};

for (const [titulo, caso] of Object.entries(RECUSADOS)) {
  Deno.test(`v1 recusa o que ja era recusado: ${titulo}`, () => {
    assert(
      !parseAntigoAceita(caso.corpo),
      `${titulo} era ACEITO antes: o schema nao pode recusa-lo`,
    );
    assertEquals(primeiroPath(caso.corpo), caso.path);
  });
}

Deno.test("um erro por campo: nenhum path se repete em fields[]", () => {
  for (const caso of Object.values(RECUSADOS)) {
    const r = v1.safeParse(caso.corpo);
    assert(!r.success);
    const paths = r.error.issues.map((i) => i.path.join("."));
    assertEquals(
      new Set(paths).size,
      paths.length,
      `path repetido em fields[]: ${paths.join(", ")}`,
    );
  }
});

Deno.test("corpo que nem e objeto continua recusado", () => {
  for (const corpo of ["oi", null, ["oi"], 42]) {
    assert(!parseAntigoAceita(corpo));
    assertEquals(primeiroPath(corpo), "(raiz)");
  }
});
