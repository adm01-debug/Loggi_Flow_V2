import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EDGE = join(
  process.cwd(),
  "supabase/functions/execute-protocol/index.ts",
);
const src = readFileSync(EDGE, "utf8");
const CONTRATO = join(
  process.cwd(),
  "supabase/functions/execute-protocol/contract.ts",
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
const blocoDoRpc = entre(
  "if (error) {",
  "return new Response(JSON.stringify(data)",
);
const blocoDoPayload = entre(
  "pedido = validarCom(contratoDeEntrada, bruto);",
  "const { vehicle_id, protocol_name } = pedido;",
);

describe("execute-protocol: erro do banco nao vaza para o chamador", () => {
  it("o catch delega para o helper e nao devolve a mensagem do Postgres", () => {
    expect(blocoDoCatch).toContain(
      'return internalErrorResponse(error, headers, "execute-protocol");',
    );
    expect(blocoDoCatch).not.toContain("error.message");
    expect(blocoDoCatch).not.toContain("status: 400");
    expect(src).not.toContain("error.details");
    expect(src).not.toContain("error.hint");
  });

  it("o rpc nao lanca o erro cru do PostgREST", () => {
    expect(blocoDoRpc).toContain(
      'throw new Error("Falha ao executar protocolo");',
    );
    expect(src).not.toContain("if (error) throw error;");
  });

  it("o log registra o protocolo que falhou, so codigo e mensagem", () => {
    expect(blocoDoRpc).toContain("protocol_name,");
    expect(blocoDoRpc).toContain("code: error.code,");
    expect(blocoDoRpc).toContain("message: error.message,");
    expect(blocoDoRpc).not.toContain("details:");
    expect(blocoDoRpc).not.toContain("hint:");
    expect(src).toContain('import { log } from "../_shared/logger.ts";');
  });

  it("corpo invalido vira 422 VALIDATION_FAILED com o campo, antes da RPC", () => {
    // Etapa 072: vehicle_id precisa ser uuid e protocol_name segue o formato
    // maiusculo com underscore; o 400 virou 422 para bater com o catalogo.
    // A regra e a mesma; quem a aplica agora e o schema Zod de `contract.ts`,
    // ligado ao handler, e o 422 sai no envelope unico de `_shared/contracts`.
    expect(contrato).toContain("vehicle_id: z");
    expect(contrato).toContain("UUID_PATTERN");
    expect(contrato).toContain("protocol_name: z");
    expect(contrato).toContain("PROTOCOL_PATTERN.test(v)");
    expect(blocoDoPayload).not.toContain("error.message");
    expect(src).toContain(
      'import { v1 as contratoDeEntrada } from "./contract.ts";',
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
    // A validacao continua ANTES da RPC: o protocolo so e executado depois.
    expect(src.indexOf("validarCom(contratoDeEntrada, bruto)")).toBeLessThan(
      src.indexOf('supabase.rpc("execute_nexus_protocol"'),
    );
  });

  it("auth e a chamada do protocolo nao mudaram", () => {
    // Desde 2026-12-02 a auth e requireRole(["admin"]) em vez de "qualquer
    // usuario valido": executar protocolo e acao privilegiada e a RPC
    // execute_nexus_protocol e SECURITY DEFINER sem conferir papel (ficha 07-06).
    expect(src).toContain('const auth = await requireRole(req, ["admin"]);');
    expect(src).toContain('from "../_shared/auth.ts"');
    expect(src).toContain("const { vehicle_id, protocol_name } = pedido;");
    expect(src).toContain(
      'const { data, error } = await supabase.rpc("execute_nexus_protocol", {',
    );
    expect(src).toContain("return new Response(JSON.stringify(data), {");
    expect(src).toContain("const headers = getCorsHeaders(req);");
  });
});
