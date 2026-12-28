import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Etapas 180-198 (achado B-07): dezenove funcoes respondiam com o curinga de
// CORS escrito a mao (`Access-Control-Allow-Origin: *`), o que permite que
// qualquer pagina da internet leia a resposta usando a sessao do visitante.
// Agora a origem e resolvida pelo helper compartilhado, que so devolve origem
// quando ela esta na allowlist.
const FUNCOES: Record<string, number> = {
  "resend-email": 4, // +1: o 429 do rate limit (07-09)
  // +3: o comprovante sob pedido (etapa 068): 400 sem entrega_id, 404 sem
  // comprovante e 409 com link vencido — todas com os headers resolvidos.
  // +3: endereco de retirada (etapa 096): 400 sem entrega_id, 404 sem entrega
  // e 409 sem endereco da filial.
  // +4: aviso de reagendamento (etapa 166): 400 sem entrega_id, 404 sem
  // entrega, 200 quando o teto de avisos por envio ja estourou e 409 sem data
  // nova valida.
  "whatsapp-notification": 33, // +1: o 409 `mensagem_ao_cliente_desligada` (aviso ao cliente fechado ate o contrato) / +1: 401 do requireUser (07-06) / +1: 429 do rate limit (07-09) / +3: aviso de coleta a transportadora (etapa 085 item 2) / +3: acoes send_reschedule_notice e send_status_marco (etapa 166) / +1: canal interno send_internal_alert (503 sem destino configurado) / -1: o 422 `Unknown action:` virou `fail()` (envelope unico, 28/12)
  // 11 (era 12): a recusa de corpo agora sai por `fail()` do contrato, nao por
  // `new Response(` a mao (ficha 05-06 segue valendo para a acao public-key).
  "push-send": 11,
  // +1: o 422 da entrada validada (etapa 067/102)
  "new-device-alert": 5, // +1: o 429 do rate limit (07-09); -1: o 422 do contrato virou `fail()`
  // 10 (era 11): idem — o 422 do schema substituiu um `new Response(`; o 429 do
  // rate limit (07-09) continua.
  "send-password-reset": 10,
  // +2: o 405 de metodo e o 400 de JSON ilegivel vem antes do cliente (07-06)
  "validate-login": 8, // -2: os dois 400 da validacao a mao viraram `fail()` do contrato
  // -1: o 500 virou `internalErrorResponse` (grupo A, achado 4), que monta a
  // resposta dentro de _shared/httpError.ts; o 400 agora cobre email e success.
  "log-login-attempt": 3, // +1: o 429 do rate limit (07-09); -1: o 400 da validacao virou `fail()`
  // -2: o 422 da entrada validada (etapa 067) e o 400 de campo obrigatorio
  // viraram `fail()`, que monta a resposta dentro de
  // _shared/contracts/respond.ts. Medido no index.ts: 5 `new Response(` e 4
  // `...headers` (204 do preflight, 429, 401, 200 e 500).
  "log-security-event": 5,
  // +2: o 405 de metodo e o 400 de JSON ilegivel (ficha 07-06)
  "check-password-breach": 7, // +1: o 429 do rate limit (07-09); -1: o 400 da validacao virou `fail()`
  // -1: os dois 401 viraram um, com requireRole (07-06); -1: o 422 da entrada
  // validada virou `fail()`, que monta a resposta (com o CORS resolvido) dentro
  // de _shared/contracts/respond.ts. Medido no index.ts: 3 `new Response(` e 2
  // `...headers` (204 do preflight, 401/403 da auth e 200).
  "execute-protocol": 3,
  "ingest-biosync": 5, // guard de papel (etapa 073) acrescentou 1 resposta
  "ocr-receipt-processor": 4, // +1: 401 do requireUser (07-06); -1: o 422 do contrato virou `fail()`
  "webhook-status": 9, // +4: a acao redeliver (reenvio de entrega de webhook)
  "normalize-freight-response": 4, // 401 do requireUser (07-06); -1: o 422 do contrato virou `fail()`
  "nexus-auto-healing": 5, // +1: 405 para metodo que nao e POST (funcao grava reparos) / +1: 401 do requireUser ou requireInternalSecret (07-06)
  "accuracy-weekly-digest": 8, // +1: 401 do disparo em massa (07-06)
  "geocode-address": 2,
};

const ler = (fn: string) =>
  readFileSync(
    join(process.cwd(), `supabase/functions/${fn}/index.ts`),
    "utf8",
  );

describe("onda 5 de CORS: nenhuma funcao escreve mais o curinga a mao", () => {
  for (const [fn, respostas] of Object.entries(FUNCOES)) {
    describe(fn, () => {
      const src = ler(fn);

      it("nao tem mais cabecalho de CORS escrito a mao", () => {
        expect(src).not.toContain("Access-Control-Allow-Origin");
        expect(src).not.toContain("Access-Control-Allow-Headers");
        expect(src).not.toMatch(/Access-Control-Allow-[A-Za-z]+/);
      });

      it("usa o helper compartilhado, nao a constante estatica", () => {
        // send-password-reset tambem importa `allowedOrigins` (o link de reset
        // deixou de ser montado com o Origin que o cliente mandou — ficha 066).
        expect(src).toMatch(
          /import \{[^}]*\bgetCorsHeaders\b[^}]*\} from "\.\.\/_shared\/cors\.ts";/,
        );
        expect(src).toContain("const headers = getCorsHeaders(req);");
        expect(src).not.toMatch(/\bcorsHeaders\b/);
        expect(src).not.toContain("corsResponse");
      });

      it("resolve a origem antes do preflight, senao o OPTIONS sai sem CORS", () => {
        expect(src.indexOf("getCorsHeaders(req)")).toBeGreaterThan(-1);
        expect(src.indexOf("getCorsHeaders(req)")).toBeLessThan(
          src.indexOf("OPTIONS"),
        );
      });

      it("nenhuma resposta perdeu o CORS resolvido (todas as respostas, menos o OPTIONS)", () => {
        expect(src.match(/new Response\(/g) ?? []).toHaveLength(respostas);
        expect(src.match(/\.\.\.headers/g) ?? []).toHaveLength(respostas - 1);
      });
    });
  }

  it("o preflight responde com os cabecalhos resolvidos", () => {
    for (const [fn] of Object.entries(FUNCOES)) {
      const src = ler(fn);
      const i = src.indexOf("OPTIONS");
      expect(i, fn).toBeGreaterThan(-1);
      const trecho = src.slice(i, i + 160);
      // Desde a etapa 053 o preflight responde 204 sem corpo; os cabecalhos
      // resolvidos continuam nele (`{ status: 204, headers }`).
      expect(trecho, fn).toMatch(
        /new Response\(\s*null,\s*\{\s*status: 204,\s*headers\s*\}\)/,
      );
      expect(trecho, fn).not.toContain("...headers");
    }
  });

  it("nenhuma das dezenove ficou com o curinga em qualquer cabecalho", () => {
    for (const [fn] of Object.entries(FUNCOES)) {
      expect(ler(fn), fn).not.toMatch(
        /['"]Access-Control-Allow-[A-Za-z]+['"]\s*:\s*['"]\*['"]/,
      );
    }
  });
});
