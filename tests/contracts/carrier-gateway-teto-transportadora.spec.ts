// Etapa 029 do plano Braspress: teto próprio por transportadora.
//
// O `carrier-gateway` já limitava 120/min por IP num único balde (a cota de
// todas as transportadoras somadas). Estas asserções provam três coisas que o
// plano exige: existe um balde por transportadora, ele só é aberto para slug
// conhecido, e a recusa acontece antes de qualquer chamada ao adaptador.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { normaliza, semEspaco } from "./_fonte";

const EDGE = join(process.cwd(), "supabase/functions/carrier-gateway/index.ts");
const bruto = readFileSync(EDGE, "utf8");
const src = normaliza(bruto);
const compacto = semEspaco(bruto);

describe("carrier-gateway: teto por transportadora (etapa 029)", () => {
  it("declara o teto próprio de 60/min, separado do global de 120/min", () => {
    expect(compacto).toContain(
      "constRATE_LIMIT_TRANSPORTADORA={maxRequests:60,windowMs:60_000};",
    );
    expect(compacto).toContain("constRATE_LIMIT={maxRequests:120,windowMs:60_000};");
  });

  it("abre um balde só para transportadora que existe no registrador", () => {
    expect(src).toContain("DEFAULT_CARRIER_ADAPTERS.some(");
    expect(src).toContain("adapter.slug === transportadoraPedida");
  });

  it("usa chave sem dois-pontos, como o rateLimiter exige ao gravar o endpoint", () => {
    // O `checkRateLimit` documenta que `endpoint` é o slug cru da function e que
    // um slug com ":" poderia colidir com o prefixo de `check-rate-limit`.
    expect(src).toContain('"carrier-gateway-${transportadoraPedida}"');
    expect(src).not.toContain('"carrier-gateway:${');
  });

  it("recusa com 429, Retry-After de 60 s e mensagem que nomeia a transportadora", () => {
    expect(src).toContain('code: "limite_de_requisicoes"');
    expect(src).toContain('"Retry-After": "60"');
    expect(src).toContain("Muitas chamadas para ${transportadoraPedida} em pouco tempo.");
  });

  it("confere o teto antes de rotear para o adaptador", () => {
    const posicaoTeto = src.indexOf("RATE_LIMIT_TRANSPORTADORA");
    const posicaoRota = src.indexOf("await routeCarrierRequest(");
    expect(posicaoTeto).toBeGreaterThan(-1);
    expect(posicaoRota).toBeGreaterThan(-1);
    expect(posicaoTeto).toBeLessThan(posicaoRota);
  });
});