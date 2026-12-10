// Feature flags por transportadora e por operação — etapa 034 do
// PLANO_TRANSPORTADORAS_200_ETAPAS.
//
// O que se mede: flag ausente não bloqueia nada (ligar o módulo é aditivo); uma
// flag desligada derruba só aquela operação; a flag da operação vence a da
// transportadora; `apenas_admin` barra quem não é admin; e o bloqueio acontece
// antes de chamar a transportadora e antes de gastar a chave de idempotência.
import { describe, expect, it, vi } from "vitest";
import {
  MOTIVO_OPERACAO_DESLIGADA,
  MOTIVO_SOMENTE_ADMIN,
  bloqueioDeOperacao,
  chaveOperacao,
  chaveTransportadora,
  mensagemBloqueio,
  precisaSaberAdmin,
} from "../../supabase/functions/_shared/carrierFlags.ts";
import type { FeatureFlagRow } from "../../supabase/functions/_shared/featureFlags.ts";
import { routeCarrierRequest } from "../../supabase/functions/_shared/carrierGateway.ts";
import { defineCarrierAdapter } from "../../supabase/functions/_shared/carrierAdapter.ts";

function flag(key: string, parcial: Omit<FeatureFlagRow, "key"> = {}): FeatureFlagRow {
  return { key, is_enabled: true, metadata: null, ...parcial };
}

describe("flags de transportadora: chaves e leitura", () => {
  it("a chave da operação é derivada do slug e da operação", () => {
    expect(chaveTransportadora("rodonaves")).toBe("carrier:rodonaves");
    expect(chaveOperacao("rodonaves", "book")).toBe("carrier:rodonaves:book");
  });

  it("sem linhas nada é bloqueado", () => {
    expect(bloqueioDeOperacao(null, "rodonaves", "book")).toBeNull();
    expect(bloqueioDeOperacao([], "rodonaves", "book")).toBeNull();
  });

  it("flag de outra transportadora não interfere", () => {
    expect(
      bloqueioDeOperacao(
        [flag("carrier:lalamove:book", { is_enabled: false })],
        "rodonaves",
        "book",
      ),
    ).toBeNull();
  });

  it("operação desligada devolve o motivo específico", () => {
    expect(
      bloqueioDeOperacao(
        [flag("carrier:rodonaves:book", { is_enabled: false })],
        "rodonaves",
        "book",
      ),
    ).toBe(MOTIVO_OPERACAO_DESLIGADA);
  });

  it("flag da transportadora desliga todas as operações dela", () => {
    const linhas = [flag("carrier:rodonaves", { is_enabled: false })];
    expect(bloqueioDeOperacao(linhas, "rodonaves", "book")).toBe(
      MOTIVO_OPERACAO_DESLIGADA,
    );
    expect(bloqueioDeOperacao(linhas, "rodonaves", "quote")).toBe(
      MOTIVO_OPERACAO_DESLIGADA,
    );
  });

  it("a flag da operação vence a da transportadora (religar uma só)", () => {
    const linhas = [
      flag("carrier:rodonaves", { is_enabled: false }),
      flag("carrier:rodonaves:quote", { is_enabled: true }),
    ];
    expect(bloqueioDeOperacao(linhas, "rodonaves", "quote")).toBeNull();
    expect(bloqueioDeOperacao(linhas, "rodonaves", "book")).toBe(
      MOTIVO_OPERACAO_DESLIGADA,
    );
  });

  it("apenas_admin barra quem não é admin e libera admin", () => {
    const linhas = [
      flag("carrier:rodonaves:book", { metadata: { apenas_admin: true } }),
    ];
    expect(bloqueioDeOperacao(linhas, "rodonaves", "book")).toBe(
      MOTIVO_SOMENTE_ADMIN,
    );
    expect(
      bloqueioDeOperacao(linhas, "rodonaves", "book", { isAdmin: true }),
    ).toBeNull();
  });

  it("apenas_admin aceita o texto \"true\" guardado no metadata", () => {
    const linhas = [
      flag("carrier:rodonaves:book", { metadata: { apenas_admin: "true" } }),
    ];
    expect(bloqueioDeOperacao(linhas, "rodonaves", "book")).toBe(
      MOTIVO_SOMENTE_ADMIN,
    );
  });

  it("só consulta o papel do usuário quando alguma flag exige admin", () => {
    expect(precisaSaberAdmin([])).toBe(false);
    expect(
      precisaSaberAdmin([flag("carrier:rodonaves:book", { is_enabled: false })]),
    ).toBe(false);
    expect(
      precisaSaberAdmin([
        flag("carrier:rodonaves:book", { metadata: { apenas_admin: true } }),
      ]),
    ).toBe(true);
  });

  it("a mensagem diz qual transportadora e operação foram bloqueadas", () => {
    expect(mensagemBloqueio(MOTIVO_OPERACAO_DESLIGADA, "rodonaves", "book"))
      .toContain("rodonaves");
    expect(mensagemBloqueio(MOTIVO_SOMENTE_ADMIN, "rodonaves", "book"))
      .toContain("administradores");
  });
});

describe("gateway respeita as flags", () => {
  function montar() {
    const handler = vi.fn(async () => ({ data: { ok: true } }));
    const adapter = defineCarrierAdapter({
      slug: "rodonaves",
      label: "Rodonaves",
      operations: ["quote", "book"],
      handlers: { quote: handler, book: handler } as never,
    });
    return { adapter, handler };
  }

  it("sem flags a chamada segue normal", async () => {
    const { adapter, handler } = montar();
    const resultado = await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "book", payload: {} },
    });
    expect(resultado.status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("escrita desligada devolve 503 e não chama a transportadora", async () => {
    const { adapter, handler } = montar();
    const resultado = await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "book", payload: {} },
      flags: [flag("carrier:rodonaves:book", { is_enabled: false })],
    });
    expect(resultado.status).toBe(503);
    expect(resultado.body).toMatchObject({
      ok: false,
      code: MOTIVO_OPERACAO_DESLIGADA,
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("bloqueio não gasta a chave de idempotência", async () => {
    const { adapter } = montar();
    const idempotency = vi.fn(async () => ({ repetida: false }));
    await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "book", payload: {} },
      idempotency,
      flags: [flag("carrier:rodonaves", { is_enabled: false })],
    });
    expect(idempotency).not.toHaveBeenCalled();
  });

  it("operação liberada continua funcionando com a transportadora desligada", async () => {
    const { adapter, handler } = montar();
    const resultado = await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "quote", payload: {} },
      flags: [
        flag("carrier:rodonaves", { is_enabled: false }),
        flag("carrier:rodonaves:quote", { is_enabled: true }),
      ],
    });
    expect(resultado.status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("flag de admin bloqueia usuário comum no gateway", async () => {
    const { adapter, handler } = montar();
    const resultado = await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "book", payload: {} },
      flags: [
        flag("carrier:rodonaves:book", { metadata: { apenas_admin: true } }),
      ],
      isAdmin: false,
    });
    expect(resultado.status).toBe(503);
    expect(resultado.body).toMatchObject({ code: MOTIVO_SOMENTE_ADMIN });
    expect(handler).not.toHaveBeenCalled();
  });

  it("admin passa pela flag de admin", async () => {
    const { adapter } = montar();
    const resultado = await routeCarrierRequest({
      adapters: [adapter],
      body: { carrier: "rodonaves", operation: "book", payload: {} },
      flags: [
        flag("carrier:rodonaves:book", { metadata: { apenas_admin: true } }),
      ],
      isAdmin: true,
    });
    expect(resultado.status).toBe(200);
  });
});