import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EDGE = join(
  process.cwd(),
  "supabase/functions/whatsapp-notification/index.ts",
);
const src = readFileSync(EDGE, "utf8");

/** Bloco `{ ... }` que começa na assinatura dada, com chaves balanceadas. */
function bloco(assinatura: string): string {
  const inicio = src.indexOf(assinatura);
  expect(inicio).toBeGreaterThan(-1);
  let profundidade = 0;
  for (let i = src.indexOf("{", inicio); i < src.length; i++) {
    if (src[i] === "{") profundidade++;
    else if (src[i] === "}" && --profundidade === 0) {
      return src.slice(inicio, i + 1);
    }
  }
  throw new Error(`bloco não fechou: ${assinatura}`);
}

/**
 * Os helpers rodam dentro da edge (Deno) e o vitest não resolve imports
 * `https:`. Aqui o próprio fonte é lido, sem anotação de tipo, e o `Deno.env`
 * vira um parâmetro — testa o código real, não uma cópia.
 */
function helpers(env: Record<string, string>) {
  const codigo = [
    bloco("function normalizePhone("),
    bloco("export function normalizeDestino("),
    bloco("function listaDeDestinos("),
    bloco("export function destinosDoAviso(").replace(
      /Deno\.env\.get\(([^)]{1,200})\)/g,
      "__env($1)",
    ),
  ]
    .join("\n")
    .replace(/^export /gm, "")
    .replace(/(\w{1,120}): string\[\] \| undefined/g, "$1")
    .replace(/(\w{1,120}): string \| undefined/g, "$1")
    .replace(/(\w{1,120}): string\[\]/g, "$1")
    .replace(/(\w{1,120}): string/g, "$1")
    .replace(/\): \w{1,120} \{/g, ") {")
    .replace(/\): \w{1,120}\[\] \{/g, ") {");
  // `codigo` é o proprio fonte da edge versionado neste repositorio, recortado por `bloco()`
  // — nunca entrada de usuario. Montar via `Function` e o que permite testar o codigo real
  // sem bundle, entao a regra `sonarjs/code-eval` nao se aplica a este caso.
  // eslint-disable-next-line sonarjs/code-eval
  const fabrica = new Function(
    "__env",
    `${codigo}\nreturn { normalizeDestino, destinosDoAviso };`,
  ) as (f: (k: string) => string | undefined) => {
    normalizeDestino: (d: string) => string;
    destinosDoAviso: () => string[];
  };
  return fabrica((k) => env[k]);
}

describe("whatsapp-notification: aviso interno (Zapp Web V2)", () => {
  it("grupo (@g.us) passa intacto e número vira DDI 55", () => {
    const { normalizeDestino } = helpers({});
    expect(normalizeDestino("120363000000000000@g.us")).toBe(
      "120363000000000000@g.us",
    );
    expect(normalizeDestino("(11) 98888-7777")).toBe("5511988887777");
    expect(normalizeDestino("5511988887777")).toBe("5511988887777");
  });

  it("contato vem antes dos grupos", () => {
    const { destinosDoAviso } = helpers({
      WHATSAPP_INTERNO_DESTINO: "11988887777",
      WHATSAPP_INTERNO_GRUPOS: "120363000000000001@g.us",
    });
    expect(destinosDoAviso()).toEqual([
      "5511988887777",
      "120363000000000001@g.us",
    ]);
  });

  it("aceita vários destinos, separa por vírgula/ponto-e-vírgula e não repete", () => {
    const { destinosDoAviso } = helpers({
      WHATSAPP_INTERNO_DESTINO: "11988887777, 11977776666",
      WHATSAPP_OPERACIONAL_EXPEDICAO: "5511977776666",
      WHATSAPP_INTERNO_GRUPOS:
        "120363000000000001@g.us;120363000000000002@g.us",
    });
    expect(destinosDoAviso()).toEqual([
      "5511988887777",
      "5511977776666",
      "120363000000000001@g.us",
      "120363000000000002@g.us",
    ]);
  });

  it("sem nada configurado devolve lista vazia (a action responde 503)", () => {
    expect(helpers({}).destinosDoAviso()).toEqual([]);
  });

  it("a action envia para cada destino pela porta unica e reporta quem recusou", () => {
    expect(src).toContain('| "send_internal_alert"');
    expect(src).toContain('case "send_internal_alert": {');
    const envio = src.slice(
      src.indexOf("const destinosBrutos ="),
      src.indexOf("// Etapa 085: trilha do aviso enviado"),
    );
    // Contato primeiro, grupos depois: a ordem vem de `destinosDoAviso()`.
    expect(envio).toContain('body.action === "send_internal_alert"');
    expect(envio).toContain("...destinosDoAviso()");
    // Um destino por vez, sempre pela porta unica (registro/idempotencia no Zapp).
    expect(envio).toContain("for (let indice = 0; indice < destinos.length; indice++)");
    // A chamada carrega o `request_id` estavel do fato (retentativa do cron nao
    // duplica), entao o terceiro argumento acompanha a chamada.
    expect(envio).toMatch(/await enviarPeloZapp\(destino, message\b/);
    // Falha de um destino nao cala os outros; o resumo diz qual recusou e por que.
    expect(envio).toContain('"telefone" in destino ? "contato" : "grupo"');
    expect(envio).toContain("falhas.push(");
    expect(envio).toContain("falhas,");
    expect(envio).toContain("status: 502");
  });
});