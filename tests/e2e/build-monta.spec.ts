import { expect, test } from "@playwright/test";

/**
 * Porteiro de tela branca (2026-12-02).
 *
 * O site serviu **tela branca** em produção por semanas e todos os gates
 * passaram verdes. O defeito era de ordem entre chunks do build
 * (`manualChunks` em `vite.config.ts` agrupava `zod` + `react-hook-form` +
 * `@hookform`, e o chunk rodava antes de o React inicializar:
 * `ReferenceError: Cannot access 'M' before initialization`). Nenhum teste
 * pegou porque:
 *
 * - vitest roda em jsdom, sem build;
 * - a suíte E2E subia `npm run dev`, e o dev server entrega ESM sem chunk;
 * - `Build Artifact` conferia que o build **termina**, não que ele **abre**.
 *
 * Este teste abre a página e exige que o React tenha montado. Com o
 * `webServer` da CI apontando para `vite preview`, ele roda contra o artefato
 * que o usuário recebe. É o teste que faltava.
 *
 * Não depende de login: a home pública já prova que o bundle inicializou.
 */
test.describe("o build abre", () => {
  test("o React monta e nenhum erro de inicialização aparece", async ({
    page,
  }) => {
    const erros: string[] = [];
    page.on("pageerror", (e) => erros.push(e.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    // `#root` com filho = o React montou. Tela branca deixa o div vazio.
    const raiz = page.locator("#root");
    await expect(raiz).toBeAttached();
    await expect
      .poll(async () => raiz.locator(":scope > *").count(), {
        timeout: 20_000,
        message:
          "#root ficou sem filhos: o bundle não inicializou (tela branca). Veja os pageerrors no relatório.",
      })
      .toBeGreaterThan(0);

    // Erro de zona morta temporal / ordem de chunk mata o app em silêncio.
    const fatais = erros.filter((m) =>
      /before initialization|is not a function|is not defined|Cannot access/i.test(
        m,
      ),
    );
    expect(
      fatais,
      `erro fatal de inicialização no bundle: ${fatais.join(" | ")}`,
    ).toEqual([]);
  });

  test("a home mostra conteúdo, não só o esqueleto de carregamento", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // O `index.html` traz um splash com "Loggi Flow"; o app renderizado traz muito
    // mais texto. Exigir volume de texto separa "montou" de "só o splash".
    await expect
      .poll(async () => (await page.locator("body").innerText()).length, {
        timeout: 20_000,
        message:
          "a página ficou no esqueleto de carregamento do index.html — o app não renderizou",
      })
      .toBeGreaterThan(200);
  });
});
