import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Etapa 179 (achado B-07): a funcao que guarda segredo respondia com
// `Access-Control-Allow-Origin: *` escrito a mao, o que deixa qualquer pagina
// da internet ler a resposta usando a sessao do visitante logado.
const src = readFileSync(
  join(process.cwd(), "supabase/functions/secure-store/index.ts"),
  "utf8",
);

describe("secure-store: CORS resolvido pela origem da requisicao", () => {
  it("nao tem mais o curinga de CORS escrito a mao", () => {
    expect(src).not.toContain("Access-Control-Allow-Origin");
    expect(src).not.toContain("Access-Control-Allow-Headers");
    expect(src).not.toContain('"*"');
  });

  it("usa o helper compartilhado, nao a constante estatica", () => {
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
      src.indexOf('req.method === "OPTIONS"'),
    );
  });

  it("todas as respostas usam os cabecalhos resolvidos", () => {
    const respostas = src.match(/new Response\(/g) ?? [];
    const comHeaders = src.match(/\.\.\.headers/g) ?? [];
    // 6 respostas: OPTIONS usa `{ status: 204, headers }` direto, as outras 5
    // espalham; `respostaContrato` (etapa 068) monta as demais respostas. Eram
    // 8/7 ate o schema Zod ser ligado ao handler: duas recusas de validacao
    // feitas a mao viraram `fail()`, que monta a resposta em
    // `_shared/contracts/respond.ts`.
    expect(respostas).toHaveLength(6);
    expect(comHeaders).toHaveLength(5);
    expect(src).toContain(
      "return new Response(null, { status: 204, headers });",
    );
  });

  it("o 429 continua com Retry-After e a origem resolvida", () => {
    const i = src.indexOf("status: 429");
    expect(i).toBeGreaterThan(-1);
    expect(src.slice(i, i + 220)).toContain(
      '"Retry-After": String(rl.retryAfter ?? 60),',
    );
    expect(src.slice(i, i + 220)).toContain("...headers,");
  });

  it("o limite de taxa e a autenticacao continuam antes de ler o corpo", () => {
    expect(src.indexOf('checkRateLimit(req, "secure-store"')).toBeLessThan(
      src.indexOf("await req.json()"),
    );
    expect(src.indexOf('requireRole(req, ["admin"])')).toBeLessThan(
      src.indexOf("await req.json()"),
    );
  });

  it("o erro interno do padrao B-06 continua intacto (500, sem dado sensivel)", () => {
    const i = src.indexOf("  } catch (e) {");
    expect(i).toBeGreaterThan(-1);
    const bloco = src.slice(i);
    expect(bloco).toContain(
      'log.error("secure-store error", { error: (e as Error).message });',
    );
    expect(bloco).toContain('JSON.stringify({ error: "internal_error" })');
    expect(bloco).toContain("status: 500,");
    expect(bloco).not.toContain("plaintext");
  });
});

describe("secure-store: so admin cifra/decifra (401 sem sessao, 403 sem papel)", () => {
  it("usa requireRole so com admin, depois do limite de taxa", () => {
    expect(src).toContain('import { requireRole } from "../_shared/auth.ts";');
    expect(src).toContain('const auth = await requireRole(req, ["admin"]);');
    expect(src.indexOf('checkRateLimit(req, "secure-store"')).toBeLessThan(
      src.indexOf("requireRole(req"),
    );
  });

  it("nega com o status do guard, sem vazar detalhe", () => {
    const i = src.indexOf("if (!auth.ok)");
    expect(i).toBeGreaterThan(-1);
    const bloco = src.slice(i, i + 400);
    expect(bloco).toContain(
      'auth.status === 403 ? "Forbidden" : "Unauthorized"',
    );
    expect(bloco).toContain("status: auth.status,");
    expect(bloco).toContain("return new Response(");
  });

  it("nao sobrou a checagem antiga que aceitava qualquer usuario logado", () => {
    expect(src).not.toContain("getClaims");
    expect(src).not.toContain("createClient");
  });

  it("a tela de documentacao diz que exige papel admin", () => {
    const doc = readFileSync(
      join(process.cwd(), "src/pages/APIDocumentation.tsx"),
      "utf8",
    );
    expect(doc).toContain("exige papel admin");
  });
});
