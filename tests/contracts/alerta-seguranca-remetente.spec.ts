import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR_FUNCTIONS = join(process.cwd(), "supabase/functions");

function indexDe(fn: string): string {
  return readFileSync(join(DIR_FUNCTIONS, fn, "index.ts"), "utf8");
}

/** Remetentes literais (`from: "..."`) de cada edge function. */
function remetentesDe(fonte: string): string[] {
  return [...fonte.matchAll(/from:\s*"([^"]+)"/g)].map((m) => m[1]);
}

const DOMINIO_DA_EMPRESA = "@promobrindes.com.br";

describe("remetente dos e-mails das edge functions", () => {
  // O alerta critico saia de `security@logiflow.app`, dominio que a empresa nao
  // tem: o Resend recusa remetente de dominio nao verificado, entao o e-mail de
  // incidente nao chegava a ninguem — e o codigo nem registrava a recusa.
  it("nenhuma function envia de dominio que nao e da empresa", () => {
    const forasteiros: string[] = [];
    for (const fn of readdirSync(DIR_FUNCTIONS, { withFileTypes: true })) {
      if (!fn.isDirectory() || fn.name === "_shared") continue;
      let fonte: string;
      try {
        fonte = indexDe(fn.name);
      } catch {
        continue; // function sem index.ts
      }
      for (const remetente of remetentesDe(fonte)) {
        // Só interessa `from` que é endereço de e-mail.
        if (!remetente.includes("@")) continue;
        if (!remetente.includes(DOMINIO_DA_EMPRESA)) {
          forasteiros.push(`${fn.name}: ${remetente}`);
        }
      }
    }
    expect(forasteiros).toEqual([]);
  });

  it("alerta critico usa o mesmo remetente da outra function de seguranca", () => {
    const deNovoDispositivo = remetentesDe(indexDe("new-device-alert")).find(
      (r) => r.includes("@"),
    );
    const deAlertaCritico = remetentesDe(indexDe("log-security-event")).find(
      (r) => r.includes("@"),
    );
    expect(deAlertaCritico).toBe(deNovoDispositivo);
  });
});

describe("recusa do provedor deixa rastro no log", () => {
  const FONTE = indexDe("log-security-event");

  // `fetch` só rejeita em falha de rede, então 403 de domínio não verificado
  // chegava como `fulfilled` e o `void r.value.text()` jogava o motivo fora.
  it("nao engole mais o corpo da resposta", () => {
    expect(FONTE).not.toContain("else void r.value.text();");
    expect(FONTE).toContain("const corpo = await r.value.text();");
  });

  it("confere o status e registra qual canal recusou", () => {
    expect(FONTE).toContain("if (!r.value.ok)");
    expect(FONTE).toContain("Alert dispatch rejected by provider");
    expect(FONTE).toContain('canal: "resend"');
    expect(FONTE).toContain('canal: "slack"');
  });
});
