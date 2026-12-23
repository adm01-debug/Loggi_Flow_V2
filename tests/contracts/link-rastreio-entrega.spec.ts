import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// `entregas.link_rastreamento` existia desde a criacao da tabela e nenhuma tela
// escrevia ou lia a coluna. Aqui o alvo e a fiacao: o modal de despachos grava,
// a listagem traz a coluna, o RPC publico devolve e a tela do cliente mostra.

const raiz = process.cwd();
const fonte = (rel: string) => readFileSync(join(raiz, rel), "utf8");
const modal = fonte("src/components/shipping/ExpeditionDetailsDialog.tsx");
const hook = fonte("src/hooks/shipping/useExpeditionDetails.ts");
const despachos = fonte("src/pages/Despachos.tsx");
const publica = fonte("src/pages/RastreamentoPublico.tsx");
const migration = fonte(
  "supabase/migrations/20261206140807_get_public_tracking_link.sql",
);
const rollback = fonte(
  "supabase/rollbacks/20261206140807_rollback_get_public_tracking_link.sql",
);

describe("modal de despachos grava o rastreio", () => {
  it("valida pelo lib compartilhado antes de escrever no banco", () => {
    expect(modal).toContain("normalizarLinkRastreio(linkTexto)");
    // Etapa 132: a escrita saiu do componente e mora no hook.
    expect(modal).toContain("gravarLinkRastreio(valor)");
    expect(hook).toContain("link_rastreamento: valor");
    expect(hook).toContain('.eq("id", deliveryId)');
  });

  it("o campo tem rótulo acessível e botão de abrir o link gravado", () => {
    expect(modal).toContain('aria-label="Link de rastreio da transportadora"');
    expect(modal).toContain("href={linkGravado}");
    expect(modal).toContain('rel="noopener noreferrer"');
  });

  it("o texto digitado é derivado da entrega aberta, sem useEffect", () => {
    expect(modal).toContain("const chaveLink = `${delivery.id}:");
    expect(modal).toContain("linkEditado?.chave === chaveLink");
  });
});

describe("listagem e tela do cliente", () => {
  it("a consulta de despachos traz a coluna", () => {
    expect(despachos).toContain("link_rastreamento");
  });

  it("o rastreio público só mostra o botão quando há link", () => {
    expect(publica).toContain("{tracking.link_rastreamento && (");
    expect(publica).toContain("Rastrear no site da");
  });
});

describe("RPC get_public_tracking", () => {
  it("a migration devolve a coluna e recria os grants do estado anterior", () => {
    expect(migration).toContain("link_rastreamento text");
    expect(migration).toContain("e.link_rastreamento");
    expect(migration).toContain("SECURITY DEFINER");
    for (const papel of ["anon", "authenticated", "service_role"]) {
      expect(migration).toContain(
        `GRANT EXECUTE ON FUNCTION public.get_public_tracking(text) TO ${papel};`,
      );
    }
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_public_tracking(text) FROM PUBLIC;",
    );
  });

  it("o rollback volta a assinatura antiga mantendo os mesmos grants", () => {
    expect(rollback).not.toContain("e.link_rastreamento");
    expect(rollback).toContain("DROP FUNCTION IF EXISTS");
    expect(rollback).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_public_tracking(text) TO anon;",
    );
  });
});
