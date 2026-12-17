// Etapa 102: funcao de cron/monitoramento so aceita o chamador legitimo. Sem
// INTERNAL_FN_SECRET configurado, nem o header vazio nem a anon key passam.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as dbHealthSnapshot } from "../../db-health-snapshot/index.ts";
import { handler as dbHealthWeekly } from "../../db-health-weekly-report/index.ts";
import { handler as dbRegressionMonitor } from "../../db-regression-monitor/index.ts";
import { handler as accuracyMeta } from "../../accuracy-meta-monitor/index.ts";
import { handler as nexusAutoHealing } from "../../nexus-auto-healing/index.ts";

const FUNCOES = [
  ["db-health-snapshot", dbHealthSnapshot],
  ["db-health-weekly-report", dbHealthWeekly],
  ["db-regression-monitor", dbRegressionMonitor],
  ["accuracy-meta-monitor", accuracyMeta],
  ["nexus-auto-healing", nexusAutoHealing],
] as const;

function get(nome: string, headers: Record<string, string> = {}) {
  // POST: `nexus-auto-healing` so aceita POST e responde 405 antes da auth.
  return new Request(`http://local/${nome}`, { method: "POST", headers });
}

Deno.test("secret ausente: sem header nem Bearer, toda funcao responde 401", async () => {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-interno-de-teste");
  Deno.env.set("SUPABASE_URL", "https://local.invalid");
  Deno.env.set("SUPABASE_ANON_KEY", "anon");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
  try {
    for (const [nome, handler] of FUNCOES) {
      const res = await handler(get(nome));
      assertEquals(res.status, 401, `${nome} deveria recusar sem credencial`);
    }
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
  }
});

Deno.test("secret errado nao passa (comparacao exata)", async () => {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-interno-de-teste");
  Deno.env.set("SUPABASE_URL", "https://local.invalid");
  Deno.env.set("SUPABASE_ANON_KEY", "anon");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
  try {
    for (const [nome, handler] of FUNCOES) {
      const res = await handler(get(nome, { "x-internal-secret": "segredo-errado" }));
      assertEquals(res.status, 401, `${nome} aceitou segredo errado`);
    }
  } finally {
    Deno.env.delete("INTERNAL_FN_SECRET");
  }
});

Deno.test("INTERNAL_FN_SECRET nao configurado continua negando (falha fechada)", async () => {
  Deno.env.delete("INTERNAL_FN_SECRET");
  Deno.env.set("SUPABASE_URL", "https://local.invalid");
  Deno.env.set("SUPABASE_ANON_KEY", "anon");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
  for (const [nome, handler] of FUNCOES) {
    const res = await handler(get(nome, { "x-internal-secret": "" }));
    assertEquals(res.status, 401, `${nome} aceitou header vazio`);
  }
});
