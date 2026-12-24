// Ficha 05-05, lacuna 2: o aviso ao cliente que NAO saiu precisa deixar rastro em
// `audit_logs`, senao a tela de Audit Trail mostra so os envios que deram certo e
// a ausencia de aviso fica invisivel para a operacao.
import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { stub } from "https://deno.land/std@0.168.0/testing/mock.ts";

Deno.env.set("SUPABASE_URL", "https://exemplo.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
Deno.env.set("INTERNAL_FN_SECRET", "segredo-de-teste");

const { handler } = await import("./index.ts");

const CABECALHOS = {
  "x-internal-secret": "segredo-de-teste",
  "Content-Type": "application/json",
};

interface Trilha {
  table_name: string;
  record_id: string;
  action: string;
  new_data: Record<string, unknown>;
}

/**
 * Responde as chamadas REST/function que a edge faz e guarda o que foi gravado
 * em `audit_logs`. `telefone` null simula cliente sem telefone cadastrado;
 * `envioOk` false simula a Evolution recusando o envio.
 */
function fingirSupabase(
  gravadas: Trilha[],
  opcoes: { telefone: string | null; envioOk: boolean },
) {
  return stub(
    globalThis,
    "fetch",
    // deno-lint-ignore require-await -- stub de fetch com corpo síncrono
    async (entrada: string | URL | Request, init?: RequestInit) => {
      const url = typeof entrada === "string" ? entrada : entrada.toString();

      if (url.includes("/rest/v1/audit_logs")) {
        gravadas.push(JSON.parse(String(init?.body)) as Trilha);
        return new Response(null, { status: 201 });
      }
      if (url.includes("/rest/v1/feature_flags")) {
        return new Response(JSON.stringify({ is_enabled: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/rest/v1/entregas")) {
        return new Response(
          JSON.stringify({
            id: "entrega-1",
            cliente_id: "cliente-1",
            cliente: { contato_telefone: opcoes.telefone },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/functions/v1/whatsapp-notification")) {
        return new Response(JSON.stringify({ success: opcoes.envioOk }), {
          status: opcoes.envioOk ? 200 : 502,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 404 });
    },
  );
}

function pedido() {
  return new Request("https://localhost/notify-client-status", {
    method: "POST",
    headers: CABECALHOS,
    body: JSON.stringify({ entrega_id: "entrega-1" }),
  });
}

Deno.test({
  name: "cliente sem telefone deixa AVISO_NAO_ENVIADO na trilha",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const gravadas: Trilha[] = [];
    const f = fingirSupabase(gravadas, { telefone: null, envioOk: true });
    try {
      const res = await handler(pedido());
      const corpo = await res.json();
      assertEquals(corpo.skipped, "sem_telefone");
      assertEquals(gravadas.length, 1);
      assertEquals(gravadas[0].action, "AVISO_NAO_ENVIADO");
      assertEquals(gravadas[0].table_name, "whatsapp_notification");
      assertEquals(gravadas[0].record_id, "entrega-1");
      assertEquals(gravadas[0].new_data.motivo, "sem_telefone");
    } finally {
      f.restore();
    }
  },
});

Deno.test({
  name: "envio recusado deixa AVISO_FALHOU na trilha e responde 502",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const gravadas: Trilha[] = [];
    const f = fingirSupabase(gravadas, {
      telefone: "11988887777",
      envioOk: false,
    });
    try {
      const res = await handler(pedido());
      const corpo = await res.json();
      assertEquals(res.status, 502);
      assertEquals(corpo.error, "envio_falhou");
      assertEquals(gravadas.length, 1);
      assertEquals(gravadas[0].action, "AVISO_FALHOU");
      assertEquals(gravadas[0].new_data.causa, "http");
      assertEquals(gravadas[0].new_data.status, 502);
    } finally {
      f.restore();
    }
  },
});

Deno.test({
  name: "telefone do cliente nao entra na trilha",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const gravadas: Trilha[] = [];
    const f = fingirSupabase(gravadas, {
      telefone: "11988887777",
      envioOk: false,
    });
    try {
      await handler(pedido());
      assertEquals(JSON.stringify(gravadas).includes("11988887777"), false);
    } finally {
      f.restore();
    }
  },
});

Deno.test({
  name: "envio bem-sucedido nao grava nada (quem grava e whatsapp-notification)",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const gravadas: Trilha[] = [];
    const f = fingirSupabase(gravadas, {
      telefone: "11988887777",
      envioOk: true,
    });
    try {
      const res = await handler(pedido());
      const corpo = await res.json();
      assertEquals(corpo.sent, true);
      assertEquals(gravadas.length, 0);
    } finally {
      f.restore();
    }
  },
});

/**
 * Etapa 165: mock do caminho de marco. `fases` vem do rastreio gravado,
 * `avisados` do que ja saiu em `notificacoes_envio`. O body que chega em
 * `whatsapp-notification` e a prova de qual texto foi escolhido.
 */
function fingirMarco(
  envios: Array<Record<string, unknown>>,
  opcoes: { fases: string[]; avisados: string[]; faseNoCorpo?: string },
) {
  return stub(
    globalThis,
    "fetch",
    // deno-lint-ignore require-await -- stub de fetch com corpo síncrono
    async (entrada: string | URL | Request, init?: RequestInit) => {
      const url = typeof entrada === "string" ? entrada : entrada.toString();

      if (url.includes("/rest/v1/feature_flags")) {
        return new Response(JSON.stringify({ is_enabled: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/rest/v1/entregas")) {
        return new Response(
          JSON.stringify({
            id: "entrega-1",
            cliente_id: "cliente-1",
            cliente: { contato_telefone: "11988887777" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/rest/v1/envios_transportadora")) {
        return new Response(JSON.stringify([{ id: "envio-1" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/rest/v1/eventos_rastreio")) {
        return new Response(
          JSON.stringify(opcoes.fases.map((fase) => ({ fase }))),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/rest/v1/notificacoes_envio")) {
        return new Response(
          JSON.stringify(opcoes.avisados.map((g) => ({ gatilho: `marco-${g}` }))),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/functions/v1/whatsapp-notification")) {
        envios.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(null, { status: 404 });
    },
  );
}

function pedidoComFase(fase?: string) {
  return new Request("https://localhost/notify-client-status", {
    method: "POST",
    headers: CABECALHOS,
    body: JSON.stringify(
      fase ? { entrega_id: "entrega-1", fase } : { entrega_id: "entrega-1" },
    ),
  });
}

Deno.test({
  name: "marco novo usa send_status_marco, nao o status generico",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const envios: Array<Record<string, unknown>> = [];
    const f = fingirMarco(envios, {
      fases: ["em_rota", "transferencia"],
      avisados: ["coletado", "chegou_cidade"],
    });
    try {
      await handler(pedidoComFase());
      assertEquals(envios.length, 1);
      assertEquals(envios[0].action, "send_status_marco");
      assertEquals(envios[0].marco, "saiu_entrega");
    } finally {
      f.restore();
    }
  },
});

Deno.test({
  name: "marco ja avisado cai no status generico",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const envios: Array<Record<string, unknown>> = [];
    const f = fingirMarco(envios, {
      fases: ["em_rota"],
      avisados: ["saiu_entrega"],
    });
    try {
      await handler(pedidoComFase());
      assertEquals(envios[0].action, "send_status_update");
    } finally {
      f.restore();
    }
  },
});

Deno.test({
  name: "fase sem marco nao inventa aviso de marco",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const envios: Array<Record<string, unknown>> = [];
    const f = fingirMarco(envios, { fases: ["ocorrencia"], avisados: [] });
    try {
      await handler(pedidoComFase("ocorrencia"));
      assertEquals(envios[0].action, "send_status_update");
    } finally {
      f.restore();
    }
  },
});
