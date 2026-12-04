import { expect, test } from "@playwright/test";
import { FALHA_CRITICA, abrirSessao, exigirCredenciais } from "./helpers";

/**
 * Ficha 11-08 (item 3): jornadas de negocio.
 *
 * As suites originais provavam navegacao e login — "o app abre". Estas provam que as telas de
 * dinheiro e de operacao **respondem a acao do usuario**: a cotacao calcula, o envio abre o
 * formulario, o kanban pinta as etapas. Um 404 de edge function ou uma tela em branco dentro do
 * modulo passava despercebido pelos 6 testes antigos.
 *
 * Regra de escrita (tests/e2e/README.md): nada de criar linha em producao. Por isso a jornada de
 * envio para no **formulario aberto** (nao clica em "Criar") e o kanban so le. O unico efeito
 * externo da cotacao e uma chamada de leitura a RPC de calculo.
 */
test.describe("jornadas de negocio", () => {
  test("cotacao de frete calcula e devolve resultado ou vazio explicito", async ({
    page,
  }) => {
    exigirCredenciais();
    await abrirSessao(page);

    await page.goto("/cotacao-frete");

    // Aba "Cotacao" e a primeira; o formulario tem os 4 campos da tabela de frete.
    const painel = page.getByRole("tabpanel", { name: "Cotação" });
    const peso = painel.getByPlaceholder(/Ex: 10/);
    await expect(peso).toBeVisible({ timeout: 20_000 });
    // `pressSequentially` em vez de `fill`: o formulario guarda o valor em
    // localStorage a cada mudanca e um remount durante o `fill` deixava o campo
    // vazio (a tela seguia sem preco e sem vazio).
    await peso.click();
    await peso.pressSequentially("1");
    await expect(peso).toHaveValue("1");
    await painel.getByLabel("volumes").fill("1");
    await painel.getByLabel("valor-mercadoria").fill("500");

    // UF destino: combobox do <Select> do formulario (nao o da barra lateral).
    // Seletor pelo rotulo da secao, nao pelo primeiro `<button role=combobox>` da
    // pagina: a barra lateral tambem tem comboboxes e ela renderizou por ultimo
    // depois do login, mudando qual elemento era o "primeiro".

    // Tecla em vez de clique: o popup do Radix reposiciona durante a animacao e o
    // item nunca ficava "stable" para o clique; o trigger nao e `<select>`
    // nativo, entao `selectOption` recusa. `End` + `Up` = ultimo item (TO) menos
    // um = SP, independente de como o Radix tipa a busca por letras.
    // `evaluate` em vez de clique: o popup do Radix reposiciona durante a animacao
    // e o item nunca ficava "stable" para o clique; o trigger nao e `<select>`
    // nativo, entao `selectOption` recusa. O clique em JS aplica o mesmo handler
    // do componente sem depender da estabilidade visual do popup flutuante.
    await painel
      .getByRole("combobox")
      .evaluate((el: HTMLElement) => el.click());
    const opcaoSP = page.getByRole("option", { name: "SP", exact: true });
    await expect(opcaoSP).toBeAttached({ timeout: 10_000 });
    await opcaoSP.evaluate((el: HTMLElement) => el.click());
    await expect(painel.getByRole("combobox")).toHaveText("SP");

    // `evaluate` pelo mesmo motivo do seletor: o clique de ponteiro espera o
    // elemento ficar estavel e o formulario continua recebendo atualizacao de
    // estado, entao o botao nunca estabiliza dentro do timeout.
    await painel
      .getByRole("button", { name: "Calcular" })
      .evaluate((el: HTMLElement) => el.click());

    // A tela so chega a um destes dois estados depois de falar com o servidor:
    // lista de transportadoras (com preco) ou vazio explicito. Qualquer outro =
    // erro silencioso ou spinner eterno.
    // `first()`: varias transportadoras devolvem preco; o matcher so precisa
    // de um elemento, nao de unicidade.
    const resultado = page
      .getByText(/R\$ \d/)
      .or(page.getByText("Nenhuma cotação encontrada"))
      .first();
    await expect(resultado).toBeVisible({ timeout: 30_000 });

    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
  });

  test("envios abre o formulario de nova entrega com os campos obrigatorios", async ({
    page,
  }) => {
    exigirCredenciais();
    await abrirSessao(page);

    await page.goto("/envios");
    // `exact`: a tela tambem tem o objetivo de onboarding "Crie sua primeira entrega",
    // que e botao e casaria com o regex.
    await page.getByRole("button", { name: "Novo Envio", exact: true }).click();

    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toBeVisible({ timeout: 15_000 });
    await expect(dialogo.getByText("Nova Entrega")).toBeVisible();
    // O <Label> do formulario nao tem htmlFor, entao getByLabel nao associa.
    await expect(
      dialogo.getByText("Endereço", { exact: false }).first(),
    ).toBeVisible();
    await expect(dialogo.getByText("Tipo Frete")).toBeVisible();

    // Nao clica em "Criar" de proposito: criaria uma entrega real em producao.
    await dialogo.getByRole("button", { name: /Cancelar/i }).click();
    await expect(dialogo).toBeHidden();

    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
  });

  test("kanban de entregas mostra as cinco etapas do fluxo", async ({
    page,
  }) => {
    exigirCredenciais();
    await abrirSessao(page);

    await page.goto("/kanban-entregas");

    for (const etapa of [
      "Pronto Despacho",
      "NF Emitida",
      "Despachado",
      "Em Trânsito",
      "Entregue",
    ]) {
      await expect(
        page.getByText(etapa, { exact: true }).first(),
        `etapa "${etapa}" nao apareceu no kanban`,
      ).toBeVisible({ timeout: 20_000 });
    }

    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
  });
});
