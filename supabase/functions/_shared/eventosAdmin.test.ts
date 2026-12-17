import { assertEquals } from "jsr:@std/assert@1";
import { acaoAceita, decidirChamada } from "./eventosAdmin.ts";

const EVENTO = "6d1a4f2e-9c3b-4a58-8f21-0b7e5c9d1234";

Deno.test("acaoAceita reconhece as quatro acoes e recusa o resto", () => {
  assertEquals(acaoAceita("reenfileirar"), "reenfileirar");
  assertEquals(acaoAceita("reenviar_janela"), "reenviar_janela");
  assertEquals(acaoAceita("reprocessar_entrada"), "reprocessar_entrada");
  assertEquals(acaoAceita("reprocessar_inbox"), "reprocessar_inbox");
  assertEquals(acaoAceita("drop_table"), null);
  assertEquals(acaoAceita(42), null);
});

Deno.test("reenfileirar exige UUID e destino do cadastro", () => {
  assertEquals(
    decidirChamada({
      acao: "reenfileirar",
      evento_id: EVENTO,
      destino: "promo_gifts",
    }),
    {
      ok: true,
      chamada: {
        rpc: "eventos_reenfileirar",
        args: { p_evento_id: EVENTO, p_destino: "promo_gifts" },
      },
    },
  );
  assertEquals(
    decidirChamada({
      acao: "reenfileirar",
      evento_id: "1",
      destino: "promo_gifts",
    }),
    { ok: false, erro: "EVENTO_ID_INVALIDO" },
  );
  assertEquals(
    decidirChamada({
      acao: "reenfileirar",
      evento_id: EVENTO,
      destino: "Promo Gifts",
    }),
    { ok: false, erro: "DESTINO_INVALIDO" },
  );
});

Deno.test(
  "reenviar_janela normaliza as datas e recusa janela invertida",
  () => {
    const ok = decidirChamada({
      acao: "reenviar_janela",
      destino: "promo_gifts",
      de: "2026-12-16T00:00:00Z",
      ate: "2026-12-17T00:00:00Z",
    });
    assertEquals(ok, {
      ok: true,
      chamada: {
        rpc: "eventos_reenviar_janela",
        args: {
          p_destino: "promo_gifts",
          p_de: "2026-12-16T00:00:00.000Z",
          p_ate: "2026-12-17T00:00:00.000Z",
        },
      },
    });

    assertEquals(
      decidirChamada({
        acao: "reenviar_janela",
        destino: "promo_gifts",
        de: "2026-12-17T00:00:00Z",
        ate: "2026-12-16T00:00:00Z",
      }),
      { ok: false, erro: "JANELA_INVERTIDA" },
    );

    assertEquals(
      decidirChamada({
        acao: "reenviar_janela",
        destino: "promo_gifts",
        de: "ontem",
        ate: "hoje",
      }),
      { ok: false, erro: "JANELA_INVALIDA" },
    );
  },
);

Deno.test("reprocessar_entrada so aceita UUID", () => {
  assertEquals(
    decidirChamada({ acao: "reprocessar_entrada", evento_id: EVENTO }),
    {
      ok: true,
      chamada: {
        rpc: "eventos_reprocessar_entrada",
        args: { p_evento_id: EVENTO },
      },
    },
  );
  assertEquals(decidirChamada({ acao: "reprocessar_entrada" }), {
    ok: false,
    erro: "EVENTO_ID_INVALIDO",
  });
});

Deno.test("reprocessar_inbox tem limite padrao 100 e teto 500", () => {
  assertEquals(decidirChamada({ acao: "reprocessar_inbox" }), {
    ok: true,
    chamada: { rpc: "loggi_reprocessar_inbox", args: { p_limite: 100 } },
  });
  assertEquals(decidirChamada({ acao: "reprocessar_inbox", limite: 500 }), {
    ok: true,
    chamada: { rpc: "loggi_reprocessar_inbox", args: { p_limite: 500 } },
  });
  assertEquals(decidirChamada({ acao: "reprocessar_inbox", limite: 501 }), {
    ok: false,
    erro: "LIMITE_INVALIDO",
  });
  assertEquals(decidirChamada({ acao: "reprocessar_inbox", limite: 0 }), {
    ok: false,
    erro: "LIMITE_INVALIDO",
  });
});

Deno.test("acao ausente nao vira chamada nenhuma", () => {
  assertEquals(decidirChamada({}), { ok: false, erro: "ACAO_DESCONHECIDA" });
});
