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
  "whatsapp-notification": 32, // +1: 401 do requireUser (07-06) / +1: 429 do rate limit (07-09) / +3: aviso de coleta a transportadora (etapa 085 item 2) / +3: acoes send_reschedule_notice e send_status_marco (etapa 166)
  "push-send": 12, // +2: as duas respostas da acao public-key (ficha 05-06)
  "new-device-alert": 5, // +1: o 429 do rate limit (07-09)
  "send-password-reset": 11, // +1: o 429 do rate limit (07-09)
  "validate-login": 8,
  // -1: o 500 virou `internalErrorResponse` (grupo A, achado 4), que monta a
  // resposta dentro de _shared/httpError.ts; o 400 agora cobre email e success.
  "log-login-attempt": 4, // +1: o 429 do rate limit (07-09)
  "log-security-event": 6,
  "check-password-breach": 6, // +1: o 429 do rate limit (07-09)
  // test-connection passou a explicar a falha do webhook (inalcancavel, corpo nao-JSON
  // e HTTP sem detalhe): 3 respostas novas, todas com os headers resolvidos.
  // +3: o webhook do Bitrix (ficha 05-01 item 2): 400 sem dados, 503 sem
  // application_token e 401 de assinatura — todas com os headers resolvidos.
  "bitrix24-integration": 29, // +4: fila PENDING_ALERT consumida (05-01 item 5)
  "execute-protocol": 4, // -1: os dois 401 viraram um, com requireRole (07-06)
  "ingest-biosync": 5, // guard de papel (etapa 073) acrescentou 1 resposta
  "ocr-receipt-processor": 5, // +1: 401 do requireUser (07-06)
  "webhook-status": 9, // +4: a acao redeliver (reenvio de entrega de webhook)
  "normalize-freight-response": 5, // +1: 401 do requireUser (07-06)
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
        expect(src).toContain(
          'import { getCorsHeaders } from "../_shared/cors.ts";',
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
      expect(trecho, fn).toMatch(/new Response\(.*\{ headers \}/);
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
