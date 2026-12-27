import { assertEquals } from "jsr:@std/assert@1";
import {
  acaoAceita,
  decidirChamada,
  decidirLeitura,
  leituraAceita,
} from "./eventosAdmin.ts";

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

Deno.test("decidirLeitura: painel desconhecido nao vira consulta", () => {
  assertEquals(decidirLeitura({ acao: "tudo" }), {
    ok: false,
    erro: "LEITURA_DESCONHECIDA",
  });
  assertEquals(leituraAceita("reenfileirar"), null);
  assertEquals(leituraAceita("falhas"), "falhas");
});

Deno.test("decidirLeitura: fila le a view, sem filtro", () => {
  const d = decidirLeitura({ acao: "fila" });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.consulta.de, "evento_fila_saude");
  assertEquals(d.consulta.statusEm, null);
  assertEquals(d.consulta.somenteNaoProcessado, false);
});

Deno.test("decidirLeitura: entregas sem status usa os quatro travados", () => {
  const d = decidirLeitura({ acao: "entregas" });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.consulta.de, "outbox_entregas");
  assertEquals(d.consulta.statusEm, ["pendente", "enviando", "erro", "morto"]);
  assertEquals(d.consulta.ordem, {
    coluna: "proxima_tentativa_em",
    ascendente: true,
  });
});

Deno.test("decidirLeitura: status inventado e recusado", () => {
  assertEquals(decidirLeitura({ acao: "entregas", status: ["apagado"] }), {
    ok: false,
    erro: "STATUS_INVALIDO",
  });
  assertEquals(decidirLeitura({ acao: "entregas", status: [] }), {
    ok: false,
    erro: "STATUS_INVALIDO",
  });
  assertEquals(decidirLeitura({ acao: "entregas", status: "erro" }), {
    ok: false,
    erro: "STATUS_INVALIDO",
  });
});

Deno.test("decidirLeitura: limite fora da faixa derruba a consulta", () => {
  assertEquals(decidirLeitura({ acao: "falhas", limite: 0 }), {
    ok: false,
    erro: "LIMITE_INVALIDO",
  });
  assertEquals(decidirLeitura({ acao: "falhas", limite: 501 }), {
    ok: false,
    erro: "LIMITE_INVALIDO",
  });
  const d = decidirLeitura({ acao: "falhas", limite: 50 });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.consulta.limite, 50);
});

Deno.test("decidirLeitura: entradas filtra so o nao processado", () => {
  const d = decidirLeitura({ acao: "entradas" });
  if (!d.ok) throw new Error("devia aceitar");
  assertEquals(d.consulta.de, "evento_inbox");
  assertEquals(d.consulta.somenteNaoProcessado, true);
});

Deno.test("testar_rota assina como loggi_flow e exige destino válido", () => {
  assertEquals(decidirChamada({ acao: "testar_rota", destino: "Estoki X" }).ok, false);
  assertEquals(decidirChamada({ acao: "testar_rota", destino: "estoki.inbox" }), {
    ok: true,
    chamada: {
      rpc: "eventos_rota_testar",
      args: { p_origem: "loggi_flow", p_destino: "estoki.inbox" },
    },
  });
});
