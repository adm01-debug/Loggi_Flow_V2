import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EDGE = join(process.cwd(), "supabase/functions/lgpd-erase-user/index.ts");
const src = readFileSync(EDGE, "utf8");
const CONTRATO = join(
  process.cwd(),
  "supabase/functions/lgpd-erase-user/contract.ts",
);
const contrato = readFileSync(CONTRATO, "utf8");

// `fim` string = indice puro; `fim` RegExp = inicio da linha que casa (o bloco
// termina em `\n});` na main, mas o handler exportado fecha com `\n};`).
function entre(inicio: string, fim: string | RegExp): string {
  const i = src.indexOf(inicio);
  expect(i).toBeGreaterThan(-1);
  let j = -1;
  if (typeof fim === "string") {
    j = src.indexOf(fim, i);
  } else {
    const re = new RegExp(fim.source, "gm");
    re.lastIndex = i;
    j = re.exec(src)?.index ?? -1;
  }
  expect(j).toBeGreaterThan(i);
  return src.slice(i, j);
}

const blocoDoCatch = entre("} catch (error) {", /^\};?$/m);
const passoPerfil = entre("if (profileError) {", "// 2. Delete the auth user");
const passoAuth = entre("if (deleteAuthError) {", "// 3. Registrar no log");
const passoAuditoria = entre("if (auditError) {", "return new Response(");

describe("lgpd-erase-user: erro do banco nao vaza para o chamador", () => {
  it("o catch delega para o helper e nao devolve a mensagem do Postgres", () => {
    expect(blocoDoCatch).toContain(
      'return internalErrorResponse(error, corsHeaders, "lgpd-erase-user");',
    );
    expect(blocoDoCatch).not.toContain("error.message");
    expect(blocoDoCatch).not.toContain("status: 400");
    expect(src).not.toContain("error.details");
    expect(src).not.toContain("error.hint");
  });

  it("cada passo do apagamento registra em qual passo a rotina parou", () => {
    expect(passoPerfil).toContain('step: "profiles.delete",');
    expect(passoAuth).toContain('step: "auth.users.delete",');
    expect(passoAuditoria).toContain('step: "audit_logs.insert",');
    expect(src).toContain('import { log } from "../_shared/logger.ts";');
  });

  it("o detalhe do Postgres vai para o log, so codigo e mensagem", () => {
    for (const [bloco, nome] of [
      [passoPerfil, "profileError"],
      [passoAuth, "deleteAuthError"],
      [passoAuditoria, "auditError"],
    ] as const) {
      expect(bloco).toContain(`code: ${nome}.code,`);
      expect(bloco).toContain(`message: ${nome}.message,`);
      expect(bloco).not.toContain("details:");
      expect(bloco).not.toContain("hint:");
    }
  });

  it("nenhum passo lanca o erro cru do PostgREST", () => {
    for (const nome of ["profileError", "deleteAuthError", "auditError"]) {
      expect(src).not.toContain(`throw ${nome};`);
    }
    expect(passoPerfil).toContain('throw new Error("Falha ao apagar perfil");');
    expect(passoAuth).toContain('throw new Error("Falha ao apagar usu');
    expect(passoAuditoria).toContain(
      'throw new Error("Falha ao registrar auditoria do apagamento");',
    );
  });

  it("a ordem do apagamento e o alvo do titular nao mudaram", () => {
    const iPerfil = src.indexOf('.from("profiles")');
    const iAuth = src.indexOf("auth.admin.deleteUser");
    const iAuditoria = src.indexOf('.from("audit_logs")');
    expect(iPerfil).toBeGreaterThan(-1);
    expect(iAuth).toBeGreaterThan(iPerfil);
    expect(iAuditoria).toBeGreaterThan(iAuth);
    expect(src).toContain('.eq("id", userId)');
    expect(src).toContain("const userId = validado.userId;");
    expect(src).toContain(
      "const bruto: unknown = await req.json().catch(() => null);",
    );
  });

  it("payload invalido vira 422 VALIDATION_FAILED antes de tocar no banco", () => {
    // Etapa 072: userId precisa ser uuid e confirm precisa ser o booleano true.
    // A regra e a mesma; quem a aplica agora e o schema Zod de `contract.ts`,
    // ligado ao handler, e o 422 sai no envelope unico de `_shared/contracts`.
    expect(contrato).toContain("userId: z");
    expect(contrato).toContain(".regex(UUID_PATTERN,");
    expect(contrato).toContain("confirm: z.literal(true,");
    expect(src).toContain(
      'import { type Input, v1 as contratoDeEntrada } from "./contract.ts";',
    );
    expect(src).toContain(
      'import { validarCom } from "../_shared/contracts/parseBody.ts";',
    );
    expect(src).toContain(
      'import { fail } from "../_shared/contracts/respond.ts";',
    );
    expect(src).toContain("new ContractFailure(");
    expect(src).toContain(
      'return fail(falha, req, { version: "v1", requestId: requestIdDe(req) });',
    );
    expect(src.indexOf("validarCom(contratoDeEntrada, bruto)")).toBeLessThan(
      src.indexOf('.from("profiles")'),
    );
    expect(src).not.toContain("User ID is required");
  });
});
