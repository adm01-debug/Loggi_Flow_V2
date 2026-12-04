import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { normaliza } from "./_fonte";

/**
 * Ficha 07-01. O portão de MFA do cliente é experiência, não barreira: quem tem a
 * senha chama a API direto e ignora o app. A barreira tem de estar no servidor.
 *
 * Esta migration entrega `public.exigir_aal2()` para ser usada nas policies. Os casos
 * abaixo travam a regra que evita a única falha grave do desenho: trancar fora do
 * sistema quem ainda não cadastrou fator.
 */
const SQL = normaliza(
  readFileSync(
    resolve(
      __dirname,
      "../../supabase/migrations/20261205000000_exigir_aal2_helper.sql",
    ),
    "utf8",
  ),
);

describe("exigir_aal2() — regra de decisão", () => {
  it("é SECURITY DEFINER com search_path fixo (policy roda como authenticated, auth.mfa_factors não é legível)", () => {
    expect(SQL).toMatch(/CREATE OR REPLACE FUNCTION public\.exigir_aal2\(\)/);
    expect(SQL).toMatch(/SECURITY DEFINER/);
    expect(SQL).toMatch(/SET search_path = public, auth, pg_temp/);
  });

  it("sem sessão devolve false — o chamador decide pelo auth.uid()", () => {
    expect(SQL).toMatch(/IF v_uid IS NULL THEN RETURN false;/);
  });

  it("lê o aal da sessão do JWT, com aal1 como padrão quando o claim falta", () => {
    expect(SQL).toMatch(/auth\.jwt\(\) ->> "aal"/);
    expect(SQL).toMatch(/COALESCE\(.*"aal1"\)/);
  });

  it("considera só fator VERIFICADO — fator pendente não conta como 2FA", () => {
    expect(SQL).toMatch(/FROM auth\.mfa_factors f/);
    expect(SQL).toMatch(/f\.status = "verified"/);
    expect(SQL).toMatch(/f\.user_id = v_uid/);
  });

  it("quem NÃO tem fator verificado passa (senão a migration tranca o usuário fora)", () => {
    expect(SQL).toMatch(/IF NOT v_tem_fator THEN RETURN true;/);
  });

  it("quem tem fator verificado só passa em aal2", () => {
    expect(SQL).toMatch(/RETURN v_aal = "aal2";/);
  });

  it("não aceita parâmetro de usuário — não serve de oráculo para terceiros", () => {
    expect(SQL).not.toMatch(/exigir_aal2\s*\(\s*(uuid|text|_user|p_)/i);
  });

  it("fecha o EXECUTE para PUBLIC e abre só para authenticated/service_role", () => {
    expect(SQL).toMatch(
      /REVOKE ALL ON FUNCTION public\.exigir_aal2\(\) FROM PUBLIC/,
    );
    expect(SQL).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.exigir_aal2\(\) TO authenticated, service_role/,
    );
  });
});

describe("a migration não mexe nas policies existentes", () => {
  it("não contém CREATE/ALTER/DROP POLICY (adoção é explícita, tabela por tabela)", () => {
    expect(SQL).not.toMatch(/CREATE POLICY/i);
    expect(SQL).not.toMatch(/DROP POLICY/i);
    expect(SQL).not.toMatch(/ALTER POLICY/i);
  });

  it("não desabilita RLS de nada", () => {
    expect(SQL).not.toMatch(/DISABLE ROW LEVEL SECURITY/i);
  });
});
