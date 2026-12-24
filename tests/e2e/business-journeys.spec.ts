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
  // O timeout padrao do Playwright (30 s) e igual ao do expect final da cotacao e menor que
  // login (ate 20 s) + navegacao + expect (30 s): em runner lento o teste morria antes de o
  // resultado aparecer (ele ja estava na tela quando o screenshot foi tirado).
  test.describe.configure({ timeout: 90_000 });

  test("cotacao de frete calcula e devolve resultado ou vazio explicito", async ({
    page,
  }) => {
    exigirCredenciais();
    await abrirSessao(page);

    // O formulario retoma rascunho explicito (etapas 090/093): sobra de outra
    // execucao abre um banner de "retomar" entre o login e o formulario. Limpa
    // as chaves de rascunho antes da primeira visita, senao a jornada mede o
    // banner em vez da cotacao.
    await page.addInitScript(() => {
      for (const chave of Object.keys(window.localStorage)) {
        if (chave.startsWith("rascunho:")) {
          window.localStorage.removeItem(chave);
        }
      }
    });
    await page.goto("/cotacao-frete");

    // Aba "Cotacao" e a primeira; o formulario tem os 4 campos da tabela de frete.
    const painel = page.getByRole("tabpanel", { name: "Cotação" });
    const peso = painel.getByPlaceholder(/Ex: 10/);
    await expect(peso).toBeVisible({ timeout: 20_000 });

    // UF destino primeiro: o <Select> do formulario e o do painel, nao o da
    // barra lateral (que tambem tem comboboxes e renderiza depois do login).
    // Teclado em vez de mouse: o Radix confirma o item no `pointerup` com
    // `pointerType === "mouse"` e o Chromium headless nem sempre entrega esse
    // evento — o menu abria e o valor ficava em "Selecione". Com o menu aberto o
    // trigger vira `aria-hidden`, entao as teclas vao pela pagina, e nao pelo
    // trigger. A busca por letra nao serve ("S" para em Santa Catarina); "SP" e a
    // 25a das 27 UFs, uma seta por passo.
    const combobox = painel.getByRole("combobox");
    await combobox.focus();
    await page.keyboard.press("Enter");
    const lista = page.getByRole("listbox");
    await expect(lista).toBeVisible();
    const sp = lista.getByRole("option", { name: "SP", exact: true });
    await sp.focus();
    await expect(sp).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(combobox).toHaveText("SP");

    // `fill` de uma vez: se o formulario remontar no meio do preenchimento (o
    // bug da selecao de UF/peso perdida), o valor fica vazio e o teste acusa.
    await peso.fill("1");
    await expect(peso).toHaveValue("1");
    await painel.getByLabel("volumes").fill("1");
    await painel.getByLabel("valor-mercadoria").fill("500");
    // A UF continua escolhida depois de digitar: prova que nada remontou.
    await expect(combobox).toHaveText("SP");

    await painel
      .getByRole("button", { name: "Calcular" })
      .evaluate((el: HTMLElement) => el.click());

    // A tela so chega a um destes dois estados depois de falar com o servidor:
    // lista de transportadoras (com preco) ou vazio explicito. Qualquer outro =
    // erro silencioso ou spinner eterno.
    // `first()`: varias transportadoras devolvem preco; o matcher so precisa
    // de um elemento, nao de unicidade.
    // O `Intl` do pt-BR escreve "R$" e o numero separados por ESPACO NAO
    // SEPARAVEL (U+00A0), entao `/R\$ \d/` nunca casa e o teste reprovava
    // mesmo com a lista de precos na tela. O `\s` cobre os dois espacos.
    const resultado = page
      .getByText(/R\$\s\d/)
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

  test("o rastreio publico abre sem login e responde ao codigo informado", async ({
    page,
  }) => {
    // A rota e `publica` na tabela de rotas: tem de abrir sem sessao, porque o
    // link vai para o cliente final. Se um dia voltar a exigir login, o codigo
    // de rastreio que o cliente recebe por e-mail para de funcionar.
    await page.goto("/rastrear");
    await expect(page).not.toHaveURL(/\/auth/);

    const campo = page.getByPlaceholder("Código de rastreio ou número da NF");
    await expect(campo).toBeVisible({ timeout: 20_000 });
    await campo.fill("NAO-EXISTE-0001");
    await page.getByRole("button", { name: "BUSCAR" }).click();

    // Nao importa se acha ou nao: o que nao pode e a tela cair no Error
    // Boundary ou voltar para o login ao receber um codigo desconhecido.
    await expect(page.locator("body")).not.toContainText(FALHA_CRITICA);
    await expect(page).not.toHaveURL(/\/auth/);
    // Codigo inexistente cai no aviso explicito (`lib/rastreioPublico.ts`),
    // que muda de texto quando a consulta publica esta desligada — os dois
    // estados sao aceitos, o silencio nao.
    await expect(
      page
        .getByText(/Código não encontrado|Consulta pública desativada/i)
        .first(),
    ).toBeVisible({ timeout: 20_000 });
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
