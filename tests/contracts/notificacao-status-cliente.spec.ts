/**
 * Ficha 05-05 — a notificacao de status ao cliente final nao existia: nenhum
 * trigger/cron chamava `send_status_update`. Estes testes trancam o trigger,
 * o filtro de telefone e a dependencia da flag.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { telefoneValido } from "../../supabase/functions/_shared/telefone";

const raiz = path.resolve(__dirname, "../..");
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), "utf8");

describe("trigger entregas_notify_client_status", () => {
  const sql = ler(
    "supabase/migrations/20261203230000_notificacao_status_cliente.sql",
  );

  it("dispara so quando o status muda", () => {
    expect(sql).toContain("AFTER UPDATE OF status ON public.entregas");
    expect(sql).toContain("WHEN (OLD.status IS DISTINCT FROM NEW.status)");
  });

  it("chama a function por pg_net com secret interno", () => {
    expect(sql).toContain("/functions/v1/notify-client-status");
    expect(sql).toContain("x-internal-secret");
    expect(sql).toContain("net.http_post");
  });

  it("falha de enfileiramento nao derruba o UPDATE da entrega", () => {
    expect(sql).toContain("EXCEPTION WHEN OTHERS THEN");
    expect(sql).toContain("RAISE WARNING");
  });
});

describe("function notify-client-status", () => {
  const fn = ler("supabase/functions/notify-client-status/index.ts");

  it("so envia com a flag ligada e com telefone cadastrado", () => {
    expect(fn).toContain('"whatsapp_notifications_enabled"');
    expect(fn).toContain("contato_telefone");
    expect(fn).toContain('action: "send_status_update"');
  });

  it("exige secret interno ou service_role", () => {
    expect(fn).toContain("requireInternalSecret");
    expect(fn).toContain("status: 405");
  });
});

describe("telefoneValido", () => {
  it("aceita DDD + numero, com ou sem 55", () => {
    expect(telefoneValido("(11) 98888-7777")).toBe(true);
    expect(telefoneValido("5511988887777")).toBe(true);
    expect(telefoneValido("1133334444")).toBe(true);
  });

  it("recusa vazio, curto e lixo", () => {
    expect(telefoneValido("")).toBe(false);
    expect(telefoneValido(null)).toBe(false);
    expect(telefoneValido("1198888")).toBe(false);
    expect(telefoneValido("---")).toBe(false);
  });
});
