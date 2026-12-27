/**
 * Etapa 072: apagar dado do titular nao tem desfazer.
 *
 * `confirm` e literal `true` de proposito: string "true", 1 ou "sim" nao valem,
 * para que script mal montado nao apague o usuario errado.
 *
 * Os casos sao os mesmos que exercitavam o antigo `validarEliminacao` (que
 * vivia em `index.ts` e saiu quando o schema passou a recusar exatamente o
 * mesmo conjunto): o que se mede aqui e que o CONJUNTO recusado nao mudou ao
 * trocar a validacao solta pelo schema Zod ligado ao handler.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

/** Primeiro `path` recusado, ou `null` quando o corpo passou. */
function campoRecusado(corpo: unknown): string | null {
  const r = v1.safeParse(corpo);
  if (r.success) return null;
  return r.error.issues[0].path.join(".") || "(raiz)";
}

Deno.test("uuid com confirm true passa", () => {
  const r = v1.safeParse({ userId: UUID, confirm: true });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.userId, UUID);
});

Deno.test("sem confirm e recusado", () => {
  assertEquals(campoRecusado({ userId: UUID }), "confirm");
});

Deno.test("confirm em texto ou numero nao vale", () => {
  for (const confirm of ["true", 1, "sim", {}]) {
    assertEquals(
      campoRecusado({ userId: UUID, confirm }),
      "confirm",
      String(confirm),
    );
  }
});

Deno.test("confirm false e recusado", () => {
  assertEquals(campoRecusado({ userId: UUID, confirm: false }), "confirm");
});

Deno.test("userId que nao e uuid e recusado antes de apagar", () => {
  for (const userId of ["", "abc", 42, undefined, ` ${UUID} `]) {
    assertEquals(
      campoRecusado({ userId, confirm: true }),
      "userId",
      String(userId),
    );
  }
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", []]) {
    assert(campoRecusado(corpo) !== null, JSON.stringify(corpo));
  }
});

Deno.test("campo extra nao derruba a requisicao (passthrough)", () => {
  // O handler le so `userId` e `confirm`; chave a mais nunca foi recusada.
  assertEquals(
    campoRecusado({ userId: UUID, confirm: true, motivo: "lgpd" }),
    null,
  );
});

Deno.test("um erro por campo", () => {
  // `.refine` encadeado devolveria dois objetos com o mesmo `path` e o front
  // montaria duas mensagens para o mesmo campo. Medido em 2026-12-26: um so.
  const r = v1.safeParse({ userId: "", confirm: true });
  assert(!r.success);
  assertEquals(
    r.error.issues.filter((i) => i.path.join(".") === "userId").length,
    1,
  );
});
