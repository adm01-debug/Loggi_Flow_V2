// Etapa 101: tabela fora da allowlist (ou allowlist nao configurada) nunca
// chega ao banco, e a recusa e 422 com codigo tratavel — nao 500.
// Envelope unico `{code, message, fields[]}` desde que o schema de
// `external-db-bridge` passou a ser ligado ao handler; era `{error, field}`.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as externalDbBridge } from "../../external-db-bridge/index.ts";
import { handler as lgpdErase } from "../../lgpd-erase-user/index.ts";

Deno.env.set("SUPABASE_URL", "https://local.invalid");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
Deno.env.set(
  "SUPABASE_SERVICE_ROLE_KEY",
  "service-role-key-de-teste-0123456789",
);

function postar(
  url: string,
  corpo: unknown,
  headers: Record<string, string> = {},
) {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
      ...headers,
    },
    body: JSON.stringify(corpo),
  });
}

Deno.test(
  "external-db-bridge: allowlist vazia bloqueia qualquer tabela (falha fechada)",
  async () => {
    Deno.env.delete("EXTERNAL_DB_ALLOWED_TABLES");
    const res = await externalDbBridge(
      postar("http://local/external-db-bridge", {
        action: "select",
        table: "profiles",
        filters: [],
      }),
    );
    assertEquals(res.status, 422);
    const corpo = await res.json();
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(
      (corpo.fields as { path: string }[]).map((f) => f.path),
      ["table"],
    );
  },
);

Deno.test(
  "external-db-bridge: tabela fora da allowlist responde 422",
  async () => {
    Deno.env.set("EXTERNAL_DB_ALLOWED_TABLES", "pedidos,entregas");
    const res = await externalDbBridge(
      postar("http://local/external-db-bridge", {
        action: "select",
        table: "auth_users",
        filters: [],
      }),
    );
    assertEquals(res.status, 422);
    const corpo = await res.json();
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(
      (corpo.fields as { path: string }[]).map((f) => f.path),
      ["table"],
    );
    Deno.env.delete("EXTERNAL_DB_ALLOWED_TABLES");
  },
);

Deno.test(
  "external-db-bridge: rpc fora da allowlist responde 422",
  async () => {
    Deno.env.set("EXTERNAL_DB_ALLOWED_RPCS", "contar_pedidos");
    const res = await externalDbBridge(
      postar("http://local/external-db-bridge", {
        action: "rpc",
        rpcName: "apagar_tudo",
        params: {},
      }),
    );
    assertEquals(res.status, 422);
    assertEquals((await res.json()).code, "VALIDATION_FAILED");
    Deno.env.delete("EXTERNAL_DB_ALLOWED_RPCS");
  },
);

// `lgpd-erase-user` confere o token ANTES do corpo, e o teste roda sem rede:
// o que da para provar aqui e a barreira (401 sem chave valida). A recusa de
// `confirm` e de uuid esta coberta pela funcao pura `validarPedido`, que a
// etapa 072 criou e o `deno test` dos modulos ja exercita.
Deno.test(
  "lgpd-erase-user: exige credencial antes de olhar o corpo (401)",
  async () => {
    for (const corpo of [
      { user_id: "11111111-1111-4111-8111-111111111111", confirm: "true" },
      { user_id: "abc", confirm: true },
    ]) {
      const res = await lgpdErase(
        postar("http://local/lgpd-erase-user", corpo),
      );
      assertEquals(res.status, 401, JSON.stringify(corpo));
      assertEquals((await res.json()).error, "Unauthorized");
    }
  },
);
