/**
 * Etapa 067: `log-security-event` aceitava qualquer corpo.
 *
 * `event_type` sem formato virava coluna grepavel em `security_events`;
 * `metadata` sem teto inflava a linha; `severity` inventada era gravada como
 * veio. O enum de `event_type` NAO e fechado de proposito: a tabela nao tem
 * check e a UI manda rotulo novo sem deploy da function.
 *
 * Quem recusa agora e o schema `v1` ligado ao handler. Os casos abaixo sao os
 * mesmos que o antigo `validarEvento` media — inclusive os que ele ACEITAVA
 * (texto com espaco em volta, `null` em campo opcional, chave extra) — mais a
 * conta de erros por campo: um so, porque o front monta a mensagem do
 * formulario por `fields[].path`.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  MAX_DESCRIPTION,
  MAX_IP,
  MAX_METADATA_BYTES,
  MAX_USER_AGENT,
  v1,
} from "./contract.ts";

const BASE = { event_type: "logout", description: "Saiu do sistema" };

Deno.test("evento minimo passa e severity fica para o handler resolver", () => {
  const r = v1.safeParse(BASE);
  assertEquals(r.success, true);
  if (r.success) {
    assertEquals(r.data.event_type, "logout");
    assertEquals(r.data.severity, undefined);
    assertEquals(r.data.metadata, undefined);
  }
});

Deno.test(
  "event_type e description com espaco em volta continuam aceitos e saem aparados",
  () => {
    // `validarEvento` fazia `.trim()` antes de medir: era aceito e chegava aparado.
    const r = v1.safeParse({
      event_type: "  logout  ",
      description: `  ${"x".repeat(MAX_DESCRIPTION)}  `,
    });
    assertEquals(r.success, true);
    if (r.success) {
      assertEquals(r.data.event_type, "logout");
      assertEquals(r.data.description.length, MAX_DESCRIPTION);
    }
  },
);

Deno.test("event_type fora do formato e recusado, com um erro so", () => {
  for (const tipo of [
    "",
    "Logout",
    "dois espacos",
    "a",
    "x".repeat(65),
    "linha\nquebrada",
  ]) {
    const r = v1.safeParse({ ...BASE, event_type: tipo });
    assertEquals(r.success, false, `deveria recusar: ${JSON.stringify(tipo)}`);
    if (!r.success) {
      assertEquals(r.error.issues.length, 1, JSON.stringify(tipo));
      assertEquals(r.error.issues[0].path.join("."), "event_type");
    }
  }
});

Deno.test(
  "event_type de rotulo novo continua aceito (UI nao precisa deploy)",
  () => {
    const r = v1.safeParse({
      ...BASE,
      event_type: "mfa_device_removido_" + "x".repeat(30),
    });
    assertEquals(r.success, true);
  },
);

Deno.test("description vazia ou gigante e recusada, com um erro so", () => {
  for (const description of ["", "   ", "x".repeat(MAX_DESCRIPTION + 1)]) {
    const r = v1.safeParse({ ...BASE, description });
    assertEquals(r.success, false, `len=${description.length}`);
    if (!r.success) {
      assertEquals(r.error.issues.length, 1, `len=${description.length}`);
      assertEquals(r.error.issues[0].path.join("."), "description");
    }
  }
});

Deno.test("campo ausente ou de tipo trocado aponta o proprio campo", () => {
  for (const campo of ["event_type", "description"]) {
    const semCampo: Record<string, unknown> = { ...BASE };
    delete semCampo[campo];
    for (const corpo of [semCampo, { ...BASE, [campo]: 12345 }]) {
      const r = v1.safeParse(corpo);
      assertEquals(r.success, false, `${campo}: ${JSON.stringify(corpo)}`);
      if (!r.success) assertEquals(r.error.issues[0].path.join("."), campo);
    }
  }
});

Deno.test("severity fora da lista e recusada", () => {
  for (const severity of ["urgente", "low", "INFO", " info "]) {
    // `validarEvento` comparava o valor CRU com a lista, sem `.trim()`:
    // `" info "` ja era recusado.
    const r = v1.safeParse({ ...BASE, severity });
    assertEquals(r.success, false, JSON.stringify(severity));
    if (!r.success) assertEquals(r.error.issues[0].path.join("."), "severity");
  }
});

Deno.test("user_id nao-uuid e recusado", () => {
  const r = v1.safeParse({ ...BASE, user_id: "abc" });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].path.join("."), "user_id");
});

Deno.test("metadata acima de 8 KB serializados e recusada", () => {
  const r = v1.safeParse({
    ...BASE,
    metadata: { lixo: "x".repeat(MAX_METADATA_BYTES + 1_000) },
  });
  assertEquals(r.success, false);
  if (!r.success) {
    assertEquals(r.error.issues.length, 1);
    assertEquals(r.error.issues[0].path.join("."), "metadata");
  }
});

Deno.test("metadata que nao e objeto e recusada", () => {
  for (const metadata of ["texto", 42, ["a"]]) {
    assertEquals(
      v1.safeParse({ ...BASE, metadata }).success,
      false,
      JSON.stringify(metadata),
    );
  }
});

Deno.test(
  "ip_address e user_agent: vazio recusado, teto medido no texto CRU",
  () => {
    // `validarEvento` media `ip.length`/`ua.length` sem aparar: espaco contava.
    assertEquals(v1.safeParse({ ...BASE, ip_address: "" }).success, false);
    assertEquals(v1.safeParse({ ...BASE, user_agent: "" }).success, false);
    assertEquals(
      v1.safeParse({ ...BASE, ip_address: " ".repeat(MAX_IP) }).success,
      true,
    );
    assertEquals(
      v1.safeParse({ ...BASE, ip_address: "x".repeat(MAX_IP + 1) }).success,
      false,
    );
    assertEquals(
      v1.safeParse({ ...BASE, user_agent: "x".repeat(MAX_USER_AGENT) }).success,
      true,
    );
    assertEquals(
      v1.safeParse({ ...BASE, user_agent: "x".repeat(MAX_USER_AGENT + 1) })
        .success,
      false,
    );
  },
);

Deno.test(
  "opcional como null continua aceito (parceiro que serializa ausencia)",
  () => {
    const r = v1.safeParse({
      ...BASE,
      severity: null,
      user_id: null,
      ip_address: null,
      user_agent: null,
      metadata: null,
    });
    assertEquals(r.success, true);
  },
);

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", 42, [1]]) {
    assertEquals(v1.safeParse(corpo).success, false, JSON.stringify(corpo));
  }
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // `.passthrough()`: o handler nao le nenhuma chave fora do contrato.
  assertEquals(
    v1.safeParse({ ...BASE, campo_que_nao_existe: "valor" }).success,
    true,
  );
});
