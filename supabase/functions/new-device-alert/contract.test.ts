/**
 * Contrato v1 do `new-device-alert`, agora LIGADO ao handler.
 *
 * Etapa 065: a funcao aceitava qualquer corpo e interpolava `device_info.*`
 * direto no HTML do e-mail — `browser: "<a href='https://atacante'>Clique</a>"`
 * virava link dentro de um e-mail nosso. A recusa existia desde entao, mas em
 * envelope proprio; o schema de `contract.ts` recusa o MESMO conjunto e no
 * envelope unico dos contratos.
 *
 * Os casos abaixo sao os mesmos que o antigo `validarAlerta` tinha, reescritos
 * contra o schema, mais os dois que medem a ligacao: o menor corpo valido nao e
 * recusado, e um corpo invalido sai 422 com `fields[].path` apontando o campo.
 *
 * `user_id`/`user_email` continuam fora do corpo: saem das claims.
 */
// Primeiro import de proposito: seta o ambiente antes do handler subir.
import "../_shared/harnessContrato/envDeTeste.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";
import { escaparHtml, handler } from "./index.ts";
import { TEXTO_MAX, v1 } from "./contract.ts";

const VALIDO = {
  device_info: {
    browser: "Chrome 120",
    os: "Windows 11",
    device_type: "desktop",
  },
  login_time: "2026-12-19T12:00:00.000Z",
};

function comAparelho(extra: Record<string, unknown>) {
  return { ...VALIDO, device_info: { ...VALIDO.device_info, ...extra } };
}

/** `path` de cada problema, na ordem em que o Zod os devolveu. */
function paths(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join("."));
}

Deno.test("menor corpo valido passa e sai aparado", () => {
  const r = v1.safeParse(comAparelho({ browser: "  Chrome 120  " }));
  assertEquals(r.success, true);
  if (r.success) {
    assertEquals(r.data.device_info.browser, "Chrome 120");
    assertEquals(r.data.device_info.ip_address, undefined);
    assertEquals(r.data.device_info.location, undefined);
    // `login_time` sai CRU: o handler o entrega ao `new Date(...)`, e o
    // `validarAlerta` antigo tambem nao o aparava.
    assertEquals(r.data.login_time, VALIDO.login_time);
  }
});

Deno.test("html em browser atravessa o schema e morre no escape", () => {
  const r = v1.safeParse(
    comAparelho({ browser: "<a href='https://atacante'>Clique</a>" }),
  );
  assertEquals(r.success, true);
  if (r.success) {
    const escapado = escaparHtml(r.data.device_info.browser);
    assertEquals(escapado.includes("<"), false);
    assertEquals(escapado.includes(">"), false);
    assertEquals(escapado.startsWith("&lt;a"), true);
  }
});

Deno.test("escaparHtml cobre aspas e e-comercial", () => {
  assertEquals(escaparHtml(`a&b"c'd<e>`), "a&amp;b&quot;c&#39;d&lt;e&gt;");
});

Deno.test("ip invalido e recusado em device_info.ip_address", () => {
  for (const ip of ["", "abc", "999.1.1.1", " 203.0.113.9", 12345]) {
    assertEquals(
      paths(comAparelho({ ip_address: ip })),
      ["device_info.ip_address"],
      String(ip),
    );
  }
});

Deno.test(
  "ip ausente ou null segue valido (o handler usa o IP do pedido)",
  () => {
    for (const ip of [undefined, null, "203.0.113.9", "2001:db8::1"]) {
      const r = v1.safeParse(comAparelho({ ip_address: ip }));
      assertEquals(r.success, true, String(ip));
      if (r.success && typeof ip !== "string") {
        assertEquals(r.data.device_info.ip_address, undefined);
      }
    }
  },
);

Deno.test("campos do aparelho vazios ou gigantes sao recusados", () => {
  assertEquals(paths(comAparelho({ os: "  " })), ["device_info.os"]);
  assertEquals(paths(comAparelho({ browser: "" })), ["device_info.browser"]);
  assertEquals(paths(comAparelho({ device_type: 12345 })), [
    "device_info.device_type",
  ]);
  assertEquals(paths(comAparelho({ browser: "x".repeat(TEXTO_MAX + 1) })), [
    "device_info.browser",
  ]);
  // O teto e medido no texto CRU, como `valor.length > TEXTO_MAX` media: 254
  // caracteres com espaco sobrando passavam de 254 e eram recusados. Medir no
  // texto ja aparado passaria a aceita-los — seria afrouxar o contrato.
  assertEquals(paths(comAparelho({ os: `${"x".repeat(TEXTO_MAX)}  ` })), [
    "device_info.os",
  ]);
  assertEquals(
    v1.safeParse(comAparelho({ os: "x".repeat(TEXTO_MAX) })).success,
    true,
  );
});

Deno.test("um problema por campo, sem path repetido", () => {
  // `.refine` encadeado reportaria vazio E formato no mesmo `path`, e o front
  // mostraria duas mensagens para um campo so.
  assertEquals(paths(comAparelho({ browser: "" })).length, 1);
  assertEquals(paths({ ...VALIDO, login_time: "" }).length, 1);
});

Deno.test("login_time invalido e recusado em login_time", () => {
  for (const t of ["", "ontem", 12345, null, `${"9".repeat(41)}`]) {
    assertEquals(
      paths({ ...VALIDO, login_time: t }),
      ["login_time"],
      String(t),
    );
  }
});

Deno.test("device_info ausente, nulo, array ou nao-objeto e recusado", () => {
  assertEquals(paths({ login_time: VALIDO.login_time }), ["device_info"]);
  for (const info of [null, [], "nao-objeto", 12345]) {
    assertEquals(paths({ ...VALIDO, device_info: info }), ["device_info"]);
  }
});

Deno.test("corpo que nao e objeto e recusado na raiz", () => {
  for (const corpo of [null, "texto", 7, []]) {
    assertEquals(paths(corpo), [""], String(corpo));
  }
});

Deno.test("location e opcional, aceita vazio e aparece quando enviada", () => {
  assertEquals(v1.safeParse(comAparelho({ location: null })).success, true);
  // Texto so com espaco era ACEITO e saia como `undefined`, nao como recusa.
  const vazia = v1.safeParse(comAparelho({ location: "   " }));
  assertEquals(vazia.success && vazia.data.device_info.location, undefined);
  const com = v1.safeParse(comAparelho({ location: "São Paulo, BR" }));
  assertEquals(com.success && com.data.device_info.location, "São Paulo, BR");
  assertEquals(paths(comAparelho({ location: "x".repeat(TEXTO_MAX + 1) })), [
    "device_info.location",
  ]);
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // O handler nunca leu `user_id`/`user_email` do corpo (saem das claims) nem
  // qualquer outra chave: recusa-los agora quebraria quem ja manda a mais.
  const r = v1.safeParse({
    ...VALIDO,
    user_id: "00000000-0000-0000-0000-000000000000",
    user_email: "alguem@exemplo.com",
    device_info: { ...VALIDO.device_info, fingerprint: "abc" },
  });
  assertEquals(r.success, true);
});

/** Chamada real ao handler, passando pela auth por service_role. */
async function chamar(corpo: unknown) {
  stubarFetch();
  try {
    return await invoke(handler, {
      body: corpo,
      headers: { Authorization: "Bearer service-de-teste" },
    });
  } finally {
    restaurarFetch();
  }
}

Deno.test("handler: corpo invalido sai 422 no envelope unico", async () => {
  const res = await chamar(comAparelho({ browser: "" }));
  assertEquals(res.status, 422);
  const erro = res.json as {
    code: string;
    fields: { path: string }[];
    version: string;
  };
  assertEquals(erro.code, "VALIDATION_FAILED");
  assertEquals(
    erro.fields.map((f) => f.path),
    ["device_info.browser"],
  );
  assertEquals(erro.version, "v1");
});

Deno.test(
  "handler: menor corpo valido nao e recusado pelo schema",
  async () => {
    // Sem `RESEND_API_KEY` o envio falha depois da validacao: o que se mede aqui
    // e que o schema nao barrou (nenhum 422 de VALIDATION_FAILED).
    const res = await chamar(VALIDO);
    assert(
      res.status !== 422,
      `schema recusou o proprio payload minimo: ${res.texto.slice(0, 200)}`,
    );
  },
);
