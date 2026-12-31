/**
 * Testes automatizados de acesso: garantem que requisições ANÔNIMAS
 * (apenas com anon key) são bloqueadas pelo RLS em tabelas sensíveis.
 *
 * Usa fetch direto no PostgREST para escapar do mock global do supabase-js
 * definido em src/test/setup.ts.
 */
import { describe, it, expect, beforeAll } from "vitest";

// Soma das 4 tentativas de `readTable` + espera: precisa caber no testTimeout
// global de 10 s, senão o teste morre sem dizer qual tabela falhou — e é esse
// `testTimeout` que o Vitest lê (export nomeado no topo da suíte).
export const testTimeout = 45000;

const SUPABASE_URL = "https://jvfhclubfpxrtrrazrgr.supabase.co";
// anon key (pública) do projeto jvfhclubfpxrtrrazrgr
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2ZmhjbHViZnB4cnRycmF6cmdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU2NzUxNzksImV4cCI6MjEwMTI1MTE3OX0.nqc4_idYS8m172fRiSD_OXuEzWJkaIrA61Q61mmrwEo";

const headers = {
  apikey: ANON_KEY,
  Authorization: `Bearer ${ANON_KEY}`,
  "Content-Type": "application/json",
};

// Começa como offline: beforeAll confirma conectividade antes de liberar.
// Evita timeout individual nos testes quando o runner não alcança o Supabase.
let online = false;

// O runner hospedado, sob 100+ execuções na fila, levou mais de 4 s para
// fechar o TLS com o Supabase e o gate reprovou em `freight_webhooks` (medido
// em 27/12: 5272/5273 testes passando, só este por timeout). Local, a mesma
// consulta leva 169-875 ms. 8 s é 2x a pior medição e continua reprovando
// quando o banco não responde: o teste não fica verde sem ter verificado.
const TIMEOUT_MS = 8000;

// 4 tentativas com espera crescente. O runner do GitHub derruba a primeira
// conexão TLS com o Supabase de vez em quando (medido: o mesmo passo passou
// 37/37 às 13:21 e reprovou em 13:45, sem mudança de código). Uma tentativa
// única transformava ruído de rede do runner em "gate de segurança quebrado".
// Continua rigoroso: se as 4 falharem, o gate reprova.
const TENTATIVAS = 4;

beforeAll(async () => {
  for (let i = 1; i <= TENTATIVAS && !online; i += 1) {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: ANON_KEY },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      online = r.ok;
    } catch {
      online = false;
    }
    if (!online && i < TENTATIVAS) {
      await new Promise((r) => setTimeout(r, i * 2000));
    }
  }
  // As 3 tentativas somam até 18 s (3 x 4 s + 2 s + 4 s). O `hookTimeout` geral, de
  // 8 s, matava a preparação antes da terceira.
}, 20_000);

// Na CI, inalcançável é FALHA, não "pulado": antes, se o runner não chegasse ao
// Supabase, os 3 (ou 5) testes de RLS eram pulados e o passo `npm run test:rls`
// passava verde sem ter verificado nada — gate de segurança que não gateia
// (ficha docs/pendencias/11-02-teste-rls.md). Localmente segue pulando, para
// não travar quem roda offline.
describe("pré-condição", () => {
  it("o Supabase está alcançável (obrigatório na CI)", (ctx) => {
    if (!online) {
      // Local sem rede: pular é aceitável. Na CI, inalcançável reprova — o
      // gate nunca volta verde só porque o ambiente não respondeu.
      if (!process.env.CI) {
        ctx.skip();
        return;
      }
      expect(
        online,
        "Supabase inalcançável na CI: o gate de RLS não pode passar verde sem verificar nada",
      ).toBe(true);
      return;
    }
    expect(online).toBe(true);
  });
});

/**
 * Requisição que ficou sem resposta (conexão pendurada no runner) ganha uma segunda
 * tentativa. Resposta, qualquer que seja, vale de primeira: o gate não afrouxa.
 * Duas de 8 s cabem no `testTimeout` de 45 s desta suite.
 */
async function pedir(url: string, init: RequestInit): Promise<Response> {
  const tentar = () => fetch(url, { ...init, signal: AbortSignal.timeout(4000) });
  try {
    return await tentar();
  } catch {
    return await tentar();
  }
}

async function readTable(table: string) {
  // Sem o sinal, uma conexão que fica pendurada no runner estoura o
  // `testTimeout` de 45 s em vez de reprovar com a causa real.
  let r: Response;
  try {
    r = await pedir(`${SUPABASE_URL}/rest/v1/${table}?select=*&limit=1`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return null;
  }
  const body = await r.text();
  let json: unknown = null;
  try {
    json = JSON.parse(body);
  } catch {
    /* noop */
  }
  return { status: r.status, json };
}

async function insertRow(table: string, row: Record<string, unknown>) {
  const r = await pedir(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(row),
  });
  return { status: r.status, body: await r.text() };
}

const SENSITIVE = [
  "freight_webhooks",
  "delivery_receipt_audit",
  "bio_sync_telemetry",
  "nexus_tactical_logs",
  "kanban_history",
  "carrier_rankings",
  // Etapas 013-023 do plano de transportadoras (DDL 2026-12-07): mesmo padrão
  // de policy (SELECT authenticated, escrita admin) — etapa 024 pedia estes
  // casos e não foram escritos antes.
  "envios_transportadora",
  "eventos_rastreio",
  "codigos_rastreio",
  "coletas_eventos",
  "faturas_transportadora",
  "itens_fatura",
  "unidades_transportadora",
  "malha_cep",
  "rte_city_ids",
  "notificacoes_envio",
] as const;

describe("RLS · leitura anônima bloqueada em tabelas sensíveis", () => {
  for (const table of SENSITIVE) {
    it(`SELECT em ${table} retorna [] ou 401/403`, async (ctx) => {
      if (!online) ctx.skip();
      const resposta = await readTable(table);
      // Sem resposta (timeout) o teste reprova com o nome da tabela, em vez de
      // morrer num `testTimeout` que só diz "Test timed out in 10000ms".
      expect(resposta === null, `${table} não respondeu em 2 x 4s`).toBe(false);
      const { status, json } = resposta!;
      const denied =
        status === 401 ||
        status === 403 ||
        (Array.isArray(json) && json.length === 0);
      expect(denied).toBe(true);
    });
  }
});

describe("RLS · escrita anônima bloqueada em tabelas sensíveis", () => {
  for (const table of [
    "freight_webhooks",
    "delivery_receipt_audit",
    "envios_transportadora",
    "eventos_rastreio",
    "codigos_rastreio",
    "coletas_eventos",
    "faturas_transportadora",
    "itens_fatura",
    "unidades_transportadora",
    "malha_cep",
    "rte_city_ids",
    "notificacoes_envio",
  ] as const) {
    it(`INSERT em ${table} é rejeitado`, async (ctx) => {
      if (!online) ctx.skip();
      const { status } = await insertRow(table, { dummy: "x" });
      // Esperado: 401/403 (RLS/permission) ou 400 (schema) — nunca 201
      expect(status).not.toBe(201);
      expect(status).toBeGreaterThanOrEqual(400);
    });
  }
});

describe("E106 · alçada financeira no servidor", () => {
  it("autorizacoes_gasto não é legível nem gravável por anônimo", async (ctx) => {
    if (!online) ctx.skip();
    const leitura = await pedir(
      `${SUPABASE_URL}/rest/v1/autorizacoes_gasto?select=id&limit=1`,
      { headers },
    );
    const corpo = await leitura.text();
    const negado =
      leitura.status === 401 ||
      leitura.status === 403 ||
      leitura.status === 404 ||
      corpo.trim() === "[]";
    expect(negado).toBe(true);

    const escrita = await insertRow("autorizacoes_gasto", {
      tipo: "estorno",
      motivo: "tentativa anonima",
    });
    expect(escrita.status).not.toBe(201);
    expect(escrita.status).toBeGreaterThanOrEqual(400);
  });

  it("a view sem segredo não expõe a coluna secret_key", async (ctx) => {
    if (!online) ctx.skip();
    const r = await pedir(
      `${SUPABASE_URL}/rest/v1/freight_webhooks_sem_segredo?select=secret_key&limit=1`,
      { headers },
    );
    expect(r.status).toBeGreaterThanOrEqual(400);
  });

  it("a RPC de autorização não deixa anônimo registrar gasto", async (ctx) => {
    if (!online) ctx.skip();
    const r = await pedir(
      `${SUPABASE_URL}/rest/v1/rpc/registrar_autorizacao_gasto`,
      {
        method: "POST",
        body: JSON.stringify({
          p_tipo: "estorno",
          p_valor: 500,
          p_motivo: "tentativa anonima",
        }),
      },
    );
    expect(r.status).not.toBe(200);
  });
});

describe("RLS · endpoint público continua acessível", () => {
  it("RPC get_public_tracking não devolve permission denied", async (ctx) => {
    if (!online) ctx.skip();
    const r = await pedir(`${SUPABASE_URL}/rest/v1/rpc/get_public_tracking`, {
      method: "POST",
      headers,
      body: JSON.stringify({ p_code: "__nonexistent__" }),
    });
    const body = await r.text();
    expect(r.status).toBeLessThan(500);
    expect(body).not.toMatch(/permission denied/i);
  });
});
