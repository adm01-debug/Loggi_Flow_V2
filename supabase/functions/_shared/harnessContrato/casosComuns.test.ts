/**
 * Casos comuns parametrizados (etapa 088): o que TODA edge function precisa
 * responder igual, sem depender do negocio dela.
 *
 * - JSON invalido em quem le corpo → nunca 500 por corpo malformado.
 * - Corpo acima de 1 MB → nunca aceito.
 * - Metodo fora da lista → 405 com `Allow`, ou recusa explicita (nunca 500).
 * - `OPTIONS` com CORS → 204 sem corpo.
 *
 * O teste roda sobre TODO handler exportado do projeto. Handler novo que nao
 * entra em `registroHandlers.ts` falha na varredura do primeiro teste.
 */
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "./invoke.ts";
import { HANDLERS } from "./registroHandlers.ts";
// Sem rede real: ver `stubFetch.ts` (cada timeout de DNS custava ~15 s).
import { stubarFetch, restaurarFetch } from "./stubFetch.ts";

const UM_MEGA = 1024 * 1024;

// Ambiente minimo para o handler nao morrer por configuracao ausente: o caso
// comum mede a FORMA da resposta (corpo/metodo/CORS), nao a credencial.
Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
// Os handlers da malha de eventos (etapas 088/103) recusam com 500 quando o
// segredo nao existe ("configuracao ausente"). Aqui o que se mede e a forma da
// resposta, entao o segredo de teste existe — a recusa vira 401/400 de contrato.
Deno.env.set("PROMO_EVENTOS_CRON_SECRET", "cron-de-teste");
Deno.env.set("PROMO_EVENTOS_WEBHOOK_SECRETS", "webhook-de-teste");

/** Diretorios de funcao com `index.ts` no disco. */
function funcoesNoDisco(): string[] {
  const nomes: string[] = [];
  for (const entrada of Deno.readDirSync(new URL("../../", import.meta.url))) {
    if (!entrada.isDirectory) continue;
    if (entrada.name === "_shared") continue;
    try {
      Deno.statSync(new URL(`../../${entrada.name}/index.ts`, import.meta.url));
      nomes.push(entrada.name);
    } catch {
      // pasta sem index.ts nao e funcao
    }
  }
  return nomes.sort();
}

Deno.test("toda funcao com handler exportado esta no registro", () => {
  const noDisco = funcoesNoDisco();
  const noRegistro = HANDLERS.map((h) => h.nome).sort();
  const faltando = noDisco.filter((n) => !noRegistro.includes(n));
  // As funcoes de eventos usam factory e ficam de fora por decisao da etapa 088.
  // Desde a etapa 104 as duas de eventos exportam `handler` e estao no registro.
  const realmenteFaltando = faltando;
  assertEquals(realmenteFaltando, [], "handlers fora do registro");
});

// Funcoes que so leem por GET: mandar corpo nem faz sentido, e o 405 e a
// resposta certa. Elas nao entram no caso de JSON invalido.
const SO_LEITURA = new Set(["health", "health-check", "get-client-ip"]);

for (const entrada of HANDLERS) {
  if (SO_LEITURA.has(entrada.nome)) continue;
  Deno.test(`${entrada.nome}: JSON invalido nao vira 500`, async () => {
    stubarFetch();
    let res;
    try {
      res = await invoke(entrada.handler, { body: "{nao-e-json" });
    } finally {
      restaurarFetch();
    }
    assert(
      res.status !== 500,
      `${entrada.nome} respondeu 500 para JSON invalido: ${res.texto.slice(0, 200)}`,
    );
    // 400/401/422 = contrato recusou o corpo. 503 = funcao de diagnostico
    // (health) sem banco no processo de teste. O que nao pode e 500.
    assert(
      [400, 401, 422, 503].includes(res.status),
      `${entrada.nome} com status inesperado ${res.status}`,
    );
  });

  Deno.test(`${entrada.nome}: corpo de 1 MB nao e aceito`, async () => {
    const grande = JSON.stringify({ lixo: "a".repeat(UM_MEGA + 1024) });
    stubarFetch();
    let res;
    try {
      res = await invoke(entrada.handler, { body: grande });
    } finally {
      restaurarFetch();
    }
    assert(
      res.status !== 200 && res.status !== 204,
      `${entrada.nome} aceitou corpo de 1 MB com status ${res.status}`,
    );
    assert(res.status !== 500, `${entrada.nome} quebrou (500) com corpo grande`);
  });

  Deno.test(`${entrada.nome}: metodo fora da lista nao vira 500`, async () => {
    stubarFetch();
    let res;
    try {
      res = await invoke(entrada.handler, { method: "PUT", semCorpo: true });
    } finally {
      restaurarFetch();
    }
    assert(
      res.status !== 500,
      `${entrada.nome} respondeu 500 para PUT: ${res.texto.slice(0, 200)}`,
    );
    if (res.status === 405) {
      assert(res.headers.has("allow"), `${entrada.nome} 405 sem cabecalho Allow`);
    }
  });

  if (entrada.temPreflight) {
    Deno.test(`${entrada.nome}: OPTIONS responde 204 com CORS`, async () => {
      const res = await invoke(entrada.handler, {
        method: "OPTIONS",
        semCorpo: true,
        headers: { Origin: "https://loggi.gift.app.br" },
      });
      assertEquals(res.status, 204, `${entrada.nome} OPTIONS: ${res.texto.slice(0, 200)}`);
      assertEquals(res.texto, "");
      assert(
        res.headers.has("access-control-allow-origin"),
        `${entrada.nome} OPTIONS sem access-control-allow-origin`,
      );
    });
  }
}
