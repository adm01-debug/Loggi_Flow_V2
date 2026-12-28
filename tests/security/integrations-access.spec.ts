/**
 * Testes de segurança de integrações:
 * - freight_webhooks: leitura/escrita anônima devem ser bloqueadas por RLS.
 * - Endpoints de webhook públicos (rodonaves-webhook, lalamove-webhook, carrier-webhook-receiver)
 *   devem rejeitar payloads inválidos e não vazarem dados sensíveis.
 */
import { describe, it, expect, beforeAll } from "vitest";

const SUPABASE_URL = "https://jvfhclubfpxrtrrazrgr.supabase.co";
// anon key (pública) do projeto jvfhclubfpxrtrrazrgr
const ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2ZmhjbHViZnB4cnRycmF6cmdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU2NzUxNzksImV4cCI6MjEwMTI1MTE3OX0.nqc4_idYS8m172fRiSD_OXuEzWJkaIrA61Q61mmrwEo";

const restHeaders = {
  apikey: ANON_KEY,
  Authorization: `Bearer ${ANON_KEY}`,
  "Content-Type": "application/json",
};

// Começa como offline: beforeAll confirma conectividade antes de liberar.
// Evita timeout individual nos testes quando o runner não alcança o Supabase.
// 3 tentativas com espera crescente: o runner do GitHub derruba a primeira
// conexão TLS com o Supabase de vez em quando (mesmo passo passou 37/37 às
// 13:21 e reprovou às 13:45, sem mudança de código). Continua rigoroso — se as
// 3 falharem, o gate reprova.
let online = false;
const TENTATIVAS = 3;

beforeAll(async () => {
  for (let i = 1; i <= TENTATIVAS && !online; i += 1) {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: ANON_KEY },
        signal: AbortSignal.timeout(4000),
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
 * 4 s por tentativa e os testes que usam `pedir` declaram `timeout: 15000`, porque
 * o Supabase frio levou 8 s numa única tentativa e o retry nunca caberia nos 10 s
 * padrão do `testTimeout`.
 */
async function pedir(url: string, init: RequestInit): Promise<Response> {
  const tentar = () => fetch(url, { ...init, signal: AbortSignal.timeout(4000) });
  try {
    return await tentar();
  } catch {
    return await tentar();
  }
}

describe("Integração: freight_webhooks — RLS", () => {
  it("SELECT anônimo é vazio (secret_key protegido)", { timeout: 15000 }, async (ctx) => {
    if (!online) ctx.skip();
    const r = await pedir(
      `${SUPABASE_URL}/rest/v1/freight_webhooks?select=id,secret_key&limit=1`,
      { headers: restHeaders },
    );
    const body = await r.text();
    // Não pode vazar o secret_key em nenhuma hipótese
    expect(body).not.toMatch(/secret_key["']\s*:\s*["'][^"']+["']/);
    if (r.ok) {
      const parsed = JSON.parse(body);
      expect(Array.isArray(parsed) ? parsed.length : 0).toBe(0);
    }
  });

  it("INSERT anônimo é rejeitado", { timeout: 15000 }, async (ctx) => {
    if (!online) ctx.skip();
    let r: Response;
    try {
      r = await pedir(`${SUPABASE_URL}/rest/v1/freight_webhooks`, {
        method: "POST",
        headers: restHeaders,
        body: JSON.stringify({
          url: "https://evil.example.com",
          secret_key: "x",
        }),
      });
    } catch {
      throw new Error("POST em freight_webhooks não respondeu em 2 x 4s");
    }
    expect(r.status).not.toBe(201);
    expect(r.status).toBeGreaterThanOrEqual(400);
  });
});

describe("Integração: chamadas simuladas de webhook público", () => {
  const endpoints = [
    "rodonaves-webhook",
    "lalamove-webhook",
    "carrier-webhook-receiver",
    "nexus-webhook-receiver",
  ];

  for (const fn of endpoints) {
    // timeout alto: Edge Functions têm cold-start de ~5-8s em runners CI
    it(
      `${fn} rejeita payload inválido sem 5xx`,
      { timeout: 15000 },
      async (ctx) => {
        if (!online) ctx.skip();
        const r = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
          method: "POST",
          headers: {
            apikey: ANON_KEY,
            Authorization: `Bearer ${ANON_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ invalid: "__fuzz__" }),
          signal: AbortSignal.timeout(10000),
        });
        // 400/401/403/422 são respostas seguras; 5xx indica bug
        expect(r.status).toBeLessThan(500);
        const text = await r.text();
        // Nunca deve retornar service key/senhas em stack traces
        expect(text).not.toMatch(
          /service_role|SUPABASE_SERVICE_ROLE_KEY|password/i,
        );
      },
    );
  }
});
