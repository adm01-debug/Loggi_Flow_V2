import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normaliza } from "./_fonte";

// Ficha 07-01: o 2FA existia na tela de configuração e não era exigido em
// lugar nenhum. Três defeitos somados deixavam a sessão AAL1 entrar:
//  (a) Auth.tsx navegava para "/" assim que a sessão existia, antes do MFAVerify;
//  (b) ProtectedRoute nunca olhava o nível da sessão;
//  (c) falha na consulta de MFA era tratada como "conta sem 2FA" e liberava.
// Este contrato existe para que nenhum dos três volte sem alguém perceber.
//
// Grupo E: o contrato lia Auth.tsx, ProtectedRoute.tsx, gateMfa.ts e o painel —
// mas NÃO lia useMfaGate.tsx, que é quem decide. Trocar o corpo de `avaliarGate`
// por um "liberado" incondicional matava a feature com o contrato verde. O
// comportamento do hook agora tem teste próprio em
// `src/hooks/auth/useMfaGate.test.tsx`; aqui ficam as formas que não podem
// desaparecer da fonte.
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const auth = normaliza(ler("src/pages/Auth.tsx"));
const rota = normaliza(ler("src/components/auth/ProtectedRoute.tsx"));
const gate = normaliza(ler("src/lib/gateMfa.ts"));
const hook = normaliza(ler("src/hooks/auth/useMfaGate.tsx"));
const panel = normaliza(
  ler("src/components/security/SecurityOverviewPanel.tsx"),
);
const app = ler("src/App.tsx");

describe("portão de 2FA", () => {
  it("o portão é um só, no ProtectedRoute: a tela de login não tem 2FA próprio", () => {
    // A guarda `!pendingMfa` do redirect nunca pegava (o SIGNED_IN chega antes
    // dos awaits do handleLogin), então o MFAVerify do login e seu onSuccess
    // eram código morto — e no caminho de falha o usuário era levado para "/"
    // e só então deslogado.
    expect(auth).not.toContain("pendingMfa");
    expect(auth).not.toContain("<MFAVerify");
    expect(auth).not.toContain("mfaIndeterminado");
    expect(rota).toContain("useMfaGate()");
    expect(rota).toContain("<MFAVerify");
  });

  it("ProtectedRoute consulta o portão e mostra o MFAVerify", () => {
    expect(rota).toContain('decisao === "exigir_segundo_fator"');
    // A avaliação em curso não bloqueia: travar a rota enquanto o portão
    // consulta a rede prendia toda tela autenticada num spinner (o `Auth`
    // navega para "/" assim que a sessão AAL1 existe).
    expect(rota).not.toContain('decisao === "carregando"');
  });

  it("cancelar o segundo fator encerra a sessão (não deixa AAL1 vivo)", () => {
    expect(rota).toContain("supabase.auth.signOut()");
  });

  it("falha na consulta não libera por omissão", () => {
    expect(gate).toContain('if (entrada.erro) return "falha_transitoria";');
    expect(hook).toContain("decidirGateMfa(");
    expect(hook).toContain("decidirPorFatores(");
    expect(hook).toContain(
      "supabase.auth.mfa.getAuthenticatorAssuranceLevel()",
    );
  });

  it("falha de rede não vira bloqueio de acesso de quem já está autenticado", () => {
    // "indeterminado" (a tela que tranca) só existe com evidência de 2FA: o
    // nível afirmou que falta elevar e a lista de fatores não respondeu.
    expect(gate).toContain('| "falha_transitoria"');
    expect(hook).toContain('decisao: "indeterminado"');
    expect(rota).toContain('decisao === "indeterminado"');
    // E o portão tem prazo: consulta pendurada vira dúvida (que passa), não
    // spinner de tela cheia permanente para quem já está autenticado.
    expect(hook).toContain("PRAZO_AVALIACAO_MS");
    expect(hook).toContain("Promise.race(");
    // Mas a dúvida NÃO pode ficar gravada como veredito da sessão: era o
    // fail-open grudado da rodada 2 — 4s de rede ruim no início da sessão e
    // "não consegui confirmar o 2FA" virava "entra pelo resto da sessão".
    // O portão volta a tentar com recuo até alguém responder.
    expect(hook).toContain("RECUO_MS");
    expect(hook).toContain("setTimeout(tentar, espera)");
  });

  it("o portão é experiência; a barreira de acesso está no servidor", () => {
    // O portão só decide tela. Quem recusa o token aal1 de quem tem 2FA é o
    // servidor; se alguma das três portas sumir, o portão volta a ser a única
    // defesa e este texto passa a mentir.
    const migration = readFileSync(
      "supabase/migrations/20261226220000_exigir_segundo_fator_no_servidor.sql",
      "utf8",
    );
    const auth = readFileSync("supabase/functions/_shared/auth.ts", "utf8");
    expect(gate).toContain("quem barra é o servidor");
    expect(migration).toContain(
      "SET pgrst.db_pre_request = 'public.fn_porteiro_segundo_fator'",
    );
    expect(migration).toContain("AS RESTRICTIVE");
    expect(auth).toContain('rpc("exigir_aal2")');
  });

  it("o portão é avaliado uma vez por sessão, não por rota", () => {
    // src/App.tsx usa key={location.pathname} no wrapper das <Routes>: toda
    // navegação remonta o ProtectedRoute. Com o resultado só no estado do
    // ProtectedRoute, cada rota reavaliava o portão e trocava a página por um
    // spinner de tela cheia. A decisão mora num provider ACIMA do roteador.
    expect(hook).toContain("export function MfaGateProvider(");
    expect(normaliza(app)).toContain("<MfaGateProvider>");
    // E o provider está FORA do div com key: dentro dele remontaria junto.
    expect(app.indexOf("<MfaGateProvider>")).toBeGreaterThan(
      app.indexOf("key={location.pathname}"),
    );
  });

  it("a decisão é da sessão, não do usuário, e não vive em cache de módulo", () => {
    // Regressão medida: um `Map` no módulo chaveado por `user.id` sobrevivia ao
    // logout (SPA, sem reload) e a sessão AAL1 do login seguinte herdava o
    // "liberado" da anterior — 2FA burlado sem uma chamada de rede sequer.
    expect(hook).not.toContain("new Map");
    expect(hook).toContain("idDaSessaoDoToken(session?.access_token)");
    expect(gate).toContain("export function idDaSessaoDoToken(");
    expect(gate).toContain("claims.session_id");
    // Fora do provider o hook falha; não devolve "liberado" por omissão.
    expect(hook).toContain("if (!valor) {");
  });

  it("fator verificado que não é TOTP não tranca a conta", () => {
    // `nextLevel` sobe por QUALQUER fator verificado; ler só o balde `totp`
    // fazia o portão concluir "não tem fator" e bloquear para sempre.
    expect(hook).toContain("data?.all");
    expect(hook).toContain("function semFatorParaPedirCodigo(");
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
