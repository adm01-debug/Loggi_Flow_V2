import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { stub } from "https://deno.land/std@0.168.0/testing/mock.ts";
import { handler } from "./index.ts";

// Grupo C: a acao `run_due` e o que o cron vai chamar a cada 10 minutos. Estes
// testes cobrem os defeitos que o cron transformaria em e-mail errado para o
// cliente: reenvio em loop, "enviado" falso, envio fora de hora e fila travada.
// O PostgREST e o Resend sao falsos: o que se verifica e a sequencia de
// chamadas que a function faz (reservar antes de enviar, nao gravar envio
// quando o Resend recusa, nao gerar relatorio de cadastro quebrado).

const SUPABASE_URL = "https://jvfhclubfpxrtrrazrgr.supabase.co";
Deno.env.set("SUPABASE_URL", SUPABASE_URL);
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");
Deno.env.set("RESEND_API_KEY", "re_test_123");

// requireUser aceita o Bearer do service_role sem `sub` => chamada interna.
const AUTH = { Authorization: "Bearer test-key" };

interface Chamada {
  metodo: string;
  url: string;
  corpo: Record<string, unknown> | undefined;
}

const ANTIGO = "2026-12-01T11:00:00.000Z";

function linha(over: Record<string, unknown> = {}) {
  return {
    id: "r1",
    user_id: "u1",
    name: "Diario de entregas",
    report_type: "entregas",
    frequency: "daily",
    time_of_day: "08:00:00",
    day_of_week: null,
    day_of_month: null,
    recipients: ["cliente@exemplo.com"],
    filters: {},
    next_send_at: ANTIGO,
    ...over,
  };
}

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function ambiente(opts: {
  linhas: unknown[];
  resendStatus?: number;
  falharLastSent?: boolean;
  reservaVazia?: boolean;
}) {
  const chamadas: Chamada[] = [];
  const falso = (entrada: unknown, init: RequestInit = {}) => {
    const url = String(
      typeof entrada === "string" ? entrada : (entrada as Request).url,
    );
    const metodo = (init?.method ?? "GET").toUpperCase();
    const corpo = init?.body
      ? (JSON.parse(String(init.body)) as Record<string, unknown>)
      : undefined;
    chamadas.push({ metodo, url, corpo });

    if (hostDa(url) === "api.resend.com") {
      return Promise.resolve(json({ id: "email-1" }, opts.resendStatus ?? 200));
    }
    if (new URL(url).pathname.startsWith("/rest/v1/scheduled_reports")) {
      if (metodo === "GET") return Promise.resolve(json(opts.linhas));
      if (metodo === "PATCH") {
        if (opts.falharLastSent && corpo?.last_sent_at) {
          return Promise.resolve(json({ message: "boom", code: "XX000" }, 500));
        }
        if (opts.reservaVazia && corpo?.next_send_at) {
          return Promise.resolve(json([]));
        }
        return Promise.resolve(json([{ id: "r1" }]));
      }
    }
    // entregas/coletas/transportadoras: generateReportData.
    return Promise.resolve(json([]));
  };
  return { chamadas, falso };
}

async function runDue(opts: Parameters<typeof ambiente>[0]) {
  const { chamadas, falso } = ambiente(opts);
  // deno-lint-ignore no-explicit-any
  const fetchStub = stub(globalThis, "fetch", falso as any);
  try {
    const res = await handler(
      new Request("https://localhost/scheduled-reports", {
        method: "POST",
        headers: AUTH,
        body: JSON.stringify({ action: "run_due" }),
      }),
    );
    return { res, corpo: await res.json(), chamadas };
  } finally {
    fetchStub.restore();
  }
}

/** Host exato da URL: `includes("api.resend.com")` tambem casaria
 * `https://api.resend.com.atacante.tld/`. */
const hostDa = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

const patches = (c: Chamada[]) =>
  c.filter(
    (x) =>
      x.metodo === "PATCH" &&
      new URL(x.url).pathname.startsWith("/rest/v1/scheduled_reports"),
  );
const resends = (c: Chamada[]) =>
  c.filter((x) => hostDa(x.url) === "api.resend.com");
const consultasRelatorio = (c: Chamada[]) =>
  c.filter((x) => new URL(x.url).pathname.startsWith("/rest/v1/entregas"));
/** PATCH que avanca a agenda (reserva ou reagendamento). */
const avancos = (c: Chamada[]) =>
  patches(c).filter((p) => String(p.corpo?.next_send_at ?? "") > ANTIGO);
/** PATCH que devolve `next_send_at` ao valor lido: reserva desfeita. */
const voltas = (c: Chamada[]) =>
  patches(c).filter((p) => p.corpo?.next_send_at === ANTIGO);

const opcoes = { sanitizeOps: false, sanitizeResources: false } as const;

Deno.test({
  name: "achado 2: Resend recusando (422) nao conta como enviado",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha()],
      resendStatus: 422,
    });

    assertEquals(corpo.enviados, 0);
    assertEquals(corpo.detalhe[0].enviado, false);
    // Nada de last_sent_at: o envio nao aconteceu.
    assertEquals(
      patches(chamadas).filter((p) => p.corpo?.last_sent_at).length,
      0,
    );
  },
});

Deno.test({
  name: "achado 1: falha depois do envio nao reenvia (reserva ja avancou)",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha()],
      falharLastSent: true,
    });

    // O e-mail saiu uma vez e a resposta nao mente sobre isso.
    assertEquals(resends(chamadas).length, 1);
    assertEquals(corpo.detalhe[0].enviado, true);

    // A reserva veio ANTES do envio, condicionada ao next_send_at lido...
    const reserva = patches(chamadas).find((p) => p.corpo?.next_send_at);
    if (!reserva) throw new Error("nenhum UPDATE de reserva");
    const iReserva = chamadas.indexOf(reserva);
    const iEnvio = chamadas.indexOf(resends(chamadas)[0]);
    if (iReserva > iEnvio) throw new Error("reservou depois de enviar");
    assertEquals(reserva.url.includes("next_send_at=eq."), true);
    // ...e avancou a agenda, entao o tique seguinte nao pega a mesma linha.
    if (String(reserva.corpo?.next_send_at) <= ANTIGO) {
      throw new Error(`reserva nao avancou: ${reserva.corpo?.next_send_at}`);
    }
  },
});

Deno.test({
  name: "achado 1: linha ja reservada por outra execucao nao envia",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha()],
      reservaVazia: true,
    });

    assertEquals(resends(chamadas).length, 0);
    assertEquals(corpo.enviados, 0);
    assertEquals(corpo.detalhe[0].motivo, "ja reservado por outra execucao");
  },
});

Deno.test({
  name: "achado 3: next_send_at nulo agenda, nao envia fora de hora",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha({ next_send_at: null })],
    });

    assertEquals(resends(chamadas).length, 0);
    assertEquals(corpo.enviados, 0);
    assertEquals(
      String(corpo.detalhe[0].motivo).startsWith("agendado para"),
      true,
    );
    const agendou = patches(chamadas).find((p) => p.corpo?.next_send_at);
    if (!agendou) throw new Error("nao agendou a linha nova");
    assertEquals(agendou.url.includes("next_send_at=is.null"), true);
  },
});

Deno.test({
  name: "achado 4: sem destinatario sai da fila sem queimar consulta e sem desativar",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha({ recipients: [] })],
    });

    assertEquals(corpo.detalhe[0].motivo, "nao enviado: sem destinatario");
    assertEquals(consultasRelatorio(chamadas).length, 0);
    assertEquals(resends(chamadas).length, 0);
    // Sai da fila de vencidos pela agenda, nao por `is_active = false`: a tela
    // nao tem botao de religar, entao desativar sozinho nao tem volta.
    assertEquals(avancos(chamadas).length, 1);
    assertEquals(
      patches(chamadas).filter((p) => p.corpo?.is_active === false).length,
      0,
    );
  },
});

Deno.test({
  name: "achado 6: report_type fora da lista nao vira e-mail sem resumo",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha({ report_type: "financeiro" })],
    });

    assertEquals(
      corpo.detalhe[0].motivo,
      "nao enviado: tipo nao suportado (financeiro)",
    );
    assertEquals(resends(chamadas).length, 0);
    assertEquals(avancos(chamadas).length, 1);
    assertEquals(
      patches(chamadas).filter((p) => p.corpo?.is_active === false).length,
      0,
    );
  },
});

Deno.test({
  name: "achado 6: filtro nao aplicado nao manda a base inteira",
  ...opcoes,
  async fn() {
    const { corpo, chamadas } = await runDue({
      linhas: [linha({ filters: { cliente_id: "cliente-a" } })],
    });

    assertEquals(
      corpo.detalhe[0].motivo,
      "nao enviado: filtro nao suportado: nenhuma consulta de relatorio aplica filters",
    );
    assertEquals(consultasRelatorio(chamadas).length, 0);
    assertEquals(resends(chamadas).length, 0);
    assertEquals(
      patches(chamadas).filter((p) => p.corpo?.is_active === false).length,
      0,
    );
  },
});

Deno.test({
  name: "achado 4: sem RESEND_API_KEY nem varre a tabela",
  ...opcoes,
  async fn() {
    Deno.env.delete("RESEND_API_KEY");
    try {
      const { res, corpo, chamadas } = await runDue({ linhas: [linha()] });
      assertEquals(res.status, 503);
      assertEquals(corpo.success, false);
      assertEquals(chamadas.length, 0);
    } finally {
      Deno.env.set("RESEND_API_KEY", "re_test_123");
    }
  },
});

// --- Regressao medida na revisao da rodada 1 --------------------------------
// A reserva vem antes do envio (certo: evita reenvio em loop), mas o breaker
// "resend-api" abre em 3 falhas e passa a RECUSAR sem chamar o Resend. Sem
// desfazer a reserva, a ocorrencia era consumida de linhas que nunca tiveram
// uma tentativa de envio: o relatorio do periodo nao saia e ninguem via.

Deno.test({
  name: "regressao: breaker aberto nao queima a ocorrencia do lote",
  ...opcoes,
  async fn() {
    const lote = ["r1", "r2", "r3", "r4", "r5"].map((id) => linha({ id }));
    const { corpo, chamadas } = await runDue({
      linhas: lote,
      resendStatus: 500,
    });

    // Nenhum e-mail saiu e nada foi marcado como enviado.
    assertEquals(corpo.enviados, 0);
    assertEquals(
      patches(chamadas).filter((p) => p.corpo?.last_sent_at).length,
      0,
    );
    // As 5 linhas foram reservadas...
    assertEquals(avancos(chamadas).length, 5);
    // ...e o breaker cortou o resto do lote sem chamar o Resend: TODA linha
    // sem tentativa tem de voltar a estar vencida.
    const tentativas = resends(chamadas).length;
    if (tentativas > 3) {
      throw new Error(`breaker nao cortou: ${tentativas} tentativas`);
    }
    assertEquals(voltas(chamadas).length, 5 - tentativas);
    if (voltas(chamadas).length < 2) {
      throw new Error("nenhuma reserva desfeita: ocorrencia queimada");
    }
    assertEquals(
      corpo.detalhe.filter(
        (d: { motivo?: string }) =>
          d.motivo === "nao enviado, ocorrencia mantida",
      ).length,
      5 - tentativas,
    );
  },
});

Deno.test({
  name: "regressao: com o breaker aberto a linha volta a estar vencida",
  ...opcoes,
  async fn() {
    // Abre o breaker: 3 falhas no Resend (circuitBreaker.ts:18-21).
    await runDue({
      linhas: ["a", "b", "c"].map((id) => linha({ id })),
      resendStatus: 500,
    });

    // Tique seguinte, dentro dos 30s de janela: o Resend nem e chamado.
    const { corpo, chamadas } = await runDue({ linhas: [linha()] });

    assertEquals(resends(chamadas).length, 0);
    assertEquals(corpo.enviados, 0);
    assertEquals(avancos(chamadas).length, 1); // reservou...
    assertEquals(voltas(chamadas).length, 1); // ...e desfez a reserva.
    assertEquals(voltas(chamadas)[0].corpo?.next_send_at, ANTIGO);
    // A volta e condicionada ao valor que esta reserva gravou.
    assertEquals(voltas(chamadas)[0].url.includes("next_send_at=eq."), true);
    assertEquals(corpo.detalhe[0].motivo, "nao enviado, ocorrencia mantida");
  },
});
