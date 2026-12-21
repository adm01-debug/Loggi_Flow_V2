import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { destinosInternos, ENV_COLABORADORES, ENV_GRUPOS } from "../../supabase/functions/_shared/zappAvisoInterno.ts";

const EDGE = join(
  process.cwd(),
  "supabase/functions/whatsapp-notification/index.ts",
);
const src = readFileSync(EDGE, "utf8");

const env = (mapa: Record<string, string>) => (nome: string) => mapa[nome];

describe("aviso interno (Zapp Web V2): destinos por identificador", () => {
  it("colaborador vem por id do DP, sem telefone", () => {
    expect(destinosInternos(env({ [ENV_COLABORADORES]: "colab-1, colab-2" }))).toEqual([
      { colaboradorId: "colab-1" },
      { colaboradorId: "colab-2" },
    ]);
  });

  it("e-mail do DP vira destinatario quando nao ha id", () => {
    expect(destinosInternos(env({ [ENV_COLABORADORES]: "Ana.Silva@Promo.com" }))).toEqual([
      { emailColaborador: "ana.silva@promo.com" },
    ]);
  });

  it("id do DP e opaco: o Loggi Flow nao inventa formato de identificador", () => {
    expect(destinosInternos(env({ [ENV_COLABORADORES]: "usr_01J8ZK" }))).toEqual([
      { colaboradorId: "usr_01J8ZK" },
    ]);
  });

  it("grupo de trabalho vem por chave, JID cru e recusado", () => {
    expect(destinosInternos(env({ [ENV_GRUPOS]: "operacao; expedicao" }))).toEqual([
      { grupoKey: "operacao" },
      { grupoKey: "expedicao" },
    ]);
    expect(destinosInternos(env({ [ENV_GRUPOS]: "120363000000000001@g.us" }))).toEqual([]);
  });

  it("colaboradores antes dos grupos e sem repetir", () => {
    expect(
      destinosInternos(
        env({
          [ENV_COLABORADORES]: "colab-1, colab-1",
          [ENV_GRUPOS]: "operacao, operacao",
        }),
      ),
    ).toEqual([{ colaboradorId: "colab-1" }, { grupoKey: "operacao" }]);
  });

  it("sem nada configurado devolve lista vazia (a action responde 503)", () => {
    expect(destinosInternos(env({}))).toEqual([]);
  });
});

describe("whatsapp-notification: aviso interno pela porta unica", () => {
  it("a action envia para cada destino e reporta quem recusou", () => {
    expect(src).toContain('| "send_internal_alert"');
    expect(src).toContain('case "send_internal_alert": {');
    const envio = src.slice(
      src.indexOf("const destinos: Destino[] ="),
      src.indexOf("// Etapa 085: trilha do aviso enviado"),
    );
    // Destino interno vem de identificador, nunca de `phone` do chamador.
    expect(envio).toContain("destinosInternos((nome) => Deno.env.get(nome))");
    // Um destino por vez, sempre pela porta unica (registro/idempotencia no Zapp).
    expect(envio).toContain("for (let indice = 0; indice < destinos.length; indice++)");
    expect(envio).toMatch(/await enviarPeloZapp\(destino, message\b/);
    // Aviso recorrente leva a janela do dia no request_id.
    expect(envio).toContain("janela,");
    // Falha de um destino nao cala os outros; o resumo diz qual recusou e por que.
    expect(envio).toContain('"grupoKey" in destino');
    expect(envio).toContain("falhas.push(");
    expect(envio).toContain("falhas,");
    expect(envio).toContain("status: 502");
  });

  it("duplicata conta como sucesso e nao vira 502", () => {
    expect(src).toContain("if (resultado.duplicado) duplicados += 1;");
    expect(src).toContain("if (entregues === 0 && duplicados === 0) {");
  });

  it("cliente e transportadora sao recusados sempre, sem flag que libere", () => {
    expect(src).toContain("const destinatario = destinatarioDaAcao(body.action, body.destinatario);");
    expect(src).toContain('if (destinatario === "cliente" || destinatario === "transportadora") {');
    expect(src).toContain("mensagem_ao_cliente_desligada");
    expect(src).toContain("mensagem_a_transportadora_desligada");
    // Nao existe flag que faca o canal de colaborador enderecar cliente.
    expect(src).not.toContain("FLAG_AVISO_CLIENTE");
    expect(src).not.toContain("client_whatsapp_notices_enabled");
  });
});