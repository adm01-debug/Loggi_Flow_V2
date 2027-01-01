// Contratos de edge function (etapas 020-032 do PLANO_FRONTEND_CONTRATOS).
// Roda com: deno test -A supabase/functions/_shared/contracts/contracts.test.ts
import {
  assertEquals,
  assertNotEquals,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import {
  cnpjSchema,
  cepSchema,
  moneySchema,
  phoneBrSchema,
} from "./schemas/common.ts";
import { parseJsonBody, validarCom } from "./parseBody.ts";
import { ContractFailure } from "./errors.ts";
import { definirRelogio, negociarVersao } from "./version.ts";
import { ok, fail } from "./respond.ts";
import { withContract } from "./withContract.ts";
import {
  carimboDentroDaJanela,
  verifyWebhookHmacWithTimestamp,
} from "../webhookSignatureTimestamp.ts";

function pedido(corpo: string, headers: Record<string, string> = {}): Request {
  return new Request("https://x.test/fn", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: corpo,
  });
}

Deno.test("etapa 022: corpo acima do limite morre antes do parse", async () => {
  const grande = JSON.stringify({ a: "x".repeat(500) });
  let erro: ContractFailure | null = null;
  try {
    await parseJsonBody(pedido(grande), z.object({ a: z.string() }), {
      maxBytes: 100,
    });
  } catch (e) {
    erro = e as ContractFailure;
  }
  assertEquals(erro?.code, "PAYLOAD_TOO_LARGE");
});

Deno.test(
  "etapa 022: JSON invalido vira INVALID_JSON (400), nao 500",
  async () => {
    let erro: ContractFailure | null = null;
    try {
      await parseJsonBody(pedido("{nao e json"), z.object({}));
    } catch (e) {
      erro = e as ContractFailure;
    }
    assertEquals(erro?.code, "INVALID_JSON");
  },
);

Deno.test("etapa 022: falha de schema lista o caminho do campo", () => {
  let erro: ContractFailure | null = null;
  try {
    validarCom(z.object({ entrega: z.object({ peso_kg: z.number() }) }), {
      entrega: { peso_kg: "dez" },
    });
  } catch (e) {
    erro = e as ContractFailure;
  }
  assertEquals(erro?.code, "VALIDATION_FAILED");
  assertEquals(erro?.fields[0].path, "entrega.peso_kg");
});

Deno.test(
  "etapa 024: versao pedida no cabecalho ou na query; ausente = v1",
  () => {
    assertEquals(negociarVersao(pedido("{}"), ["v1", "v2"]).version, "v1");
    assertEquals(
      negociarVersao(pedido("{}", { "x-contract-version": "v2" }), ["v1", "v2"])
        .version,
      "v2",
    );
    const daUrl = new Request("https://x.test/fn?v=v2", {
      method: "POST",
      body: "{}",
    });
    assertEquals(negociarVersao(daUrl, ["v1", "v2"]).version, "v2");
    assertEquals(
      negociarVersao(pedido("{}", { "x-contract-version": "v9" }), ["v1"])
        .aceita,
      false,
    );
  },
);

Deno.test(
  "etapa 024: versao depreciada responde Deprecation, Sunset e Link",
  () => {
    // Relogio fixo antes do sunset: com a data real o teste virou
    // `aceita=false` a partir de 2027-01-01 e derrubou o CI de todo mundo.
    try {
      definirRelogio(() => new Date("2026-12-31T00:00:00Z"));
      const r = negociarVersao(
        pedido("{}", { "x-contract-version": "v1" }),
        ["v1", "v2"],
        {
          v1: { sunset: "Wed, 31 Dec 2026 23:59:59 GMT", sucessora: "v2" },
        },
      );
      assertEquals(r.aceita, true);
      assertEquals(r.headers.Deprecation, "true");
      assertEquals(r.headers.Sunset, "Wed, 31 Dec 2026 23:59:59 GMT");
      assertEquals(r.headers.Link, '<v2>; rel="successor-version"');
    } finally {
      definirRelogio(() => new Date());
    }
  },
);

Deno.test(
  "etapa 023: ok e fail carregam version e requestId no corpo",
  async () => {
    const req = pedido("{}");
    const sucesso = ok({ a: 1 }, req, { version: "v1", requestId: "rid-1" });
    assertEquals(sucesso.status, 200);
    const corpoOk = await sucesso.json();
    assertEquals(corpoOk.version, "v1");
    assertEquals(corpoOk.requestId, "rid-1");

    const erro = fail(
      new ContractFailure("VALIDATION_FAILED", "Payload invalido."),
      req,
      {
        version: "v1",
        requestId: "rid-2",
      },
    );
    assertEquals(erro.status, 422);
    const corpoErro = await erro.json();
    assertEquals(corpoErro.code, "VALIDATION_FAILED");
    assertEquals(corpoErro.requestId, "rid-2");
  },
);

Deno.test(
  "etapa 029: RATE_LIMITED leva Retry-After com os segundos do limitador",
  () => {
    const req = pedido("{}");
    const erro = fail(
      new ContractFailure("RATE_LIMITED", "Muitas requisicoes.", [], 42),
      req,
      { version: "v1", requestId: "rid-3" },
    );
    assertEquals(erro.status, 429);
    assertEquals(erro.headers.get("Retry-After"), "42");
  },
);

Deno.test(
  "etapa 029: erro sem retryAfter nao inventa o cabecalho Retry-After",
  () => {
    const req = pedido("{}");
    const erro = fail(
      new ContractFailure("RATE_LIMITED", "Muitas requisicoes."),
      req,
      { version: "v1", requestId: null },
    );
    assertEquals(erro.status, 429);
    assertEquals(erro.headers.get("Retry-After"), null);
  },
);

Deno.test(
  "etapa 032: OPTIONS devolve preflight e metodo errado devolve 405 com Allow",
  async () => {
    // deno-lint-ignore require-await -- assinatura Promise<T> exigida pelo contrato
    const handler = withContract({ name: "t", methods: ["POST"] }, async () =>
      ok({}, pedido("{}"), { version: "v1", requestId: null }),
    );

    const preflight = await handler(
      new Request("https://x.test/fn", { method: "OPTIONS" }),
    );
    assertEquals(preflight.status, 204);

    const errado = await handler(
      new Request("https://x.test/fn", { method: "GET" }),
    );
    assertEquals(errado.status, 405);
    assertEquals(errado.headers.get("Allow"), "POST");
  },
);

Deno.test(
  "etapa 032: excecao inesperada vira INTERNAL_ERROR sem vazar a mensagem",
  async () => {
    const handler = withContract({ name: "t" }, () => {
      throw new Error("connection string postgres://usuario:senha@host");
    });
    const resposta = await handler(pedido("{}"));
    assertEquals(resposta.status, 500);
    const texto = await resposta.text();
    assertEquals(texto.includes("senha"), false);
    assertEquals(JSON.parse(texto).code, "INTERNAL_ERROR");
  },
);

Deno.test(
  "etapa 032: ContractFailure do handler vira o status do catalogo",
  async () => {
    const handler = withContract({ name: "t" }, () => {
      throw new ContractFailure("UNAUTHORIZED", "sem token");
    });
    const resposta = await handler(pedido("{}"));
    assertEquals(resposta.status, 401);
  },
);

Deno.test("etapa 031: CNPJ confere digito verificador, nao so tamanho", () => {
  assertEquals(cnpjSchema.safeParse("11.222.333/0001-81").success, true);
  assertEquals(cnpjSchema.safeParse("11.222.333/0001-82").success, false);
  assertEquals(cnpjSchema.safeParse("00000000000000").success, false);
  assertEquals(cnpjSchema.safeParse("123").success, false);
});

Deno.test(
  "etapa 031: CEP, telefone e dinheiro normalizam para o formato do banco",
  () => {
    assertEquals(cepSchema.parse("01310-100"), "01310-100");
    assertEquals(cepSchema.parse("01310100"), "01310-100");
    assertEquals(cepSchema.safeParse("0131").success, false);

    assertEquals(phoneBrSchema.parse("(11) 99999-9999"), "+5511999999999");
    assertEquals(phoneBrSchema.parse("5511999999999"), "+5511999999999");
    assertEquals(phoneBrSchema.parse("+55 11 3333-4444"), "+551133334444");
    assertEquals(phoneBrSchema.safeParse("999").success, false);

    assertEquals(moneySchema.safeParse(1990).success, true);
    assertEquals(moneySchema.safeParse(19.9).success, false);
    assertEquals(moneySchema.safeParse(-1).success, false);
  },
);

Deno.test("etapa 027: carimbo velho recusa a assinatura (replay)", async () => {
  Deno.env.set("TEST_TS_SECRET", "segredo-de-teste");
  const corpo = '{"event_id":"evt_1"}';
  const agora = 1_700_000_000_000;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode("segredo-de-teste"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinar = async (carimbo: string) => {
    const buf = await crypto.subtle.sign(
      "HMAC",
      key,
      enc.encode(`${carimbo}.${corpo}`),
    );
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  };

  const agoraSeg = String(Math.floor(agora / 1000));
  const assinaturaAtual = await assinar(agoraSeg);
  assertEquals(
    await verifyWebhookHmacWithTimestamp(
      corpo,
      assinaturaAtual,
      agoraSeg,
      "TEST_TS_SECRET",
      {
        agoraMs: agora,
      },
    ),
    true,
  );
  assertEquals(
    await verifyWebhookHmacWithTimestamp(
      corpo,
      `sha256=${assinaturaAtual}`,
      agoraSeg,
      "TEST_TS_SECRET",
      {
        agoraMs: agora,
      },
    ),
    true,
  );

  const velho = String(Math.floor(agora / 1000) - 600);
  const assinaturaVelha = await assinar(velho);
  assertEquals(
    await verifyWebhookHmacWithTimestamp(
      corpo,
      assinaturaVelha,
      velho,
      "TEST_TS_SECRET",
      {
        agoraMs: agora,
      },
    ),
    false,
  );
  assertEquals(carimboDentroDaJanela(null).ok, false);
  assertEquals(carimboDentroDaJanela("abc").ok, false);
  Deno.env.delete("TEST_TS_SECRET");
});

Deno.test(
  "etapa 027: segredo ausente recusa, mesmo com carimbo de agora",
  async () => {
    const corpo = "{}";
    const carimbo = String(Math.floor(Date.now() / 1000));
    assertEquals(
      await verifyWebhookHmacWithTimestamp(
        corpo,
        "sha256=deadbeef",
        carimbo,
        "TEST_TS_AUSENTE",
      ),
      false,
    );
  },
);

Deno.test(
  "etapa 022: lerCorpoCru usa content-length declarado antes de ler",
  async () => {
    let erro: ContractFailure | null = null;
    try {
      await parseJsonBody(
        pedido("{}", { "content-length": "999999" }),
        z.object({}),
        { maxBytes: 100 },
      );
    } catch (e) {
      erro = e as ContractFailure;
    }
    assertEquals(erro?.code, "PAYLOAD_TOO_LARGE");
    assertNotEquals(erro, null);
  },
);
