// Contrato de autenticação do sync: com `verify_jwt = false` no config.toml, a
// anon key (pública) passaria pela plataforma. Sem a checagem interna, qualquer
// um dispararia consulta paga à Braspress. Só `x-internal-secret` (cron) ou
// Bearer service_role entram.
import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

const url = "https://localhost/functions/v1/braspress-sync";

Deno.test("braspress-sync: OPTIONS responde sem auth", async () => {
  const res = await handler(new Request(url, { method: "OPTIONS" }));
  assertEquals(res.status, 204);
  await res.text();
});

Deno.test(
  "braspress-sync: sem x-internal-secret nem service_role devolve 401",
  async () => {
    const res = await handler(new Request(url, { method: "POST" }));
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

Deno.test("braspress-sync: x-internal-secret errado nao passa", async () => {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
  try {
    const res = await handler(
      new Request(url, {
        method: "POST",
        headers: { "x-internal-secret": "segredo-errado" },
      }),
    );
    assertEquals(res.status, 401);
    await res.text();
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
  }
});

// Etapa 090 — rastreio unitario sob demanda. O `envioId` abre a function para o
// operador logado (so um envio, com limite), entao o formato dele e recusado
// antes de qualquer consulta, e sem credencial nenhuma continua 401.
Deno.test(
  "braspress-sync: envioId fora do formato uuid devolve 400",
  async () => {
    const res = await handler(
      new Request(`${url}?envioId=nao-e-uuid`, { method: "POST" }),
    );
    assertEquals(res.status, 400);
    const body = await res.json();
    assertEquals(body.error, "ENVIO_ID_INVALIDO");
  },
);

Deno.test(
  "braspress-sync: envioId valido sem credencial continua 401",
  async () => {
    const res = await handler(
      new Request(`${url}?envioId=11111111-2222-3333-4444-555555555555`, {
        method: "POST",
      }),
    );
    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.ok, false);
  },
);

// Contrato de entrada v1: o corpo passou pelo schema de `contract.ts`, depois
// da auth. `INTERNAL_FN_SECRET` aqui so serve para chegar na validacao; sem
// `SUPABASE_URL` o caminho feliz para em 500 SUPABASE_NAO_CONFIGURADO, e e isso
// que prova que o schema NAO recusou o corpo.
async function comSegredo(corpo: unknown): Promise<Response> {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-certo");
  // SUPABASE_URL/SERVICE_ROLE_KEY ficam FORA de proposito: os casos abaixo
  // provam que o schema deixa o corpo passar, e so reconhecem isso pelo 500
  // `SUPABASE_NAO_CONFIGURADO` do passo seguinte (index.ts:392-396). Outro
  // teste do mesmo processo (ai-logistics-assistant/index.test.ts) define as
  // duas no escopo do modulo, e `deno test` roda tudo no mesmo processo: sem
  // apagar aqui, o handler seguiria adiante e os quatro casos falhariam so
  // quando as duas pastas rodam juntas.
  const urlAntes = Deno.env.get("SUPABASE_URL");
  const keyAntes = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  Deno.env.delete("SUPABASE_URL");
  Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY");
  try {
    return await handler(
      new Request(url, {
        method: "POST",
        headers: {
          "x-internal-secret": "segredo-certo",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corpo),
      }),
    );
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
    if (urlAntes !== undefined) Deno.env.set("SUPABASE_URL", urlAntes);
    if (keyAntes !== undefined) {
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", keyAntes);
    }
  }
}

Deno.test(
  "braspress-sync: envioId invalido no corpo vira 422 com o campo no envelope",
  async () => {
    const res = await comSegredo({ envioId: "nao-e-uuid" });
    assertEquals(res.status, 422);
    const body = await res.json();
    assertEquals(body.code, "VALIDATION_FAILED");
    assertEquals(body.fields.length, 1);
    assertEquals(body.fields[0].path, "envioId");
  },
);

Deno.test(
  "braspress-sync: corpo vazio {} nao e recusado pelo schema",
  async () => {
    const res = await comSegredo({});
    assertEquals(res.status, 500);
    assertEquals((await res.json()).error, "SUPABASE_NAO_CONFIGURADO");
  },
);

Deno.test(
  "braspress-sync: envioId uuid no corpo nao e recusado pelo schema",
  async () => {
    const res = await comSegredo({
      envioId: "11111111-2222-3333-4444-555555555555",
    });
    assertEquals(res.status, 500);
    assertEquals((await res.json()).error, "SUPABASE_NAO_CONFIGURADO");
  },
);

// Regra de ouro: o handler IGNORAVA `envioId` de outro tipo e seguia no modo em
// lote. O schema nao pode transformar isso em recusa.
Deno.test(
  "braspress-sync: envioId de outro tipo segue aceito (modo em lote)",
  async () => {
    for (const valor of [12345, null, { a: 1 }, ["x"]]) {
      const res = await comSegredo({ envioId: valor });
      assertEquals(res.status, 500);
      assertEquals((await res.json()).error, "SUPABASE_NAO_CONFIGURADO");
    }
  },
);

// Chave extra: `.passthrough()`, porque o handler nao le nenhuma outra chave.
Deno.test(
  "braspress-sync: chave desconhecida no corpo nao derruba",
  async () => {
    const res = await comSegredo({ campo_que_nao_existe: "valor" });
    assertEquals(res.status, 500);
    assertEquals((await res.json()).error, "SUPABASE_NAO_CONFIGURADO");
  },
);
