import { describe, expect, it } from "vitest";
import {
  configuracaoZapp,
  colaboradorEntregavel,
  corpoDoEnvio,
  enviarParaGrupo,
  grupoPorChave,
  enviarPeloZapp,
  PROJETO,
  telefoneEntregavel,
} from "../../supabase/functions/_shared/zappMensagens.ts";

const env = (mapa: Record<string, string>) => (nome: string) => mapa[nome];

// Segredo ficticio montado em runtime: nenhum literal com cara de chave fica no repositorio.
const SEGREDO_ZAPP = ["0123456789", "abcdef"].join("");
const SEGREDO_CURTO = "curt" + "o";

describe("zappMensagens: configuracao", () => {
  it("exige https e segredo com corpo", () => {
    expect(configuracaoZapp(env({}))).toBeNull();
    expect(
      configuracaoZapp(
        env({ ZAPP_MENSAGENS_URL: "http://x/f", ZAPP_MENSAGENS_SECRET: SEGREDO_ZAPP }),
      ),
    ).toBeNull();
    expect(
      configuracaoZapp(
        env({ ZAPP_MENSAGENS_URL: "https://x/f", ZAPP_MENSAGENS_SECRET: SEGREDO_CURTO }),
      ),
    ).toBeNull();
    expect(
      configuracaoZapp(
        env({ ZAPP_MENSAGENS_URL: "https://x/f", ZAPP_MENSAGENS_SECRET: SEGREDO_ZAPP }),
      ),
    ).toEqual({ url: "https://x/f", segredo: SEGREDO_ZAPP });
  });
});

describe("zappMensagens: destinos", () => {
  it("telefone local ganha DDI 55 e E.164 passa intacto", () => {
    expect(telefoneEntregavel("(11) 98888-7777")).toBe("5511988887777");
    expect(telefoneEntregavel("5511988887777")).toBe("5511988887777");
    expect(telefoneEntregavel("nao-e-telefone")).toBeNull();
    expect(telefoneEntregavel(null)).toBeNull();
  });

  it("colaborador vem por id do DP e cai para e-mail; e-mail invalido e recusado", () => {
    expect(colaboradorEntregavel({ id: "usr_01J8ZK", email: "ana@promo.com" })).toEqual({
      colaboradorId: "usr_01J8ZK",
    });
    expect(colaboradorEntregavel({ email: " Ana@Promo.com " })).toEqual({
      emailColaborador: "ana@promo.com",
    });
    expect(colaboradorEntregavel({ id: "  ", email: "sem-arroba" })).toBeNull();
    expect(colaboradorEntregavel({})).toBeNull();
  });

  it("grupo vem por chave cadastrada; JID cru e recusado", () => {
    expect(grupoPorChave(" operacao ")).toEqual({ grupoKey: "operacao" });
    expect(grupoPorChave("120363000000000001@g.us")).toBeNull();
    expect(grupoPorChave("")).toBeNull();
  });

  it("corpo do envio segue o contrato da porta unica", () => {
    expect(
      corpoDoEnvio({ colaboradorId: "usr_01J8ZK" }, "oi", "req-1"),
    ).toEqual({
      action: "send",
      project: PROJETO,
      text: "oi",
      request_id: "req-1",
      audience: "collaborator",
      recipients: [{ collaborator_id: "usr_01J8ZK" }],
    });
    expect(
      corpoDoEnvio({ emailColaborador: "ana@promo.com" }, "oi", "req-1b"),
    ).toMatchObject({ audience: "collaborator", recipients: [{ email: "ana@promo.com" }] });
    expect(corpoDoEnvio({ grupoKey: "operacao" }, "oi", "req-2")).toMatchObject({
      audience: "group",
      group_keys: ["operacao"],
    });
    // Cliente/transportadora: unico destino que ainda aceita telefone.
    expect(corpoDoEnvio({ telefone: "5511988887777" }, "oi", "req-3")).toMatchObject({
      audience: "client",
      recipients: [{ phone: "5511988887777" }],
    });
    expect(PROJETO).toBe("loggi_flow");
  });
});

describe("zappMensagens: envio", () => {
  const config = {
    ZAPP_MENSAGENS_URL: "https://zapp/functions/v1/external-send-message",
    ZAPP_MENSAGENS_SECRET: SEGREDO_ZAPP,
  };

  it("sem canal configurado falha fechado, sem tentar fetch", async () => {
    let chamou = false;
    const resultado = await enviarPeloZapp({ telefone: "5511988887777" }, "oi", {
      lerEnv: env({}),
      fetcher: () => {
        chamou = true;
        return Promise.resolve(new Response("{}"));
      },
    });
    expect(chamou).toBe(false);
    expect(resultado).toEqual({ ok: false, aguardando: "canal_zapp_nao_configurado" });
  });

  it("usa x-cron-secret e o contrato, e conta entregues", async () => {
    let url = "";
    let init: RequestInit | undefined;
    const resultado = await enviarPeloZapp({ telefone: "5511988887777" }, "  oi  ", {
      lerEnv: env(config),
      requestId: "req-9",
      fetcher: (u, i) => {
        url = u;
        init = i;
        return Promise.resolve(
          new Response(JSON.stringify({ delivered: 1, duplicate: 0 }), { status: 200 }),
        );
      },
    });
    expect(url).toBe(config.ZAPP_MENSAGENS_URL);
    expect((init?.headers as Record<string, string>)["x-cron-secret"]).toBe(
      config.ZAPP_MENSAGENS_SECRET,
    );
    expect(JSON.parse(String(init?.body)).text).toBe("oi");
    expect(resultado).toEqual({ ok: true, entregues: 1, duplicado: false });
  });

  it("duplicado conta como entregue (idempotencia)", async () => {
    const resultado = await enviarPeloZapp({ grupoKey: "operacao" }, "oi", {
      lerEnv: env(config),
      fetcher: () =>
        Promise.resolve(
          new Response(JSON.stringify({ delivered: 0, duplicate: 1 }), { status: 200 }),
        ),
    });
    expect(resultado.ok).toBe(true);
    expect(resultado.duplicado).toBe(true);
  });

  it("http de erro, texto invalido e resposta sem entrega viram motivo", async () => {
    const base = { lerEnv: env(config) };
    const http = await enviarPeloZapp({ telefone: "5511988887777" }, "oi", {
      ...base,
      fetcher: () => Promise.resolve(new Response("", { status: 400 })),
    });
    expect(http).toEqual({ ok: false, motivo: "zapp_http_400" });

    const vazio = await enviarPeloZapp({ telefone: "5511988887777" }, "   ", base);
    expect(vazio).toEqual({ ok: false, motivo: "texto_invalido" });

    const longo = await enviarPeloZapp({ telefone: "5511988887777" }, "a".repeat(4097), base);
    expect(longo).toEqual({ ok: false, motivo: "texto_invalido" });

    const nada = await enviarPeloZapp({ telefone: "5511988887777" }, "oi", {
      ...base,
      fetcher: () =>
        Promise.resolve(
          new Response(JSON.stringify({ delivered: 0, duplicate: 0 }), { status: 200 }),
        ),
    });
    expect(nada).toEqual({ ok: false, motivo: "nao_entregue" });
  });

  it("falha de rede nao lanca", async () => {
    const resultado = await enviarPeloZapp({ telefone: "5511988887777" }, "oi", {
      lerEnv: env(config),
      fetcher: () => Promise.reject(new Error("boom")),
    });
    expect(resultado).toEqual({ ok: false, motivo: "boom" });
  });

  it("grupo por proposito exige a chave configurada", async () => {
    const semChave = await enviarParaGrupo("operacao", "oi", { lerEnv: env(config) });
    expect(semChave).toEqual({ ok: false, aguardando: "grupo_nao_configurado:operacao" });

    const comChave = await enviarParaGrupo("operacao", "oi", {
      lerEnv: env({ ...config, ZAPP_GRUPO_OPERACAO: "expedicao" }),
      fetcher: (_u, i) => {
        expect(JSON.parse(String(i?.body))).toMatchObject({
          audience: "group",
          group_keys: ["expedicao"],
        });
        return Promise.resolve(
          new Response(JSON.stringify({ delivered: 1 }), { status: 200 }),
        );
      },
    });
    expect(comChave.ok).toBe(true);
  });
});