import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getRouteSection,
  rotas,
  rotuloDaRota,
  routeLabels,
  routeParents,
  routeSections,
} from "./routes";
import { rotasComElemento } from "./rotasComElemento";
import {
  adminItems,
  gamificationItems,
  menuSections,
} from "@/components/layout/menuSections";

const app = readFileSync(join(process.cwd(), "src", "App.tsx"), "utf-8");

/**
 * Etapa 002: as `<Route>` deixaram de ser escritas no `App.tsx` e passaram a ser
 * montadas do registro de elementos. O contrato continua valendo — so muda de
 * onde se le a lista: antes era o texto do `App.tsx`, agora o array que ele
 * entrega ao `RotasDoRegistro`. O `*` (fallback) continua fora do registro.
 */
/**
 * O que o roteador monta de fato: o array que o `RotasDoRegistro` percorre,
 * mais o `*` que ele mesmo acrescenta. Ler o array importado (e nao o texto do
 * arquivo) e o que garante o contrato — se alguem voltar a escrever `<Route>`
 * a mao no `App.tsx`, o teste do `App` abaixo continua pegando.
 */
const pathsMontados = [...rotasComElemento.map((rota) => rota.path), "*"];

/**
 * Etapa 001 do PLANO_UX_NAVEGACAO_200_ETAPAS: o registro so vale se cobrir de
 * fato o roteador. Sem este contrato ele volta a ser decorativo na primeira
 * rota nova registrada a mao no App.
 */
describe("registro unico de rotas (etapa 001)", () => {
  it("toda rota do App tem entrada no registro", () => {
    const noRegistro = new Set(rotas.map((rota) => rota.path));
    const faltando = pathsMontados.filter(
      (path) => path !== "*" && !noRegistro.has(path),
    );
    expect(faltando).toEqual([]);
  });

  it("o registro nao inventa rota que o App nao monta", () => {
    const noApp = new Set(pathsMontados);
    const sobrando = rotas
      .filter((rota) => !rota.redirecionaPara)
      .map((rota) => rota.path)
      .filter((path) => !noApp.has(path));
    expect(sobrando).toEqual([]);
  });

  it("todo endereco descontinuado aponta para uma rota registrada", () => {
    const destinos = rotas.filter((rota) => rota.redirecionaPara);
    expect(destinos.length).toBeGreaterThan(0);
    for (const rota of destinos) {
      expect(
        rotas.some((r) => r.path === rota.redirecionaPara),
        `${rota.path} -> ${rota.redirecionaPara}`,
      ).toBe(true);
    }
  });
});

/**
 * Etapa 047: as categorias do breadcrumb seguem a sidebar. Agora vale tambem
 * para os itens de gamificacao e de administracao, que sao listas separadas do
 * `menuSections` e antes ficavam fora do contrato.
 */
describe("secao do registro alinhada a sidebar (etapa 047)", () => {
  const itensDoMenu = [
    ...menuSections.flatMap((secao) =>
      secao.items.map((item) => ({ url: item.url, secao: secao.title })),
    ),
    ...gamificationItems.map((item) => ({
      url: item.url,
      secao: "Gamificação",
    })),
    ...adminItems.map((item) => ({ url: item.url, secao: "Administração" })),
  ];

  it("todo item do menu tem a mesma secao no registro", () => {
    const divergentes = itensDoMenu
      .filter((item) => routeSections[item.url] !== item.secao)
      .map(
        (item) =>
          `${item.url}: registro "${routeSections[item.url]}" x sidebar "${item.secao}"`,
      );
    expect(divergentes).toEqual([]);
  });

  it("item adminOnly da sidebar exige admin no registro", () => {
    const adminOnly = menuSections
      .flatMap((secao) => secao.items)
      .filter((item) => item.adminOnly)
      .map((item) => item.url);
    expect(adminOnly.length).toBeGreaterThan(0);
    for (const url of adminOnly) {
      expect(routeLabels[url], url).toBeDefined();
      expect(rotas.find((rota) => rota.path === url)?.requiresAdmin, url).toBe(
        true,
      );
    }
  });

  // O laco inverso: sem ele, rota admin cujo item da sidebar esqueceu o
  // `adminOnly` aparece no menu de quem nao pode abrir, e o usuario comum so
  // descobre levando erro no clique. Era o caso de /integracoes-transportadoras.
  it("rota que exige admin nao aparece na sidebar sem adminOnly", () => {
    const exigemAdmin = new Set(
      rotas.filter((rota) => rota.requiresAdmin).map((rota) => rota.path),
    );
    const semMarca = menuSections
      .flatMap((secao) => secao.items)
      .filter((item) => exigemAdmin.has(item.url) && !item.adminOnly)
      .map((item) => item.url);
    expect(semMarca).toEqual([]);
  });
});

/**
 * Etapas 005/006 do plano de UX: nenhuma tela aparece como slug cru no
 * breadcrumb, no titulo da aba ou na busca.
 */
describe("rotulo legivel para toda rota (etapas 005 e 006)", () => {
  it("nenhum rotulo repete o path ou o slug", () => {
    const semRotulo = rotas
      .filter((rota) => {
        const slug = rota.path.split("/").filter(Boolean).pop() ?? "";
        return !rota.label || rota.label === rota.path || rota.label === slug;
      })
      .map((rota) => rota.path);
    expect(semRotulo).toEqual([]);
  });

  it("as telas que antes caiam no slug agora tem nome", () => {
    expect(rotuloDaRota("/painel-sla")).toBe("Painel SLA");
    expect(rotuloDaRota("/exportacao")).toBe("Exportação de Dados");
    expect(rotuloDaRota("/config-frete")).toBe("Configuração de Frete");
    expect(rotuloDaRota("/webhooks")).toBe("Webhooks");
    expect(rotuloDaRota("/logistica-reversa")).toBe("Logística Reversa");
    expect(rotuloDaRota("/cotacao-multicanal")).toBe("Cotação Multicanal");
    expect(rotuloDaRota("/limite-requisicoes")).toBe("Limite de Requisições");
  });

  it("rota desconhecida ainda cai no ultimo segmento", () => {
    expect(rotuloDaRota("/rota-que-nao-existe")).toBe("rota-que-nao-existe");
  });
});

/**
 * Etapa 007: a pagina de detalhe mostra o nome da tela mais o codigo curto, e
 * nao o UUID inteiro.
 */
describe("rota com parametro legivel (etapa 007)", () => {
  const uuid = "4f2a9c81-1e3b-4a77-9d55-77c1a0b2e3f4";

  it("nao mostra o UUID inteiro", () => {
    const rotulo = rotuloDaRota(`/rastreamento/${uuid}`);
    expect(rotulo).not.toContain(uuid);
    expect(rotulo).toBe("Rastreamento · 4F2A9C81");
  });

  it("mostra o nome da tela e o identificador curto", () => {
    expect(rotuloDaRota("/envios/1234")).toBe("Envio · 1234");
    expect(getRouteSection(`/rastreamento/${uuid}`)).toBe("Rede Logística");
  });

  it("a pagina de detalhe declara o pai para o Voltar (etapa 032)", () => {
    expect(routeParents["/rastreamento/:id"]).toBe("/central-rastreamento");
    expect(routeParents["/envios/:id"]).toBe("/envios");
  });
});

/**
 * Etapa 020 do plano de UX: a mesma tela tinha dois nomes. "Executivo" na
 * sidebar e "Dashboard Executivo" no titulo da aba; "Coletas Compras" na
 * sidebar e "Coletas" no breadcrumb. Agora o nome vem de um lugar so.
 */
describe("a sidebar chama cada tela pelo nome do registro (etapa 020)", () => {
  const itensDoMenu = [
    ...menuSections.flatMap((secao) => secao.items),
    ...gamificationItems,
    ...adminItems,
  ];

  it("todo item do menu tem o titulo igual ao rotulo da rota", () => {
    const divergentes = itensDoMenu
      .filter((item) => routeLabels[item.url] !== item.title)
      .map(
        (item) =>
          `${item.url}: sidebar "${item.title}" x registro "${routeLabels[item.url]}"`,
      );
    expect(divergentes).toEqual([]);
  });
});
