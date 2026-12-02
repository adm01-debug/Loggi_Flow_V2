import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normaliza, semEspaco } from "./_fonte";

// Ficha 07-01: o 2FA existia na tela de configuração e não era exigido em
// lugar nenhum. Três defeitos somados deixavam a sessão AAL1 entrar:
//  (a) Auth.tsx navegava para "/" assim que a sessão existia, antes do MFAVerify;
//  (b) ProtectedRoute nunca olhava o nível da sessão;
//  (c) falha na consulta de MFA era tratada como "conta sem 2FA" e liberava.
// Este contrato existe para que nenhum dos três volte sem alguém perceber.
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const auth = normaliza(ler("src/pages/Auth.tsx"));
const rota = normaliza(ler("src/components/auth/ProtectedRoute.tsx"));
const gate = normaliza(ler("src/lib/gateMfa.ts"));
const panel = normaliza(
  ler("src/components/security/SecurityOverviewPanel.tsx"),
);

describe("portão de 2FA", () => {
  it("o redirect automático do Auth respeita o segundo fator pendente", () => {
    expect(semEspaco(ler("src/pages/Auth.tsx"))).toContain(
      "if(!authLoading&&user&&!pendingMfa)navigate(",
    );
  });

  it("ProtectedRoute consulta o portão e mostra o MFAVerify", () => {
    expect(rota).toContain("useMfaGate()");
    expect(rota).toContain('decisao === "exigir_segundo_fator"');
    expect(rota).toContain("<MFAVerify");
  });

  it("cancelar o segundo fator encerra a sessão (não deixa AAL1 vivo)", () => {
    expect(rota).toContain("supabase.auth.signOut()");
    expect(auth).toContain("supabase.auth.signOut()");
  });

  it("falha na consulta não libera: vira indeterminado", () => {
    expect(gate).toContain('if (entrada.erro) return "indeterminado";');
    expect(rota).toContain('decisao === "indeterminado"');
    // E o Auth encerra a sessão em vez de seguir para "/".
    expect(auth).toContain("if (mfaIndeterminado)");
  });

  it("não sobrou a saída silenciosa antiga", () => {
    expect(auth).not.toContain("preservamos o comportamento atual");
    expect(auth).not.toMatch(/catch \{ mfaFactorId = null;/);
  });

  it("o painel de segurança lê o fator real, não um booleano fixo", () => {
    expect(panel).not.toContain("const mfaEnabled = false;");
    expect(panel).toContain("async function lerMfaAtivo()");
    expect(panel).toContain("supabase.auth.mfa.listFactors()");
    // Só acusa "2FA desativada" quando a consulta respondeu que não há fator.
    expect(panel).toContain("if (mfaEnabled === false) newAlerts.push(");
  });
});
