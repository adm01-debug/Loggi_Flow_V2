import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// A edge function `health` checava banco, auth e storage e nao tinha chamador no
// front: ninguem via o resultado. Aqui o alvo e a fiacao do cartao na pagina
// /admin/db-health e o tratamento do 503, que e o caso que importa.

const raiz = process.cwd();
const fonte = (rel: string) => readFileSync(join(raiz, rel), "utf8");
const hook = fonte("src/features/db-observability/hooks/useServicesHealth.ts");
const cartao = fonte(
  "src/features/db-observability/components/ServicesHealthCard.tsx",
);
const indice = fonte("src/features/db-observability/index.ts");
const pagina = fonte("src/pages/admin/DbHealth.tsx");

describe("hook da saúde dos serviços", () => {
  it("chama a edge function health", () => {
    expect(hook).toContain('supabase.functions.invoke("health"');
  });

  it("lê o corpo do 503 em vez de descartar como erro genérico", () => {
    expect(hook).toContain("contexto instanceof Response");
    expect(hook).toContain("interpretarHealth(await contexto.clone().json())");
  });

  it("não insiste em retry: a tela tem botão de verificar", () => {
    expect(hook).toContain("retry: false");
  });
});

describe("cartão na página de saúde", () => {
  it("mostra estado, latência e botão de verificar", () => {
    expect(cartao).toContain("useServicesHealth()");
    expect(cartao).toContain("void refetch()");
    expect(cartao).toContain("Serviços do Supabase");
    expect(cartao).toContain("servico.latenciaMs");
  });

  it("trata carregando e erro, não só o caminho felizidade", () => {
    expect(cartao).toContain("isLoading &&");
    expect(cartao).toContain("error &&");
  });

  it("está exportado pelo feature e renderizado em /admin/db-health", () => {
    expect(indice).toContain(
      'export { ServicesHealthCard } from "./components/ServicesHealthCard";',
    );
    expect(pagina).toContain("<ServicesHealthCard />");
  });
});
